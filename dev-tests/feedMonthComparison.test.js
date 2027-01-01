// Лента: сравнение расходов с прошлым месяцем не показывается в первые дни месяца
// и сравнивает одинаковое число дней, а не полный прошлый месяц.
process.env.TZ = 'UTC';
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

(async () => {
  console.log('feed / month comparison');
  const RealDate = Date;
  let now = new RealDate('2026-01-15T05:00:00Z'); // 15 января, 10:00 по Алматы
  global.Date = class extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(now.getTime());
      else super(...args);
    }
    static now() {
      return now.getTime();
    }
  };

  let transactionCalls = [];
  global.__prisma = {
    user: {
      findUnique: async () => ({ timezone: 'Asia/Almaty', primaryCurrency: '₸' }),
    },
    transaction: {
      findMany: async (args) => {
        transactionCalls.push(args);
        return transactionCalls.length === 1
          ? [{ amount: 50_000, currency: '₸' }]
          : [{ amount: 100_000, currency: '₸' }];
      },
    },
  };

  const feed = (await bundle('server/src/services/feedService.ts', 'feedsvc')).default;
  const compare = () => feed.getMonthComparison('u1', '₸', {});

  await check('1–2 января сравнение не показывается и операции не запрашиваются', async () => {
    for (const iso of ['2026-01-01T05:00:00Z', '2026-01-02T05:00:00Z']) {
      now = new RealDate(iso);
      transactionCalls = [];
      assert.strictEqual(await compare(), null);
      assert.strictEqual(transactionCalls.length, 0);
    }
  });

  await check('с 3-го дня сравниваются одинаковые отрезки: 15 дней этого месяца с 15 днями прошлого', async () => {
    now = new RealDate('2026-01-15T05:00:00Z');
    transactionCalls = [];
    const event = await compare();
    assert.strictEqual(transactionCalls.length, 2);
    const [thisRange, lastRange] = transactionCalls.map((c) => c.where.transactionDate);
    assert.strictEqual((thisRange.lt - thisRange.gte) / 86400000, 15);
    assert.strictEqual((lastRange.lt - lastRange.gte) / 86400000, 15);
    assert.strictEqual(event.id, 'month-comparison');
    assert.match(event.description, /снизились на 50%/);
  });

  global.Date = RealDate;
  summary();
})();
