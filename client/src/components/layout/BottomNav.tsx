import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Wallet, TrendingDown, Target, PieChart } from 'lucide-react';

const navItems = [
  { path: '/', icon: Home, label: 'Главная' },
  { path: '/accounts', icon: Wallet, label: 'Счета' },
  { path: '/transactions', icon: TrendingDown, label: 'Операции' },
  { path: '/goals', icon: Target, label: 'Цели' },
  { path: '/analytics', icon: PieChart, label: 'Аналитика' },
];

// Плавающая панель-«остров»: отрывается от краёв экрана, на телефоне и на компьютере
export const BottomNav: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <nav
      className="fixed left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md bottom-[calc(env(safe-area-inset-bottom)+0.75rem)]"
      aria-label="Основная навигация"
    >
      <div className="flex items-center gap-1 p-1.5 rounded-full bg-surface/80 backdrop-blur-xl border border-line shadow-xl shadow-black/20">
        {navItems.map((item) => {
          // вложенные страницы (/transactions/123, /accounts/…) тоже подсвечивают свой раздел
          const isActive =
            item.path === '/'
              ? location.pathname === '/'
              : location.pathname === item.path || location.pathname.startsWith(item.path + '/');
          const Icon = item.icon;

          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex-1 flex flex-col items-center justify-center py-2 rounded-full transition-all duration-200 ${
                isActive
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                  : 'text-secondary hover:text-primary hover:bg-muted'
              }`}
            >
              <Icon size={21} className="mb-0.5" />
              <span className="text-[10px] font-medium leading-tight">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
