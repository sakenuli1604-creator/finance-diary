import React, { useState, useEffect, useRef } from 'react';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { CategorySelector } from './CategorySelector';
import { TagSelector } from '../tags/TagSelector';
import { useAccountsStore } from '../../store/accountsStore';
import { CreateTransactionData, transactionsAPI } from '../../api/transactions';
import { formatMoney } from '../../utils/format';

const QUICK_AMOUNTS = [500, 1000, 2000, 5000, 10000];

interface TransactionFormProps {
  type: 'income' | 'expense';
  onSubmit: (data: CreateTransactionData) => Promise<void>;
  isLoading?: boolean;
  initialData?: Partial<CreateTransactionData>;
  // сохранить заполненную форму как быстрый шаблон
  onSaveTemplate?: (name: string, data: CreateTransactionData) => Promise<void>;
}

export const TransactionForm: React.FC<TransactionFormProps> = ({
  type,
  onSubmit,
  isLoading = false,
  initialData,
  onSaveTemplate,
}) => {
  const { accounts, fetchAccounts } = useAccountsStore();
  // null — поле имени шаблона скрыто
  const [templateName, setTemplateName] = useState<string | null>(null);
  const [shopSuggestions, setShopSuggestions] = useState<string[]>([]);

  const [formData, setFormData] = useState<CreateTransactionData>({
    accountId: initialData?.accountId || '',
    categoryId: initialData?.categoryId || '',
    type,
    amount: initialData?.amount || 0,
    title: initialData?.title || '',
    description: initialData?.description || '',
    shop: initialData?.shop || '',
    // местная дата: по UTC с 00:00 до 05:00 подставлялось бы вчерашнее число
    transactionDate: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0],
    tagIds: initialData?.tagIds || [],
  });

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  useEffect(() => {
    transactionsAPI
      .getShopSuggestions()
      .then(setShopSuggestions)
      .catch(() => setShopSuggestions([]));
  }, []);

  const isFirstTypeSync = useRef(true);
  useEffect(() => {
    if (isFirstTypeSync.current) {
      isFirstTypeSync.current = false;
      setFormData((prev) => ({ ...prev, type }));
      return;
    }
    setFormData((prev) => ({ ...prev, type, categoryId: '' }));
  }, [type]);

  useEffect(() => {
    if (accounts.length > 0 && !accounts.some((a) => a.id === formData.accountId)) {
      setFormData((prev) => ({ ...prev, accountId: accounts[0].id }));
    }
  }, [accounts]);

  const selectedCurrency =
    accounts.find((a) => a.id === formData.accountId)?.currency || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Account — выбираем счёт первым, чтобы сразу было понятно, в какой валюте вводится сумма */}
      <div>
        <label className="block text-sm font-medium text-secondary mb-2">
          Счёт
        </label>
        <select
          value={formData.accountId}
          onChange={(e) => setFormData({ ...formData, accountId: e.target.value })}
          className="w-full px-4 py-2 border border-line rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          required
        >
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.icon} {account.name} ({formatMoney(Number(account.balance))} {account.currency})
            </option>
          ))}
        </select>
      </div>

      {/* Amount - BIG */}
      <div>
        <label className="block text-sm font-medium text-secondary mb-2">
          Сумма
        </label>
        <div className="flex items-baseline justify-center gap-2 mx-auto max-w-xs px-2 border-b-2 border-line focus-within:border-blue-500">
          <input
            type="number"
            step="0.01"
            placeholder="0"
            value={formData.amount || ''}
            onChange={(e) =>
              setFormData({ ...formData, amount: parseFloat(e.target.value) || 0 })
            }
            className="flex-1 min-w-0 text-4xl font-bold text-right py-4 outline-none bg-transparent text-primary"
            required
            autoFocus
          />
          <span className="text-3xl font-bold text-secondary shrink-0">
            {selectedCurrency}
          </span>
        </div>

        {/* Быстрые суммы */}
        <div className="flex flex-wrap gap-2 justify-center mt-3">
          {QUICK_AMOUNTS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setFormData({ ...formData, amount: preset })}
              className="px-3 py-1.5 rounded-full text-sm font-medium bg-muted text-secondary hover:text-primary transition-colors"
            >
              {preset.toLocaleString('ru-RU')}
            </button>
          ))}
        </div>
      </div>

      {/* Category */}
      <CategorySelector
        type={type}
        selectedCategoryId={formData.categoryId}
        onSelect={(categoryId) => setFormData({ ...formData, categoryId })}
      />

      {/* Tags */}
      <TagSelector
        selectedTagIds={formData.tagIds || []}
        onChange={(tagIds) => setFormData({ ...formData, tagIds })}
      />

      {/* Optional fields */}
      <details className="border rounded-lg p-4">
        <summary className="cursor-pointer font-medium text-secondary">
          Дополнительно (опционально)
        </summary>
        <div className="mt-4 space-y-3">
          <Input
            label="Название"
            placeholder="Например: Продукты"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          />

          <Input
            label="Магазин"
            placeholder="Например: Magnum"
            value={formData.shop}
            onChange={(e) => setFormData({ ...formData, shop: e.target.value })}
            list="shop-suggestions"
          />
          <datalist id="shop-suggestions">
            {shopSuggestions.map((shop) => (
              <option key={shop} value={shop} />
            ))}
          </datalist>

          <div>
            <label className="block text-sm font-medium text-secondary mb-1">
              Описание
            </label>
            <textarea
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              className="w-full px-4 py-2 border border-line rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none resize-none bg-surface text-primary"
              rows={3}
              placeholder="Дополнительные детали..."
            />
          </div>

          <Input
            type="date"
            label="Дата"
            value={formData.transactionDate}
            onChange={(e) =>
              setFormData({ ...formData, transactionDate: e.target.value })
            }
          />
        </div>
      </details>

      <Button
        type="submit"
        fullWidth
        isLoading={isLoading}
        variant={type === 'income' ? 'income' : 'danger'}
      >
        {type === 'income' ? 'Добавить доход' : 'Добавить расход'}
      </Button>

      {onSaveTemplate &&
        (templateName === null ? (
          <button
            type="button"
            className="w-full text-center text-sm text-blue-600 py-1"
            onClick={() => setTemplateName(formData.title || formData.shop || '')}
          >
            ☆ Сохранить как шаблон
          </button>
        ) : (
          <div className="flex gap-2">
            <input
              type="text"
              autoFocus
              maxLength={40}
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="Название шаблона: Кофе, Такси…"
              className="flex-1 min-w-0 px-3 py-2 text-sm border border-line rounded-lg bg-surface text-primary outline-none"
              onKeyDown={(e) => {
                // Enter в этом поле не должен добавлять операцию
                if (e.key === 'Enter') e.preventDefault();
              }}
            />
            <Button
              type="button"
              disabled={!templateName.trim()}
              onClick={async () => {
                await onSaveTemplate(templateName.trim(), formData);
                setTemplateName(null);
              }}
            >
              Сохранить
            </Button>
          </div>
        ))}
    </form>
  );
};
