// Даты в аналитике считаются в часовом поясе пользователя, а не сервера (UTC)
process.env.TZ = 'UTC'; // как на Railway
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

(async () => {
  console.log('server/analyticsService — даты по Алматы');
  let rows = [];
  global.__prisma = {
    user: { findUnique: async () => ({ primaryCurrency: '₸', timezone: 'Asia/Almaty' }) },
    transaction: { findMany: async () => rows },
  };
  const analytics = (await bundle('server/src/services/analyticsService.ts', 'analyticsDates')).default;
  const op = (iso, amount) => ({ transactionDate: new Date(iso), amount, type: 'expense', currency: '₸', tags: [] });
  // границы декабря по Алматы, как их присылает клиент
  const from = new Date('2026-11-30T19:00:00Z');
  const to = new Date('2026-12-31T18:59:59Z');
  const get = (list, key) => list.find((x) => x.date === key);

  await check('понедельник 01:00 по Алматы попадает в новую неделю, а не в прошлую', async () => {
    rows = [op('2026-12-06T20:00:00Z', 100)];
    const t = await analytics.getTrends('u1', from, to, 'week');
    assert.strictEqual(get(t, '2026-12-07').expense, 100);
    assert.strictEqual(get(t, '2026-11-30').expense, 0);
    assert.deepStrictEqual(t.map((x) => x.date), ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
  });

  await check('дни: операция в 00:00 остаётся в своём дне; в декабре ровно 31 день', async () => {
    rows = [op('2026-11-30T19:00:00Z', 50)];
    const t = await analytics.getTrends('u1', from, to, 'day');
    assert.strictEqual(get(t, '2026-12-01').expense, 50);
    assert.strictEqual(t.length, 31);
    assert.strictEqual(t[0].date, '2026-12-01');
  });

  await check('месяцы: 1 января 02:00 по Алматы — это уже январь; год даёт 12 бакетов без пропусков', async () => {
    rows = [op('2026-12-31T21:00:00Z', 7)];
    const t = await analytics.getTrends('u1', new Date('2025-12-31T19:00:00Z'), new Date('2026-12-31T18:59:59Z'), 'month');
    assert.strictEqual(t.filter((x) => x.date.startsWith('2026')).length, 12);
    assert.strictEqual(get(t, '2027-01').expense, 7);
  });

  await check('дорогие дни — тоже по Алматы', async () => {
    rows = [op('2026-12-09T20:00:00Z', 500)];
    const d = await analytics.getExpensiveDays('u1', from, to);
    assert.strictEqual(d[0].date, '2026-12-10');
  });

  summary();
})();
