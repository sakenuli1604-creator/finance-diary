import React, { useEffect } from 'react';
import { useDialogStore } from '../../store/dialogStore';
import { Button } from './Button';

export const DialogHost: React.FC = () => {
  const current = useDialogStore((s) => s.queue[0]);
  const close = useDialogStore((s) => s.close);

  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, close]);

  if (!current) return null;

  // z-[70]: выше модалок (z-[60]) — подтверждение часто вызывается из них
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center px-6">
      <div className="absolute inset-0 bg-black bg-opacity-50" onClick={() => close(false)} />
      <div role="alertdialog" aria-modal="true" className="relative w-full max-w-sm bg-surface border border-line rounded-2xl shadow-xl p-5 space-y-4">
        <p className="text-primary whitespace-pre-line">{current.message}</p>
        <div className="flex gap-2">
          {current.kind === 'confirm' && (
            <Button variant="secondary" fullWidth onClick={() => close(false)}>
              Отмена
            </Button>
          )}
          <Button key={current.id} variant={current.danger ? 'danger' : 'primary'} fullWidth onClick={() => close(true)}>
            {current.confirmText}
          </Button>
        </div>
      </div>
    </div>
  );
};
