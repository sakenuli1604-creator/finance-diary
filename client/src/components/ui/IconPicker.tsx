import React from 'react';

interface IconPickerProps {
  value?: string;
  onChange: (icon: string) => void;
  groups: { title: string; icons: string[] }[];
  // Цвет кружка-превью (у категорий — цвет категории)
  previewColor?: string;
  fallbackIcon?: string;
}

// Выбор иконки: превью + поле для своего эмодзи + палитра по группам.
// Выбранная иконка — спокойная синяя рамка на полупрозрачном фоне (одинаково в светлой и тёмной теме).
export const IconPicker: React.FC<IconPickerProps> = ({
  value,
  onChange,
  groups,
  previewColor,
  fallbackIcon = '📌',
}) => (
  <div>
    <div className="flex items-center gap-2 mb-2">
      <div
        className={`w-10 h-10 rounded-full flex items-center justify-center text-xl shrink-0 ${
          previewColor ? '' : 'bg-muted'
        }`}
        style={previewColor ? { backgroundColor: previewColor } : undefined}
      >
        {value || fallbackIcon}
      </div>
      <input
        type="text"
        value={value || ''}
        onChange={(e) => onChange(Array.from(e.target.value).slice(0, 8).join(''))}
        placeholder="или вставьте свой эмодзи"
        className="flex-1 min-w-0 px-3 py-2 text-sm border border-line rounded-lg bg-surface text-primary outline-none"
      />
    </div>
    <div className="max-h-56 overflow-y-auto space-y-3 pr-1">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="text-xs text-secondary mb-1">{group.title}</p>
          <div className="grid grid-cols-6 gap-1.5">
            {group.icons.map((icon) => (
              <button
                key={icon}
                type="button"
                className={`p-1.5 text-2xl rounded-lg border-2 transition-all ${
                  value === icon ? 'border-blue-500 bg-blue-500/10' : 'border-line hover:border-blue-500/40'
                }`}
                onClick={() => onChange(icon)}
              >
                {icon}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  </div>
);
