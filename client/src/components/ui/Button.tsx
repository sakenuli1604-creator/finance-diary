import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'income';
  isLoading?: boolean;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  isLoading = false,
  fullWidth = false,
  disabled,
  className = '',
  ...props
}) => {
  const baseStyles = 'px-4 py-2 rounded-lg font-medium transition-colors';

  const variants = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700',
    secondary: 'bg-muted-strong text-primary hover:opacity-80',
    danger: 'bg-red-700 text-white hover:bg-red-800',
    income: 'bg-emerald-700 text-white hover:bg-emerald-800',
  };

  // Недоступная кнопка: основная становится нейтрально-серой (читается чётко и в светлой, и в тёмной теме),
  // остальные — просто бледнеют. Во время загрузки цвет не меняем.
  const isDisabled = !!disabled && !isLoading;
  const stateClass = isDisabled
    ? variant === 'primary'
      ? 'bg-muted-strong text-secondary cursor-not-allowed'
      : `${variants[variant]} opacity-50 cursor-not-allowed`
    : isLoading
    ? `${variants[variant]} opacity-90 cursor-wait`
    : variants[variant];

  const widthClass = fullWidth ? 'w-full' : '';

  return (
    <button
      className={`${baseStyles} ${stateClass} ${widthClass} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <span className="flex items-center justify-center">
          <svg className="animate-spin h-5 w-5 mr-2" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          Загрузка...
        </span>
      ) : (
        children
      )}
    </button>
  );
};
