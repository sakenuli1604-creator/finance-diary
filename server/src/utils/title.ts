// Старые импортированные названия начинались с суммы («- 780,00 ₸ Перевод Анар Б.») — убираем этот префикс.
// Та же логика, что cleanTitle на клиенте
const AMOUNT_PREFIX = /^\s*[+\-−–]\s*\d[\d\s\u00A0]*(?:[.,]\d+)?\s*(?:₸|₽|₴|\$|€)\s*/;

export const cleanTitle = (title?: string | null): string => {
  if (!title) return '';
  const cleaned = title.replace(AMOUNT_PREFIX, '').trim();
  return cleaned || title;
};
