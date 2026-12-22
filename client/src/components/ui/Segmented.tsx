import React from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  // Цвет активного пункта (по умолчанию синий) — например, красный для «Расход», зелёный для «Доход»
  activeClass?: string;
}

interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  // true — на всю ширину (пункты равной ширины), false — по содержимому
  fullWidth?: boolean;
  className?: string;
}

// Единый переключатель для всего приложения: слитная серая плашка, активный пункт подсвечен
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  fullWidth = true,
  className = '',
}: SegmentedProps<T>) {
  return (
    <div
      role="tablist"
      className={`${fullWidth ? 'flex' : 'inline-flex'} p-1 gap-1 rounded-xl bg-muted ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`${fullWidth ? 'flex-1' : ''} px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              active
                ? `${opt.activeClass || 'bg-blue-600 text-white'} shadow-sm`
                : 'text-secondary hover:text-primary'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
