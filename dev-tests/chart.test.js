// Помощники графика «Динамика»: круглые деления оси Y и подписи недель
process.env.TZ = 'Asia/Almaty';
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

(async () => {
  console.log('client/utils/chart');
  const C = await bundle('client/src/utils/chart.ts', 'chart');

  await check('niceAxis: 14 000 → 0 / 5k / 10k / 15k, а не 0 / 3.5k / 7k / 10.5k / 14k', () => {
    const a = C.niceAxis(14000);
    assert.deepStrictEqual(a.ticks, [0, 5000, 10000, 15000]);
    assert.strictEqual(a.top, 15000);
  });

  await check('niceAxis: верх оси никогда не ниже максимума, шаг — 1/2/5 × 10^n', () => {
    for (const max of [1, 7, 99, 1234, 3500, 9999, 10001, 48250, 123456, 2_600_000]) {
      const a = C.niceAxis(max);
      assert.ok(a.top >= max, `top ${a.top} < max ${max}`);
      assert.ok(a.ticks.length >= 2 && a.ticks.length <= 6, `ticks: ${a.ticks}`);
      const step = a.ticks[1] - a.ticks[0];
      const norm = step / Math.pow(10, Math.floor(Math.log10(step)));
      assert.ok([1, 2, 5].includes(Math.round(norm * 1000) / 1000), `шаг ${step} не круглый`);
      assert.strictEqual(a.ticks[a.ticks.length - 1], a.top);
    }
  });

  await check('niceAxis: ровно на границе (20 000) не добавляет лишнего деления; пустые данные не ломаются', () => {
    assert.deepStrictEqual(C.niceAxis(20000).ticks, [0, 5000, 10000, 15000, 20000]);
    assert.deepStrictEqual(C.niceAxis(0), { top: 1, ticks: [0] });
    assert.deepStrictEqual(C.niceAxis(NaN), { top: 1, ticks: [0] });
  });

  await check('weekRangeLabel: стык месяцев 30.11 → «30.11–6.12», внутри месяца «7–13.12»', () => {
    assert.strictEqual(C.weekRangeLabel('2026-11-30'), '30.11–6.12');
    assert.strictEqual(C.weekRangeLabel('2026-12-07'), '7–13.12');
    assert.strictEqual(C.weekRangeLabel('2026-12-28'), '28.12–3.01');
  });

  await check('weekRangeFull: полный диапазон для подсказки', () => {
    assert.strictEqual(C.weekRangeFull('2026-11-30'), '30.11–06.12');
    assert.strictEqual(C.weekRangeFull('2026-12-07'), '07.12–13.12');
  });

  await check('подписи не зависят от часового пояса (дата разбирается как локальная, не UTC)', () => {
    assert.strictEqual(C.dayLabel('2026-12-01'), '01.12');
    assert.strictEqual(C.weekRangeLabel('2026-11-30'), '30.11–6.12');
  });

  summary();
})();
