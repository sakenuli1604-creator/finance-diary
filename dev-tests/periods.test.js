// Аналитика: границы периодов с листанием назад, предыдущий период для сравнения, подписи.
// Функции лежат внутри Analytics.tsx, поэтому вырезаем нужный кусок по маркерам и выполняем отдельно.
process.env.TZ = 'Asia/Almaty';
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const { ROOT } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

// «сейчас» = воскресенье, 15 ноября 2026, 10:00 по Алматы
const RealDate = Date;
const NOW = new RealDate('2026-11-15T10:00:00+05:00').getTime();
global.Date = class extends RealDate {
  constructor(...a) { if (a.length === 0) super(NOW); else super(...a); }
  static now() { return NOW; }
};

(async () => {
  console.log('Analytics period helpers');
  const src = fs.readFileSync(path.join(ROOT, 'client/src/pages/Analytics.tsx'), 'utf8');
  const start = src.indexOf('type Period');
  const end = src.indexOf('// Изменение к прошлому периоду');
  assert.ok(start > -1 && end > start, 'маркеры в Analytics.tsx не найдены — обновите тест');
  const js = esbuild.transformSync(src.slice(start, end) + '\nmodule.exports = { getPeriodBounds, getPrevBounds, periodLabel };', { loader: 'ts' }).code;
  const m = { exports: {} };
  new Function('module', 'exports', js)(m, m.exports);
  const { getPeriodBounds, getPrevBounds, periodLabel } = m.exports;

  const f = (d) => d.toLocaleString('sv-SE'); // 2026-11-09 00:00:00 (локальное время)
  const span = (b) => `${f(b.from)} → ${f(b.to)}`;

  await check('неделя пн–вс: текущая до сегодня, прошлая целиком', () => {
    assert.strictEqual(span(getPeriodBounds('week', 0)), '2026-11-09 00:00:00 → 2026-11-15 23:59:59');
    assert.strictEqual(span(getPeriodBounds('week', -1)), '2026-11-02 00:00:00 → 2026-11-08 23:59:59');
  });
  await check('месяц: текущий до сегодня, прошлый целиком', () => {
    assert.strictEqual(span(getPeriodBounds('month', 0)), '2026-11-01 00:00:00 → 2026-11-15 23:59:59');
    assert.strictEqual(span(getPeriodBounds('month', -1)), '2026-10-01 00:00:00 → 2026-10-31 23:59:59');
  });
  await check('год: текущий до сегодня, прошлый целиком', () => {
    assert.strictEqual(span(getPeriodBounds('year', 0)), '2026-01-01 00:00:00 → 2026-11-15 23:59:59');
    assert.strictEqual(span(getPeriodBounds('year', -1)), '2025-01-01 00:00:00 → 2025-12-31 23:59:59');
  });
  await check('сравнение: для неполного периода — столько же дней, для полного — весь прошлый', () => {
    assert.strictEqual(span(getPrevBounds('month', 0)), '2026-10-01 00:00:00 → 2026-10-15 23:59:59');
    assert.strictEqual(span(getPrevBounds('month', -1)), '2026-09-01 00:00:00 → 2026-09-30 23:59:59');
  });
  await check('подписи периодов', () => {
    assert.strictEqual(periodLabel('month', 0), 'Ноябрь 2026');
    assert.strictEqual(periodLabel('year', -1), '2025');
    assert.match(periodLabel('week', 0), /^9–15 нояб/);
  });
  summary();
})();
