// Импорт выписки: поиск дублей (тот же счёт, тип, сумма, календарный день) и подсказка категории по истории
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

const day = (y, m, d, h = 0) => new Date(y, m - 1, d, h, 0, 0);
const dayStart = (y, m, d) => day(y, m, d).toISOString();
const dayEnd = (y, m, d) => new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();
const row = (y, m, d, amount, type, title) => ({
  date: dayStart(y, m, d), dayStart: dayStart(y, m, d), dayEnd: dayEnd(y, m, d), amount, type, title,
});

(async () => {
  console.log('analyzeImport');
  const mod = await bundle('server/src/services/transactionService.ts', 'transactionService');
  const service = mod.default || Object.values(mod).find((v) => v && v.analyzeImport);

  const existing = [
    { type: 'expense', amount: 70, transactionDate: day(2026, 10, 2, 14) }, // внесена вручную днём
    { type: 'expense', amount: 30000, transactionDate: day(2026, 10, 2, 0) }, // ранее импортирована (полночь)
    { type: 'income', amount: 500, transactionDate: day(2026, 10, 2, 0) },
  ];
  const history = [
    { title: 'Билет Avtobys. Оплата проезда', type: 'expense', categoryId: 'c-transport' },
    { title: 'билет  avtobys. оплата проезда ', type: 'expense', categoryId: 'c-transport' },
    { title: 'Билет Avtobys. Оплата проезда', type: 'expense', categoryId: 'c-other' },
    { title: 'ИП АМИР Н.', type: 'expense', categoryId: 'c-shop' },
  ];
  global.__prisma = {
    account: { findFirst: async () => ({ id: 'a1' }) },
    transaction: { findMany: async (q) => (q.select && q.select.amount ? existing : history) },
  };

  const rows = [
    row(2026, 10, 2, 70, 'expense', 'Билет Avtobys. Оплата проезда'), // дубль ручной записи
    row(2026, 10, 2, 70, 'expense', 'Билет Avtobys. Оплата проезда'), // в базе одна запись -> вторая не дубль
    row(2026, 10, 3, 70, 'expense', 'Билет Avtobys. Оплата проезда'), // другой день
    row(2026, 10, 2, 30000, 'expense', 'ИП АМИР Н.'), // дубль прошлого импорта
    row(2026, 10, 2, 500, 'expense', 'Багдат Т.'), // та же сумма, но другой тип
    row(2026, 10, 2, 500, 'income', 'Тәжікен М.'), // дубль дохода
  ];
  const result = await service.analyzeImport('u1', 'a1', rows);

  await check('дубли: день, сумма, тип, «расходование» совпадений', () =>
    assert.deepStrictEqual(result.duplicates, [true, false, false, true, false, true]));
  await check('категории: по истории, регистр и пробелы не важны, побеждает самая частая', () =>
    assert.deepStrictEqual(result.suggestions, ['c-transport', 'c-transport', 'c-transport', 'c-shop', null, null]));
  await check('чужой/несуществующий счёт -> ошибка', async () => {
    global.__prisma.account.findFirst = async () => null;
    await assert.rejects(() => service.analyzeImport('u1', 'nope', rows), /Account not found/);
  });
  summary();
})();
