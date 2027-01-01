// Фильтры операций: пресеты хранятся именем и превращаются в даты в момент запроса; границы дня — в часовом поясе пользователя
process.env.TZ = 'Asia/Almaty';
const RealDate = Date;
const NOW = new RealDate('2026-11-15T10:00:00+05:00').getTime();
global.Date = class extends RealDate {
  constructor(...a) { if (a.length === 0) super(NOW); else super(...a); }
  static now() { return NOW; }
};
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

(async () => {
  console.log('client/store/transactionFiltersStore');
  const S = await bundle('client/src/store/transactionFiltersStore.ts', 'filters');

  await check('пресеты сегодня / неделя / месяц', () => {
    assert.deepStrictEqual(S.resolveDateRange('today', '', ''), { from: '2026-11-15', to: '2026-11-15' });
    assert.deepStrictEqual(S.resolveDateRange('week', '', ''), { from: '2026-11-09', to: '2026-11-15' });
    assert.deepStrictEqual(S.resolveDateRange('month', '', ''), { from: '2026-11-01', to: '2026-11-15' });
  });
  await check('свой диапазон и «без периода»', () => {
    assert.deepStrictEqual(S.resolveDateRange('custom', '2026-10-01', ''), { from: '2026-10-01', to: undefined });
    assert.deepStrictEqual(S.resolveDateRange('', '', ''), {});
  });
  await check('границы дня в часовом поясе пользователя (Алматы, UTC+5)', () => {
    assert.strictEqual(S.localDayStartISO('2026-11-15'), '2026-11-14T19:00:00.000Z');
    assert.strictEqual(S.localDayEndISO('2026-11-15'), '2026-11-15T18:59:59.999Z');
    assert.strictEqual(S.localDayStartISO(''), undefined);
  });
  summary();
})();
