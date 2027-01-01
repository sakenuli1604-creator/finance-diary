// Валидация бюджета и детерминированная сортировка топ-операций
process.env.TZ = 'UTC';
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

(async () => {
  console.log('budgets / top expenses');

  let created = null;
  let updated = null;
  let existing = { id: 'b1', userId: 'u1', name: 'Еда', amount: 1000, period: 'monthly', currency: '₸' };
  let category = { id: 'c1', userId: 'u1' };

  global.__prisma = {
    budget: {
      create: async ({ data }) => {
        created = data;
        return { id: 'b-new', ...data, category: null };
      },
      update: async ({ where, data }) => {
        updated = { where, data };
        return { id: where.id, ...data, category: null };
      },
      findFirst: async ({ where }) =>
        where.id === existing.id && where.userId === existing.userId ? existing : null,
    },
    category: {
      findFirst: async ({ where }) => (where.id === category.id ? category : null),
    },
    user: {
      findUnique: async () => ({ primaryCurrency: '₸' }),
    },
  };

  const budgets = (await bundle('server/src/services/budgetService.ts', 'budgetsvc')).default;

  await check('бюджет с нулевым или отрицательным лимитом не создаётся', async () => {
    await assert.rejects(
      () => budgets.create('u1', { name: 'Еда', amount: 0, period: 'monthly' }),
      /positive/
    );
    await assert.rejects(
      () => budgets.create('u1', { name: 'Еда', amount: -100, period: 'monthly' }),
      /positive/
    );
    await assert.rejects(
      () => budgets.create('u1', { name: 'Еда', amount: NaN, period: 'monthly' }),
      /positive/
    );
    assert.strictEqual(created, null);
  });

  await check('при редактировании лимит 0 отклоняется, а валидное изменение сохраняется', async () => {
    await assert.rejects(
      () => budgets.update('u1', 'b1', { amount: 0 }),
      /amount must be positive/
    );
    assert.strictEqual(updated, null);

    await budgets.update('u1', 'b1', { amount: 2500, categoryId: null });
    assert.strictEqual(updated.data.amount, 2500);
    assert.strictEqual(updated.data.categoryId, null);
  });

  await check('топ-операции сортируются по сумме, затем по дате и id', async () => {
    let captured = null;
    global.__prisma.transaction = {
      findMany: async (args) => {
        captured = args;
        return [];
      },
    };
    const analytics = (await bundle('server/src/services/analyticsService.ts', 'analyticssvc')).default;
    await analytics.getTopExpenses('u1', undefined, undefined, 5);
    assert.deepStrictEqual(captured.orderBy, [
      { amount: 'desc' },
      { transactionDate: 'desc' },
      { id: 'desc' },
    ]);
  });

  summary();
})();
