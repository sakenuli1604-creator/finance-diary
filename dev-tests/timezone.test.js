// Границы дня/недели/месяца/года в часовом поясе пользователя (включая переход на летнее время)
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

(async () => {
  console.log('timezone');
  const T = await bundle('server/src/utils/timezone.ts', 'timezone');
  const iso = (d) => d.toISOString();
  // 15 ноября 2026, 21:30 UTC = 16 ноября 02:30 в Алматы (UTC+5): там уже понедельник 16-го
  const now = new Date('2026-11-15T21:30:00Z');

  await check('Алматы: начало дня', () => assert.strictEqual(iso(T.startOfDayTz(now, 'Asia/Almaty')), '2026-11-15T19:00:00.000Z'));
  await check('Алматы: начало недели (пн 16 ноября)', () => assert.strictEqual(iso(T.startOfWeekTz(now, 'Asia/Almaty')), '2026-11-15T19:00:00.000Z'));
  await check('Алматы: начало месяца и следующего', () => {
    assert.strictEqual(iso(T.startOfMonthTz(now, 'Asia/Almaty')), '2026-10-31T19:00:00.000Z');
    assert.strictEqual(iso(T.startOfMonthTz(now, 'Asia/Almaty', 1)), '2026-11-30T19:00:00.000Z');
  });
  await check('Алматы: начало года', () => assert.strictEqual(iso(T.startOfYearTz(now, 'Asia/Almaty')), '2025-12-31T19:00:00.000Z'));
  await check('UTC: начало дня', () => assert.strictEqual(iso(T.startOfDayTz(now, 'UTC')), '2026-11-15T00:00:00.000Z'));
  await check('Нью-Йорк: осенний переход (сутки 25 часов, 1 ноября 2026)', () => {
    const d = new Date('2026-11-01T15:00:00Z');
    assert.strictEqual(iso(T.startOfDayTz(d, 'America/New_York')), '2026-11-01T04:00:00.000Z');
    assert.strictEqual(iso(T.addDaysTz(d, 1, 'America/New_York')), '2026-11-02T05:00:00.000Z');
  });
  await check('Нью-Йорк: весенний переход (сутки 23 часа, 8 марта 2026)', () => {
    const d = new Date('2026-03-08T15:00:00Z');
    assert.strictEqual(iso(T.startOfDayTz(d, 'America/New_York')), '2026-03-08T05:00:00.000Z');
    assert.strictEqual(iso(T.addDaysTz(d, 1, 'America/New_York')), '2026-03-09T04:00:00.000Z');
  });
  await check('isValidTimeZone', () => {
    assert.strictEqual(T.isValidTimeZone('Asia/Almaty'), true);
    assert.strictEqual(T.isValidTimeZone('Mars/Base'), false);
    assert.strictEqual(T.isValidTimeZone(''), false);
    assert.strictEqual(T.isValidTimeZone(5), false);
  });
  summary();
})();
