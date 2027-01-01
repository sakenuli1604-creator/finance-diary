import React from 'react';

// Нижняя панель формы в модалке: при прокрутке длинной формы кнопка сохранения остаётся на виду
export const StickyActions: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="sticky -bottom-6 -mx-6 -mb-6 px-6 pt-3 pb-6 bg-surface border-t border-line space-y-3">
    {children}
  </div>
);
