// Единое форматирование для всего приложения

const nf0 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Целые суммы — без копеек ("5 000"), дробные — всегда ровно с двумя знаками ("462 718,10").
// Раньше одна и та же страница показывала то "423 652,59", то "462 718,1".
export const formatMoney = (amount: number): string => {
  const rounded = Math.round((amount + Number.EPSILON) * 100) / 100;
  return Number.isInteger(rounded) ? nf0.format(rounded) : nf2.format(rounded);
};

// Склонение по числу: 1 операция, 2 операции, 5 операций, 21 операция, 11 операций
export const pluralize = (n: number, forms: [string, string, string]): string => {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (last > 1 && last < 5) return forms[1];
  if (last === 1) return forms[0];
  return forms[2];
};

export const countOperations = (n: number): string =>
  `${n} ${pluralize(n, ['операция', 'операции', 'операций'])}`;

export const countDays = (n: number): string =>
  `${n} ${pluralize(n, ['день', 'дня', 'дней'])}`;
