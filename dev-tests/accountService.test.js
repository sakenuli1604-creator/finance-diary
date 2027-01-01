// Счета: тип карточки, банк/цифры, цель для накоплений, запрет смены валюты при наличии истории
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

(async () => {
  console.log('accountService');
  const mod = await bundle('server/src/services/accountService.ts', 'accountService');
  const S = mod.default || Object.values(mod).find((v) => v && v.create);

  let created = null;
  let updated = null;
  let existing = { id: 'a1', userId: 'u1', type: 'card', bankName: 'Kaspi', cardLast4: '9857', progressGoalId: null, currency: '₸' };
  let txCount = 0;
  global.__prisma = {
    account: {
      findFirst: async () => existing,
      create: async (q) => ((created = q.data), q.data),
      update: async (q) => ((updated = q.data), q.data),
    },
    goal: { findFirst: async (q) => (q.where.id === 'goal-mine' ? { id: 'goal-mine' } : null) },
    transaction: { count: async () => txCount },
    transfer: { count: async () => 0 },
  };

  await check('карта: банк обрезается, из цифр остаются только 4 последние', async () => {
    await S.create('u1', { name: 'Карта', type: 'card', bankName: '  Kaspi ', cardLast4: '98 57-xx', progressGoalId: 'goal-mine' });
    assert.deepStrictEqual([created.type, created.bankName, created.cardLast4, created.progressGoalId], ['card', 'Kaspi', '9857', null]);
  });
  await check('накопления: цель сохраняется, банк и цифры обнуляются', async () => {
    await S.create('u1', { name: 'Копилка', type: 'savings', bankName: 'X', cardLast4: '1234', progressGoalId: 'goal-mine' });
    assert.deepStrictEqual([created.type, created.bankName, created.cardLast4, created.progressGoalId], ['savings', null, null, 'goal-mine']);
  });
  await check('чужая цель игнорируется', async () => {
    await S.create('u1', { name: 'Копилка', type: 'savings', progressGoalId: 'чужая-цель' });
    assert.strictEqual(created.progressGoalId, null);
  });
  await check('неизвестный тип -> other', async () => {
    await S.create('u1', { name: 'X', type: 'hacker' });
    assert.strictEqual(created.type, 'other');
  });
  await check('смена типа card -> cash обнуляет банк и цифры', async () => {
    await S.update('u1', 'a1', { type: 'cash' });
    assert.deepStrictEqual([updated.type, updated.bankName, updated.cardLast4], ['cash', null, null]);
  });
  await check('переименование трогает только name', async () => {
    await S.update('u1', 'a1', { name: 'Новое имя' });
    assert.deepStrictEqual(Object.keys(updated), ['name']);
  });
  await check('пустые строки очищают банк и цифры', async () => {
    await S.update('u1', 'a1', { bankName: '', cardLast4: '' });
    assert.deepStrictEqual([updated.bankName, updated.cardLast4], [null, null]);
  });
  await check('смена валюты запрещена, если есть операции', async () => {
    txCount = 3;
    await assert.rejects(() => S.update('u1', 'a1', { currency: '$' }), /Cannot change currency/);
  });
  await check('смена валюты разрешена у пустого счёта', async () => {
    txCount = 0;
    await S.update('u1', 'a1', { currency: '$' });
    assert.strictEqual(updated.currency, '$');
  });
  summary();
})();
