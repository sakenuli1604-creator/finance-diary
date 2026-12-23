import { create } from 'zustand';

export interface DialogRequest {
  id: number;
  kind: 'confirm' | 'alert';
  message: string;
  confirmText: string;
  danger: boolean;
  resolve: (ok: boolean) => void;
}

interface DialogState {
  queue: DialogRequest[];
  close: (ok: boolean) => void;
}

// Свои окна вместо системных confirm()/alert(): в стиле приложения, по очереди, результат — Promise
export const useDialogStore = create<DialogState>((set, get) => ({
  queue: [],
  close: (ok) => {
    const [current, ...rest] = get().queue;
    if (!current) return;
    set({ queue: rest });
    current.resolve(ok);
  },
}));

let nextId = 1;

const open = (request: Omit<DialogRequest, 'id' | 'resolve'>): Promise<boolean> =>
  new Promise((resolve) => {
    useDialogStore.setState((s) => ({ queue: [...s.queue, { ...request, id: nextId++, resolve }] }));
  });

export const confirmDialog = (
  message: string,
  options: { confirmText?: string; danger?: boolean } = {}
): Promise<boolean> =>
  open({
    kind: 'confirm',
    message,
    confirmText: options.confirmText ?? 'Удалить',
    danger: options.danger ?? true,
  });

export const alertDialog = (message: string): Promise<boolean> =>
  open({ kind: 'alert', message, confirmText: 'Понятно', danger: false });
