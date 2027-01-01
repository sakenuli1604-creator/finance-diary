import React, { useEffect } from 'react';
import { useOutboxStore, currentUserId, outboxAmount } from '../store/outboxStore';
import { useAuthStore } from '../store/authStore';
import { confirmDialog } from '../store/dialogStore';
import { formatMoney } from '../utils/format';

// Показывает операции, ждущие отправки, и отправляет их при появлении сети
export const OutboxBanner: React.FC = () => {
  const token = useAuthStore((s) => s.token);
  const { items, isSending, flush, remove } = useOutboxStore();

  useEffect(() => {
    if (!token) return;
    const send = () => {
      flush();
    };
    send();
    window.addEventListener('online', send);
    document.addEventListener('visibilitychange', send);
    return () => {
      window.removeEventListener('online', send);
      document.removeEventListener('visibilitychange', send);
    };
  }, [token, flush]);

  const mine = token ? items.filter((i) => i.userId === currentUserId()) : [];
  if (mine.length === 0) return null;

  const waiting = mine.filter((i) => !i.error);
  const failed = mine.filter((i) => i.error);

  return (
    <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+6.5rem)] left-4 right-4 z-30 no-print">
      <div className="max-w-md mx-auto bg-surface border border-line rounded-xl shadow-lg px-4 py-3 text-sm space-y-2">
        {waiting.length > 0 && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-primary">Ждут отправки: {waiting.length}</span>
            <button className="text-blue-600 font-medium disabled:opacity-50" disabled={isSending} onClick={() => flush()}>
              {isSending ? 'Отправка…' : 'Отправить'}
            </button>
          </div>
        )}
        {failed.map((i) => (
          <div key={i.data.clientId} className="flex items-center justify-between gap-3">
            <span className="text-expense min-w-0 truncate">
              Не принята: {formatMoney(outboxAmount(i))} — {i.error}
            </span>
            <button
              className="text-secondary shrink-0"
              onClick={async () => {
                if (await confirmDialog('Убрать эту операцию из очереди? Она не будет сохранена.', { confirmText: 'Убрать' })) {
                  remove(i.data.clientId!);
                }
              }}
            >
              Убрать
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
