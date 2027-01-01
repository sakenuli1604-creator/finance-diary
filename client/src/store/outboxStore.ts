import { create } from 'zustand';
import { transactionsAPI, CreateTransactionData, CreateSplitTransactionData } from '../api/transactions';
import { transfersAPI, CreateTransferData } from '../api/transfers';
import { isNetworkError, loadCache } from '../utils/offlineCache';

// Очередь операций, добавленных без сети. Хранится в localStorage и отправляется, когда связь появится.
// У каждой свой clientId: если сервер уже получил операцию, а ответ потерялся, дубля не будет.
export type OutboxKind = 'transaction' | 'split' | 'transfer';
export type OutboxData = (CreateTransactionData | CreateSplitTransactionData | CreateTransferData) & { clientId?: string };

export interface OutboxItem {
  userId: string;
  // у записей, сделанных до появления разбивки и переводов, поля нет — это обычная операция
  kind?: OutboxKind;
  data: OutboxData;
  // сервер отказался принять (например, счёт удалён) — повторять бесполезно, ждём решения пользователя
  error?: string;
}

const KEY = 'fd-outbox';

const read = (): OutboxItem[] => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

const write = (items: OutboxItem[]) => localStorage.setItem(KEY, JSON.stringify(items));

export const newClientId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export const currentUserId = (): string => loadCache<{ id: string }>('user')?.id || '';

const send = (item: OutboxItem): Promise<unknown> => {
  if (item.kind === 'split') return transactionsAPI.createSplit(item.data as CreateSplitTransactionData);
  if (item.kind === 'transfer') return transfersAPI.create(item.data as CreateTransferData);
  return transactionsAPI.create(item.data as CreateTransactionData);
};

export const outboxAmount = (item: OutboxItem): number =>
  item.kind === 'split'
    ? (item.data as CreateSplitTransactionData).parts.reduce((sum, p) => sum + p.amount, 0)
    : (item.data as CreateTransactionData).amount;

interface OutboxState {
  items: OutboxItem[];
  isSending: boolean;
  add: (data: OutboxData, kind?: OutboxKind) => void;
  remove: (clientId: string) => void;
  flush: () => Promise<number>;
}

export const useOutboxStore = create<OutboxState>((set, get) => ({
  items: read(),
  isSending: false,

  add: (data, kind = 'transaction') => {
    const items = [...read(), { userId: currentUserId(), kind, data }];
    write(items); // если записать не вышло — пусть ошибка дойдёт до формы, а не потеряется молча
    set({ items });
  },

  remove: (clientId) => {
    const items = read().filter((i) => i.data.clientId !== clientId);
    write(items);
    set({ items });
  },

  // Возвращает, сколько операций удалось отправить
  flush: async () => {
    const userId = currentUserId();
    if (get().isSending || !userId) return 0;
    set({ isSending: true });
    let sent = 0;
    try {
      for (const item of read().filter((i) => i.userId === userId && !i.error)) {
        try {
          await send(item);
          get().remove(item.data.clientId!);
          sent += 1;
        } catch (error: any) {
          const status = error?.response?.status;
          // нет связи, вход истёк или сервер прилёг — оставляем в очереди и пробуем позже
          if (isNetworkError(error) || status === 401 || !status || status >= 500) break;
          const message = error.response?.data?.message || 'Сервер не принял операцию';
          const items = read().map((i) =>
            i.data.clientId === item.data.clientId ? { ...i, error: message } : i
          );
          write(items);
          set({ items });
        }
      }
    } finally {
      set({ isSending: false });
    }
    return sent;
  },
}));
