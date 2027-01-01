// Разбор строк PDF-выписки Kaspi: название не должно начинаться с суммы
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

(async () => {
  console.log('client/utils/pdfStatement');
  const { parsePdfStatementLines } = await bundle('client/src/utils/pdfStatement.ts', 'pdfStatement');
  const lines = [
    '23.11.26 - 150,00 ₸ Перевод Жасұлан Р.',
    '23.11.26 + 500,00 ₸ Пополнение Женисхан Р.',
    '22.11.26 - 700,00 ₸ Покупка Арбат',
    '20.11.26 - 70,00 ₸ Покупка Билет Avtobys. Оплата проезда',
    '16.11.26 - 5 285,37 ₸ Покупка FFT*PINDUODUO8',
    '(- 78,17 CNY)', // продолжение предыдущей строки — без даты, пропускается
    '15.11.26 - 8 000,00 ₸ Перевод на свой На Kaspi Депозит',
    '10.09.2026 Кофе 1 200,00 ₸ 0,00 ₸', // старый формат: описание перед суммами
  ];
  const { rows } = parsePdfStatementLines(lines);
  const titles = rows.map((r) => r['Описание']);

  await check('распознано 7 строк (строка без даты пропущена)', () => assert.strictEqual(rows.length, 7));
  await check('названия без суммы в начале', () => assert.deepStrictEqual(titles, [
    'Перевод Жасұлан Р.', 'Пополнение Женисхан Р.', 'Покупка Арбат',
    'Покупка Билет Avtobys. Оплата проезда', 'Покупка FFT*PINDUODUO8',
    'Перевод на свой На Kaspi Депозит', 'Кофе',
  ]));
  await check('знак суммы сохраняется (расход/доход различимы)', () => {
    assert.match(rows[0]['Сумма'], /^-/);
    assert.match(rows[1]['Сумма'], /^\+/);
  });
  summary();
})();
