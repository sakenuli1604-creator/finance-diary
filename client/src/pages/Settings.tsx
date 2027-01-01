import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, LogOut, Sun, Moon, Monitor, Download } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useThemeStore, ThemeMode } from '../store/themeStore';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { CURRENCIES } from '../utils/currency';
import { exportAPI, downloadBlob } from '../api/export';
import { alertDialog } from '../store/dialogStore';
import { NotificationsCard } from '../components/settings/NotificationsCard';
import { TitleCleanupCard } from '../components/settings/TitleCleanupCard';

export const Settings: React.FC = () => {
  const navigate = useNavigate();
  const { user, updateProfile, logout, isLoading } = useAuthStore();
  const { theme, setTheme } = useThemeStore();

  const [name, setName] = useState(user?.name || '');
  const [primaryCurrency, setPrimaryCurrency] = useState(user?.primaryCurrency || '₸');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  // Кнопка «Сохранить» активна, только если что-то изменилось
  const dirty = name !== (user?.name || '') || primaryCurrency !== (user?.primaryCurrency || '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaved(false);
    try {
      await updateProfile({ name, primaryCurrency });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Не удалось сохранить изменения');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const [exportingKey, setExportingKey] = useState<string | null>(null);

  const handleExport = async (
    key: 'transactions' | 'accounts' | 'goals',
    fetcher: () => Promise<Blob>,
    filename: string
  ) => {
    try {
      setExportingKey(key);
      const blob = await fetcher();
      downloadBlob(blob, filename);
    } catch (error) {
      console.error('Export failed:', error);
      alertDialog('Не удалось скачать файл');
    } finally {
      setExportingKey(null);
    }
  };

  const themeOptions: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { value: 'light', label: 'Светлая', icon: <Sun size={18} /> },
    { value: 'dark', label: 'Тёмная', icon: <Moon size={18} /> },
    { value: 'system', label: 'Системная', icon: <Monitor size={18} /> },
  ];

  return (
    <div className="min-h-screen bg-app pb-[calc(env(safe-area-inset-bottom)+7.5rem)]">
      <div className="bg-surface border-b">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(-1)}
              className="text-secondary hover:text-primary"
            >
              <ArrowLeft size={24} />
            </button>
            <h1 className="text-2xl font-bold text-primary">Настройки</h1>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        {/* Тема оформления */}
        <div className="bg-surface rounded-xl shadow-sm border border-line p-6">
          <label className="block text-sm font-medium text-secondary mb-3">
            Тема оформления
          </label>
          <div className="grid grid-cols-3 gap-2">
            {themeOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTheme(opt.value)}
                className={`flex flex-col items-center gap-1.5 py-3 rounded-lg border transition-colors ${
                  theme === opt.value
                    ? 'border-blue-500 bg-blue-500/10 text-blue-600'
                    : 'border-line text-secondary hover:text-primary'
                }`}
              >
                {opt.icon}
                <span className="text-xs font-medium">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-surface rounded-xl shadow-sm border border-line p-6 space-y-4"
        >
          <Input
            label="Имя"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ваше имя"
            required
          />

          <div>
            <label className="block text-sm font-medium text-secondary mb-2">
              Основная валюта
            </label>
            <select
              value={primaryCurrency}
              onChange={(e) => setPrimaryCurrency(e.target.value)}
              className="w-full px-4 py-2 border border-line rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none bg-surface text-primary"
            >
              {CURRENCIES.map((c) => (
                <option key={c.symbol} value={c.symbol}>
                  {c.symbol} — {c.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-secondary mt-1">
              Суммы по счетам в других валютах будут автоматически конвертироваться в основную
              валюту по текущему курсу — на главной, в операциях и в аналитике.
            </p>
          </div>

          {error && <p className="text-expense text-sm">{error}</p>}
          {saved && <p className="text-income text-sm">Сохранено ✓</p>}

          <div className="flex justify-end">
            <Button
              type="submit"
              isLoading={isLoading}
              disabled={!dirty || isLoading}
            >
              Сохранить
            </Button>
          </div>
        </form>

        <NotificationsCard />

        {/* Экспорт данных */}
        <div className="bg-surface rounded-xl shadow-sm border border-line p-6 space-y-3">
          <label className="block text-sm font-medium text-secondary mb-1">
            Экспорт данных (CSV)
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { key: 'transactions' as const, label: 'Операции', fetcher: exportAPI.exportTransactions, file: 'transactions' },
              { key: 'accounts' as const, label: 'Счета', fetcher: exportAPI.exportAccounts, file: 'accounts' },
              { key: 'goals' as const, label: 'Цели', fetcher: exportAPI.exportGoals, file: 'goals' },
            ].map((item) => (
              <Button
                key={item.key}
                variant="secondary"
                fullWidth
                isLoading={exportingKey === item.key}
                onClick={() =>
                  handleExport(
                    item.key,
                    item.fetcher,
                    `${item.file}_${new Date().toISOString().split('T')[0]}.csv`
                  )
                }
                className="flex items-center justify-center gap-1.5 !px-2 text-sm"
              >
                <Download size={15} />
                {item.label}
              </Button>
            ))}
          </div>
        </div>

        {/* под экспортом: перед чисткой удобно сохранить копию */}
        <TitleCleanupCard />

        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-line bg-surface text-expense font-medium hover:bg-expense/10 transition-colors"
        >
          <LogOut size={18} />
          Выйти из аккаунта
        </button>
      </div>
    </div>
  );
};
