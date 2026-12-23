// Локальные копии справочников (счета, категории, теги) и профиля — чтобы форму операции можно было
// заполнить без сети. Ошибки localStorage (приватный режим, переполнение) молча игнорируем.
const PREFIX = 'fd-cache:';

export const saveCache = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // без кэша приложение работает как раньше
  }
};

export const loadCache = <T,>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

export const clearCache = (): void => {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // нечего чистить
  }
};

// Нет ответа сервера вообще (нет связи, таймаут) — в отличие от ошибки, которую сервер вернул сам
export const isNetworkError = (error: any): boolean => !!error && !error.response && !!error.request;
