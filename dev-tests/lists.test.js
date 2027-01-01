// Иконки целей, ответ сервера при редактировании цели (серый экран), история счёта и порядок категорий
process.env.TZ = 'Asia/Almaty';
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

(async () => {
  console.log('иконки, цели, история счёта, категории');

  // ---------- клиент: палитры иконок
  const icons = await bundle('client/src/utils/iconGroups.ts', 'iconGroups');
  await check('палитра иконок целей: больше 100 иконок, без пустых групп и повторов внутри группы', () => {
    const total = icons.GOAL_ICON_GROUPS.reduce((n, g) => n + g.icons.length, 0);
    assert.ok(total >= 100, `всего ${total}`);
    for (const g of icons.GOAL_ICON_GROUPS) {
      assert.ok(g.title && g.icons.length > 0, `пустая группа ${g.title}`);
      assert.strictEqual(new Set(g.icons).size, g.icons.length, `повтор в «${g.title}»`);
    }
    assert.ok(icons.GOAL_ICON_GROUPS.length >= 8);
    assert.ok(icons.CATEGORY_ICON_GROUPS.length >= 8, 'палитра категорий не потерялась при выносе');
  });

  // ---------- сервер
  const calls = [];
  const goalRow = { id: 'g1', userId: 'u1', name: 'Мак', items: [{ id: 'i1', name: 'Монитор' }], account: null };
  let categoriesRows = [];
  const txRows = [{ id: 't1', userId: 'u1', title: '- 780,00 ₸ Перевод Анар Б.', shop: null, type: 'expense', amount: 780, currency: '₸', transactionDate: new Date('2026-12-19T00:00:00'), category: { name: 'Переводы', icon: '💸', color: '#3B82F6' } }];
  global.__prisma = {
    goal: {
      findFirst: async () => goalRow,
      update: async (args) => { calls.push({ m: 'goal.update', args }); return { ...goalRow, ...args.data }; },
    },
    account: { findFirst: async () => ({ id: 'a1', userId: 'u1' }) },
    transaction: { findMany: async () => txRows },
    transfer: { findMany: async () => [] },
    category: { findMany: async () => categoriesRows },
  };

  const goals = (await bundle('server/src/services/goalService.ts', 'goalService')).default;
  const accounts = (await bundle('server/src/services/accountService.ts', 'accountService')).default;
  const cats = (await bundle('server/src/services/categoryService.ts', 'categoryService2')).default;

  await check('редактирование цели возвращает цель вместе с пунктами (иначе страница цели падала в серый экран)', async () => {
    const res = await goals.update('g1', 'u1', { name: 'Новый Мак', icon: '🖥️' });
    const upd = calls.find((c) => c.m === 'goal.update');
    assert.deepStrictEqual(upd.args.include.items, { orderBy: { createdAt: 'asc' } });
    assert.ok(upd.args.include.account);
    assert.ok(Array.isArray(res.items));
  });

  await check('история счёта: у операции есть категория и заголовок, у перевода — kind=transfer', async () => {
    const h = await accounts.getHistory('u1', 'a1');
    const t = h.find((x) => x.id === 't1');
    assert.strictEqual(t.kind, 'transaction');
    assert.strictEqual(t.amount, -780);
    assert.deepStrictEqual(t.category, { name: 'Переводы', icon: '💸', color: '#3B82F6' });
    assert.strictEqual(t.title, '- 780,00 ₸ Перевод Анар Б.');
  });

  await check('«Другое» всегда в конце списка категорий, порядок остальных не меняется', async () => {
    categoriesRows = [
      { id: '1', name: 'Другое', isDefault: true },
      { id: '2', name: 'Еда', isDefault: true },
      { id: '3', name: 'Транспорт', isDefault: true },
      { id: '4', name: 'Аптека', isDefault: false },
      { id: '5', name: 'другое ', isDefault: false },
    ];
    const list = await cats.getAll('u1');
    assert.deepStrictEqual(list.map((c) => c.id), ['2', '3', '4', '1', '5']);
  });

  summary();
})();
