import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  PieChart,
  LogOut,
  Menu,
  Eye,
  EyeOff,
  Tags,
  ArrowLeftRight,
  Settings as SettingsIcon,
  ChevronRight,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { accountsAPI } from '../api/accounts';
import { transactionsAPI } from '../api/transactions';
import { FeedWidget } from '../components/feed/FeedWidget';
import { usePrivacyStore } from '../store/privacyStore';
import { Amount } from '../components/ui/Amount';
import { goalsAPI } from '../api/goals';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { formatMoney, cleanTitle, formatOperationDate } from '../utils/format';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return 'Доброй ночи';
  if (hour < 12) return 'Доброе утро';
  if (hour < 18) return 'Добрый день';
  return 'Добрый вечер';
}

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const primaryCurrency = user?.primaryCurrency || '₸';
  const { hidden: amountsHidden, toggle: toggleAmountsHidden } = usePrivacyStore();
  const greeting = getGreeting();

  const [totalBalance, setTotalBalance] = useState(0);
  const [todayStats, setTodayStats] = useState({ income: 0, expense: 0 });
  const [recentTransactions, setRecentTransactions] = useState<any[]>([]);
  const [goals, setGoals] = useState<any[]>([]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const [balance, today, recent, goalsData] = await Promise.all([
        accountsAPI.getTotalBalance(),
        transactionsAPI.getTodayStats(),
        transactionsAPI.getRecent(5),
        goalsAPI.getAll(),
      ]);

      setTotalBalance(balance);
      setTodayStats(today);
      setRecentTransactions(recent);
      setGoals(goalsData.filter((g) => !g.isCompleted).slice(0, 3));
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatAmount = formatMoney;

  const formatDate = (date: string) => formatOperationDate(date);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-app flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-secondary">Загрузка...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-app pb-[calc(env(safe-area-inset-bottom)+7.5rem)]">
      {/* Header */}
      <div className="bg-surface border-b border-line">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="text-secondary text-sm">{greeting},</p>
              <h1 className="text-2xl font-bold text-primary">{user?.name} 👋</h1>
            </div>
            <button
              onClick={() => setIsMenuOpen(true)}
              className="text-secondary hover:text-primary hover:bg-muted p-2 rounded-lg transition-colors"
            >
              <Menu size={24} />
            </button>
          </div>

          {/* Total Balance Card */}
          <Card className="bg-app border-line p-5 border-t-2 border-t-blue-600">
            <div className="flex items-center justify-between mb-2">
              <p className="text-secondary text-sm">Общий баланс</p>
              <button
                onClick={toggleAmountsHidden}
                className="text-secondary hover:text-primary"
                title={amountsHidden ? 'Показать суммы' : 'Скрыть суммы'}
              >
                {amountsHidden ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <p className="text-3xl font-bold text-primary tabular-nums mb-4">
              <Amount>
                {formatAmount(totalBalance)} {primaryCurrency}
              </Amount>
            </p>

            {/* Today Stats */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-surface rounded-lg p-3 border border-line">
                <p className="text-secondary text-xs mb-1">Доходы сегодня</p>
                <p
                  className={`text-lg font-semibold tabular-nums ${
                    todayStats.income > 0 ? 'text-income' : 'text-secondary'
                  }`}
                >
                  <Amount>
                    {todayStats.income > 0 ? '+' : ''}
                    {formatAmount(todayStats.income)} {primaryCurrency}
                  </Amount>
                </p>
              </div>
              <div className="bg-surface rounded-lg p-3 border border-line">
                <p className="text-secondary text-xs mb-1">Расходы сегодня</p>
                <p
                  className={`text-lg font-semibold tabular-nums ${
                    todayStats.expense > 0 ? 'text-expense' : 'text-secondary'
                  }`}
                >
                  <Amount>
                    {todayStats.expense > 0 ? '-' : ''}
                    {formatAmount(todayStats.expense)} {primaryCurrency}
                  </Amount>
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => navigate('/transactions/add?type=expense')}
            className="flex items-center justify-center gap-2 py-3 rounded-xl bg-expense/10 text-expense font-medium active:scale-95 transition-transform"
          >
            <TrendingDown size={20} />
            Расход
          </button>
          <button
            onClick={() => navigate('/transactions/add?type=income')}
            className="flex items-center justify-center gap-2 py-3 rounded-xl bg-income/10 text-income font-medium active:scale-95 transition-transform"
          >
            <TrendingUp size={20} />
            Доход
          </button>
        </div>

        {/* Feed */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold">События</h2>
            <Link to="/feed" className="text-blue-600 text-sm font-medium">
              Все →
            </Link>
          </div>
          <FeedWidget />
        </div>

        {/* Active Goals */}
        {goals.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold">Активные цели</h2>
              <Link to="/goals" className="text-blue-600 text-sm font-medium">
                Все →
              </Link>
            </div>
            <div className="space-y-2">
              {goals.map((goal) => {
                const progress =
                  (Number(goal.currentAmount) / Number(goal.targetAmount)) * 100;
                return (
                  <Card
                    key={goal.id}
                    onClick={() => navigate(`/goals/${goal.id}`)}
                    className="p-4"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{goal.icon || '🎯'}</span>
                        <span className="font-medium text-primary">
                          {goal.name}
                        </span>
                      </div>
                      <span className="text-sm font-semibold text-blue-600">
                        {Math.round(progress)}%
                      </span>
                    </div>
                    <div className="w-full bg-muted-strong rounded-full h-2">
                      <div
                        className="bg-blue-500 h-2 rounded-full transition-all"
                        style={{ width: `${Math.min(progress, 100)}%` }}
                      />
                    </div>
                    <p className="text-xs text-secondary mt-1.5 tabular-nums">
                      <Amount>
                        {formatAmount(Number(goal.currentAmount))} / {formatAmount(Number(goal.targetAmount))}{' '}
                        {goal.currency}
                      </Amount>
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* Recent Transactions */}
        {recentTransactions.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold">Последние операции</h2>
              <Link
                to="/transactions"
                className="text-blue-600 text-sm font-medium"
              >
                Все →
              </Link>
            </div>
            <div className="space-y-2">
              {recentTransactions.map((transaction) => (
                <Card
                  key={transaction.id}
                  onClick={() => navigate(`/transactions/${transaction.id}`)}
                  className="p-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-lg"
                        style={{
                          backgroundColor:
                            transaction.category?.color || '#E5E7EB',
                        }}
                      >
                        {transaction.category?.icon || '📌'}
                      </div>
                      <div>
                        <p className="font-medium text-primary">
                          {cleanTitle(transaction.title) || transaction.category?.name}
                        </p>
                        <p className="text-xs text-secondary">
                          {formatDate(transaction.transactionDate)}
                        </p>
                      </div>
                    </div>
                    <p
                      className={`font-bold ${
                        transaction.type === 'income'
                          ? 'text-income'
                          : 'text-expense'
                      }`}
                    >
                      <Amount>
                        {transaction.type === 'income' ? '+' : '-'}
                        {formatAmount(Number(transaction.amount))} {transaction.currency}
                      </Amount>
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Menu Modal */}
      <Modal isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)}>
        {/* Один общий блок с тонкими разделителями вместо отдельных коробок */}
        <div className="bg-surface rounded-xl border border-line divide-y divide-line overflow-hidden">
          {[
            { to: '/categories', label: 'Категории', icon: <Tags size={20} /> },
            { to: '/budgets', label: 'Бюджеты', icon: <PieChart size={20} /> },
            { to: '/converter', label: 'Конвертер валют', icon: <ArrowLeftRight size={20} /> },
            { to: '/settings', label: 'Настройки', icon: <SettingsIcon size={20} /> },
          ].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setIsMenuOpen(false)}
              className="flex items-center gap-3 px-4 py-3.5 text-primary hover:bg-muted transition-colors"
            >
              <span className="text-secondary">{item.icon}</span>
              <span className="flex-1 font-medium">{item.label}</span>
              <ChevronRight size={18} className="text-secondary" />
            </Link>
          ))}
        </div>

        {/* «Выйти» отделён отступом, чтобы не промахнуться по соседнему пункту */}
        <button
          onClick={() => {
            logout();
            setIsMenuOpen(false);
          }}
          className="mt-6 w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border border-line bg-surface text-expense font-medium hover:bg-expense/10 transition-colors"
        >
          <LogOut size={20} />
          Выйти из аккаунта
        </button>
      </Modal>
    </div>
  );
};
