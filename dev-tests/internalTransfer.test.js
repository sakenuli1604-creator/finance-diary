// Распознавание переводов между своими счетами в выписке
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

(async () => {
  console.log('client/utils/internalTransfer');
  const { isInternalTransfer } = await bundle('client/src/utils/internalTransfer.ts', 'internalTransfer');

  await check('депозит и «свой счёт» распознаются в разных формулировках и регистре', () => {
    for (const t of [
      'Пополнение С Kaspi Депозита',
      'Перевод На Kaspi Депозит',
      '- 5 000,00 ₸ Перевод на свой счет',
      'Пополнение со своего счёта',
      'Перевод на свою карту',
      'ПЕРЕВОД МЕЖДУ СВОИМИ СЧЕТАМИ',
      'На депозит',
    ]) assert.ok(isInternalTransfer(t), t);
  });

  await check('переводы другим людям и обычные покупки не трогаются', () => {
    for (const t of [
      'Перевод Анар Б.',
      'Перевод Алихан Ж.',
      'Покупка Magnum',
      'Пополнение В Kaspi Терминале',
      'Своя кухня',
      '',
      undefined,
    ]) assert.ok(!isInternalTransfer(t), String(t));
  });

  summary();
})();
