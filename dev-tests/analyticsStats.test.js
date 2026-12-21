// Категории с галочкой «не учитывать в статистике»: аналитика их не видит, а правка базовой категории меняет только галочку
process.env.TZ = 'Asia/Almaty';
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

(async () => {
  console.log('server/analyticsService + categoryService (excludeFromStats)');

  // Заглушка Prisma: запоминает, с какими аргументами вызвали findMany/update
  const calls = [];
  const rec = (model, method, ret) => async (args) => {
    calls.push({ model, method, args });
    return typeof ret === 'function' ? ret(args) : ret;
  };
  global.__prisma = {
    user: { findUnique: rec('user', 'findUnique', { primaryCurrency: '₸' }) },
    account: { findMany: rec('account', 'findMany', []) },
    transaction: { findMany: rec('transaction', 'findMany', []) },
    category: {
      findFirst: async ({ where }) => global.__cat,
      update: rec('category', 'update', (a) => ({ ...global.__cat, ...a.data })),
    },
  };

  const analytics = (await bundle('server/src/services/analyticsService.ts', 'analytics')).default;
  const categories = (await bundle('server/src/services/categoryService.ts', 'categories')).default;

  const txWheres = () => calls.filter((c) => c.model === 'transaction').map((c) => c.args.where);

  await check('все выборки аналитики по операциям исключают категории с excludeFromStats', async () => {
    const from = new Date('2026-12-01'), to = new Date('2026-12-31');
    await analytics.getSummary('u1', from, to);
    await analytics.getByCategory('u1', from, to);
    await analytics.getTrends('u1', from, to, 'week');
    await analytics.getTopExpenses('u1', from, to, 5);
    await analytics.getTopExpenses('u1', from, to, 5, [], 'income');
    await analytics.getProjectsBreakdown('u1', from, to);
    await analytics.getRegularTagsBreakdown('u1', from, to);
    await analytics.getExpensiveDays('u1', from, to);
    await analytics.getRatingStats('u1');
    await analytics.getPendingReviews('u1');
    await analytics.getRegrettedPurchases('u1');
    const wheres = txWheres();
    assert.strictEqual(wheres.length, 11);
    wheres.forEach((w, i) => {
      assert.deepStrictEqual(w.category, { excludeFromStats: false }, `выборка №${i + 1} не фильтрует долги`);
      assert.strictEqual(w.isDeleted, false);
    });
  });

  await check('базовая категория: можно менять только галочку, название и цвет не трогаются', async () => {
    calls.length = 0;
    global.__cat = { id: 'c1', userId: 'u1', isDefault: true, name: 'Другое' };
    await categories.update('u1', 'c1', { name: 'Взлом', color: '#000000', excludeFromStats: true });
    const upd = calls.find((c) => c.method === 'update');
    assert.deepStrictEqual(upd.args.data, { excludeFromStats: true });
    await assert.rejects(() => categories.update('u1', 'c1', { name: 'Взлом' }), /default category/);
  });

  await check('своя категория: галочка сохраняется вместе с остальными полями; чужая и общая — недоступны', async () => {
    calls.length = 0;
    global.__cat = { id: 'c2', userId: 'u1', isDefault: false, name: 'В долг' };
    await categories.update('u1', 'c2', { name: 'В долг', excludeFromStats: true });
    assert.deepStrictEqual(calls.find((c) => c.method === 'update').args.data, { name: 'В долг', excludeFromStats: true });

    global.__cat = { id: 'c3', userId: null, isDefault: true, name: 'Общая' };
    await assert.rejects(() => categories.update('u1', 'c3', { excludeFromStats: true }), /not found/);
    global.__cat = { id: 'c4', userId: 'u2', isDefault: false, name: 'Чужая' };
    await assert.rejects(() => categories.update('u1', 'c4', { excludeFromStats: true }), /not found/);
  });

  summary();
})();
