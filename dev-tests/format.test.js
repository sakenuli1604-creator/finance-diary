// Общие форматтеры клиента: деньги, склонения, проценты, очистка названий, дата операции
process.env.TZ = 'Asia/Almaty';
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

const norm = (s) => s.replace(/\s/g, ' '); // у ru-RU разделитель разрядов — неразрывный пробел

(async () => {
  console.log('client/utils/format');
  const F = await bundle('client/src/utils/format.ts', 'format');

  await check('formatMoney: целые без копеек, дробные всегда с двумя знаками', () => {
    assert.strictEqual(norm(F.formatMoney(5000)), '5 000');
    assert.strictEqual(norm(F.formatMoney(462718.1)), '462 718,10');
    assert.strictEqual(norm(F.formatMoney(423652.59)), '423 652,59');
    assert.strictEqual(norm(F.formatMoney(0.1 + 0.2)), '0,30');
    assert.strictEqual(norm(F.formatMoney(0)), '0');
  });
  await check('pluralize: операция / операции / операций', () => {
    const f = (n) => F.pluralize(n, ['операция', 'операции', 'операций']);
    [[1, 'операция'], [2, 'операции'], [4, 'операции'], [5, 'операций'], [11, 'операций'], [12, 'операций'], [21, 'операция'], [22, 'операции'], [100, 'операций'], [101, 'операция']]
      .forEach(([n, word]) => assert.strictEqual(f(n), word, `n=${n}`));
  });
  await check('countOperations / countDays', () => {
    assert.strictEqual(F.countOperations(3), '3 операции');
    assert.strictEqual(F.countDays(21), '21 день');
  });
  await check('formatPercent: запятая как в суммах', () => assert.strictEqual(F.formatPercent(46.2), '46,2%'));
  await check('distributePercentages: доли всегда суммируются в 100', () => {
    assert.deepStrictEqual(F.distributePercentages([1, 1, 1], 0), [34, 33, 33]);
    assert.deepStrictEqual(F.distributePercentages([1, 2, 3], 0), [17, 33, 50]);
    assert.deepStrictEqual(F.distributePercentages([50, 30, 20], 0), [50, 30, 20]);
    assert.strictEqual(Math.round(F.distributePercentages([1, 1, 1], 1).reduce((s, v) => s + v, 0) * 10) / 10, 100);
    assert.deepStrictEqual(F.distributePercentages([0, 0], 0), [0, 0]);
    assert.strictEqual(F.formatPercent(38, 0), '38%');
  });
  await check('cleanTitle: убирает сумму в начале, пустой остаток не трогает', () => {
    assert.strictEqual(F.cleanTitle('- 780,00 ₸ Перевод Анар Б.'), 'Перевод Анар Б.');
    assert.strictEqual(F.cleanTitle('+ 1 000,00 ₸ Пополнение Данияр С.'), 'Пополнение Данияр С.');
    assert.strictEqual(F.cleanTitle('Кофе'), 'Кофе');
    assert.strictEqual(F.cleanTitle('- 150 ₸'), '- 150 ₸');
    assert.strictEqual(F.cleanTitle(null), '');
  });
  await check('formatOperationDate: время скрыто, если 00:00', () => {
    const midnight = new Date(2026, 10, 13, 0, 0).toISOString();
    const afternoon = new Date(2026, 10, 13, 14, 30).toISOString();
    assert.match(F.formatOperationDate(midnight), /^13 нояб/);
    assert.ok(!/:/.test(F.formatOperationDate(midnight)));
    assert.match(F.formatOperationDate(afternoon), /14:30$/);
    assert.strictEqual(F.formatOperationDate(midnight, false), '');
    assert.strictEqual(F.formatOperationDate(afternoon, false), '14:30');
  });
  summary();
})();
