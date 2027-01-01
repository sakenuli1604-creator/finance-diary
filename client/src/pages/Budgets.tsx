import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus, TrendingUp } from 'lucide-react';
import { useBudgetsStore } from '../store/budgetsStore';
import { useCategoriesStore } from '../store/categoriesStore';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { formatMoney } from '../utils/format';
import { alertDialog, confirmDialog } from '../store/dialogStore';
import { budgetsAPI } from '../api/budgets';
import { Budget } from '../types';

const PERIOD_LABELS: Record<string, string> = {
  daily: 'День',
  weekly: 'Неделя',
  monthly: 'Месяц',
  yearly: 'Год',
};

export const Budgets: React.FC = () => {
  const navigate = useNavigate();
  const { budgets, isLoading, fetchBudgets, createBudget, deleteBudget } = useBudgetsStore();
  const { categories, fetchCategories } = useCategoriesStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    amount: 0,
    period: 'monthly' as 'daily' | 'weekly' | 'monthly' | 'yearly',
    categoryId: '',
    rollover: false,
  });

  useEffect(() => {
    fetchBudgets();
    fetchCategories('expense');
  }, [fetchBudgets, fetchCategories]);

  const formatAmount = formatMoney;

  const openCreate = () => {
    setEditingId(null);
    setFormError('');
    setFormData({ name: '', amount: 0, period: 'monthly', categoryId: '', rollover: false });
    setIsModalOpen(true);
  };

  const openEdit = (b: Budget) => {
    setEditingId(b.id);
    setFormError('');
    setFormData({
      name: b.name,
      amount: Number(b.amount),
      period: b.period,
      categoryId: b.categoryId || '',
      rollover: !!b.rollover,
    });
    setIsModalOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(formData.amount);
    if (!formData.name.trim()) {
      setFormError('Укажите название бюджета');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('Сумма должна быть больше 0');
      return;
    }
    setFormError('');
    try {
      setIsCreating(true);
      if (editingId) {
        await budgetsAPI.update(editingId, {
          name: formData.name.trim(),
          amount,
          period: formData.period,
          categoryId: formData.categoryId || null,
          rollover: formData.rollover,
        });
        await fetchBudgets();
      } else {
        await createBudget({
          name: formData.name.trim(),
          amount,
          period: formData.period,
          categoryId: formData.categoryId || undefined,
          rollover: formData.rollover,
        });
      }
      setIsModalOpen(false);
      setEditingId(null);
      setFormData({ name: '', amount: 0, period: 'monthly', categoryId: '', rollover: false });
    } catch (error: any) {
      console.error('Failed to save budget:', error);
      setFormError(error?.response?.data?.message || 'Не удалось сохранить бюджет');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!await confirmDialog('Удалить бюджет?')) return;
    await deleteBudget(id);
  };

  const toggleRollover = async (id: string, rollover: boolean) => {
    try {
      await budgetsAPI.update(id, { rollover });
      await fetchBudgets();
    } catch (error) {
      console.error('Failed to update budget:', error);
      alertDialog('Не удалось изменить бюджет');
    }
  };

  const progressColor = (percentage = 0, isOver = false) => {
    if (isOver) return 'bg-expense';
    if (percentage >= 90) return 'bg-orange-500';
    if (percentage >= 80) return 'bg-yellow-500';
    return 'bg-income';
  };

  return (
    <div className="min-h-screen bg-app pb-[calc(env(safe-area-inset-bottom)+7.5rem)]">
      <div className="bg-surface border-b border-line">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/')} className="text-secondary hover:text-primary">
              <ArrowLeft size={24} />
            </button>
            <h1 className="text-2xl font-bold text-primary flex-1">Бюджеты</h1>
            {budgets.length > 0 && (
              <button
                onClick={openCreate}
                className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700"
                title="Создать бюджет"
              >
                <Plus size={20} />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* «Загрузка» только пока показывать нечего: при сохранении список остаётся на месте и не мигает */}
        {isLoading && budgets.length === 0 ? (
          <div className="text-center py-8 text-secondary">Загрузка...</div>
        ) : budgets.length === 0 ? (
          <Card className="p-8 text-center">
            <TrendingUp className="mx-auto mb-4 text-secondary" size={44} />
            <p className="text-primary font-medium mb-1">У вас пока нет бюджетов</p>
            <p className="text-secondary text-sm mb-4 max-w-xs mx-auto">
              Задайте лимит на категорию или на всё сразу — покажем, сколько осталось, и предупредим,
              если вы близки к перерасходу.
            </p>
            <Button onClick={openCreate}>Создать первый бюджет</Button>
          </Card>
        ) : (
          <div className="space-y-3">
            {budgets.map((b) => (
              <Card key={b.id} className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-primary">{b.name}</h3>
                    <p className="text-sm text-secondary">
                      {b.category?.name || 'Общий'} · {PERIOD_LABELS[b.period]}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-secondary">
                      {formatAmount(b.spent || 0)} / {formatAmount(b.limit ?? b.amount)} {b.currency}
                    </p>
                    <p
                      className={`text-xs font-semibold ${
                        b.isOverBudget
                          ? 'text-expense'
                          : (b.percentage || 0) >= 80
                          ? 'text-orange-500'
                          : 'text-income'
                      }`}
                    >
                      {Math.round(b.percentage || 0)}%
                    </p>
                  </div>
                </div>

                <div className="w-full bg-muted rounded-full h-2 mb-2">
                  <div
                    className={`h-2 rounded-full transition-all ${progressColor(
                      b.percentage,
                      b.isOverBudget
                    )}`}
                    style={{ width: `${Math.min(b.percentage || 0, 100)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span className="text-secondary">
                    Осталось: {formatAmount(b.remaining || 0)} {b.currency}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => openEdit(b)}
                      className="flex items-center gap-1 text-blue-600 hover:text-blue-700"
                    >
                      <Pencil size={13} />
                      Изменить
                    </button>
                    <button onClick={() => handleDelete(b.id)} className="text-expense hover:opacity-80">
                      Удалить
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 mt-3 text-xs text-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!b.rollover}
                    onChange={(e) => toggleRollover(b.id, e.target.checked)}
                  />
                  Переносить остаток
                  {!!b.carried && (
                    <span className="text-income">
                      (+{formatAmount(b.carried)} {b.currency} с прошлого периода)
                    </span>
                  )}
                </label>

                {b.isOverBudget && (
                  <div className="mt-3 p-2 bg-expense/10 rounded-lg">
                    <p className="text-xs text-expense font-medium">
                      ⚠️ Бюджет превышен на {formatAmount((b.spent || 0) - (b.limit ?? b.amount))} {b.currency}
                    </p>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingId ? 'Редактировать бюджет' : 'Новый бюджет'}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Название"
            placeholder="Например: Продукты"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />

          <Input
            label="Сумма"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0"
            value={formData.amount || ''}
            onChange={(e) => {
              setFormError('');
              setFormData({ ...formData, amount: parseFloat(e.target.value) || 0 });
            }}
            required
          />

          <div>
            <label className="block text-sm font-medium text-secondary mb-2">Период</label>
            <select
              value={formData.period}
              onChange={(e) => setFormData({ ...formData, period: e.target.value as any })}
              className="w-full px-4 py-2 border border-line rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-surface text-primary"
            >
              <option value="daily">День</option>
              <option value="weekly">Неделя</option>
              <option value="monthly">Месяц</option>
              <option value="yearly">Год</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-secondary mb-2">
              Категория (опционально)
            </label>
            <select
              value={formData.categoryId}
              onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
              className="w-full px-4 py-2 border border-line rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-surface text-primary"
            >
              <option value="">Общий бюджет (все расходы)</option>
              {categories
                .filter((c) => c.type === 'expense')
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
            </select>
          </div>

          <label className="flex items-start gap-3 p-3 rounded-lg bg-muted cursor-pointer">
            <input
              type="checkbox"
              className="mt-1"
              checked={formData.rollover}
              onChange={(e) => setFormData({ ...formData, rollover: e.target.checked })}
            />
            <span>
              <span className="block text-sm font-medium text-primary">Переносить остаток</span>
              <span className="block text-xs text-secondary mt-0.5">
                Что не потратили в прошлом периоде, добавится к лимиту следующего
              </span>
            </span>
          </label>

          {formError && <p className="text-expense text-sm">{formError}</p>}

          <Button type="submit" fullWidth isLoading={isCreating}>
            {editingId ? 'Сохранить' : 'Создать'}
          </Button>
        </form>
      </Modal>
    </div>
  );
};
