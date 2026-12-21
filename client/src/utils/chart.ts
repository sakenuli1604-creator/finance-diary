// Помощники для графика «Динамика»: круглые деления оси Y и подписи недель/дней.
// Ключи бакетов приходят с сервера строкой YYYY-MM-DD (для месяцев — YYYY-MM).

const pad2 = (n: number) => String(n).padStart(2, '0');

// Дату разбираем вручную: new Date('2026-11-30') — это полночь UTC, и в часовых поясах западнее UTC день «съезжает»
const parseKey = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

/**
 * Деления оси Y: «круглый» шаг (1, 2, 5 × 10^n) вместо 0 / 3.5k / 7k / 10.5k → 0 / 5k / 10k / 15k.
 * Верх оси — ближайшее деление не ниже максимума, так что столбик никогда не упирается в потолок.
 */
export const niceAxis = (max: number, targetIntervals = 4): { top: number; ticks: number[] } => {
  if (!isFinite(max) || max <= 0) return { top: 1, ticks: [0] };
  const raw = max / targetIntervals;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const step = nice * mag;
  const count = Math.ceil(max / step - 1e-9);
  const ticks: number[] = [];
  for (let i = 0; i <= count; i++) ticks.push(i * step);
  return { top: count * step, ticks };
};

// Короткая подпись недели для оси: «7–13.12» внутри одного месяца и «30.11–6.12» на стыке месяцев
export const weekRangeLabel = (key: string): string => {
  const start = parseKey(key);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()}–${end.getDate()}.${pad2(end.getMonth() + 1)}`;
  }
  return `${start.getDate()}.${pad2(start.getMonth() + 1)}–${end.getDate()}.${pad2(end.getMonth() + 1)}`;
};

// Полная подпись недели для подсказки: «30.11–06.12»
export const weekRangeFull = (key: string): string => {
  const start = parseKey(key);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  const fmt = (d: Date) => `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}`;
  return `${fmt(start)}–${fmt(end)}`;
};

// Подпись дня для оси: «15.12»
export const dayLabel = (key: string): string => {
  const d = parseKey(key);
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}`;
};

export const monthShort = (key: string): string =>
  parseKey(`${key}-01`).toLocaleDateString('ru-RU', { month: 'short' });

export const monthLong = (key: string): string =>
  parseKey(`${key}-01`).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });

export const dayFull = (key: string): string => parseKey(key).toLocaleDateString('ru-RU');
