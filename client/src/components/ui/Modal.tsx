import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children }) => {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  // z-[60]: выше нижнего меню (z-50), иначе оно перекрывает низ окна.
  // Шапка закреплена, прокручивается только содержимое
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black bg-opacity-50"
        onClick={onClose}
      />

      <div className="relative bg-surface rounded-2xl shadow-xl max-w-md w-full mx-4 max-h-[90dvh] flex flex-col overflow-hidden">
        {title && (
          <div className="flex items-center justify-between p-6 border-b shrink-0 bg-surface">
            <h2 className="text-xl font-semibold">{title}</h2>
            <button
              onClick={onClose}
              className="text-secondary hover:text-primary transition-colors"
            >
              <X size={24} />
            </button>
          </div>
        )}

        <div className="p-6 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>
  );
};
