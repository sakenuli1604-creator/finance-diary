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

// Процент с запятой, как и суммы (46,2%, а не 46.2%)
export const formatPercent = (value: number, digits = 1): string =>
  `${value.toFixed(digits).replace('.', ',')}%`;

// В части старых операций название начинается с суммы банковской строки ("- 780,00 ₸ Перевод Анар Б.").
// Для отображения убираем этот префикс; если после него ничего нет — оставляем как есть.
const AMOUNT_PREFIX = /^\s*[+\-−–]\s*\d[\d\s\u00A0]*(?:[.,]\d+)?\s*(?:₸|₽|₴|\$|€)\s*/;
export const cleanTitle = (title?: string | null): string => {
  if (!title) return '';
  const cleaned = title.replace(AMOUNT_PREFIX, '').trim();
  return cleaned || title;
};

// Дата операции. Время показываем только если оно задано (у импортированных записей там 00:00)
export const formatOperationDate = (iso: string, withDate = true): string => {
  const d = new Date(iso);
  const hasTime = d.getHours() !== 0 || d.getMinutes() !== 0;
  const time = hasTime ? d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
  if (!withDate) return time;
  const day = d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  return time ? `${day}, ${time}` : day;
};
