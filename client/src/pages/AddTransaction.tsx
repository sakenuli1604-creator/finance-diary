import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useTransactionsStore } from '../store/transactionsStore';
import { TransactionForm } from '../components/transactions/TransactionForm';
import { SplitTransactionForm } from '../components/transactions/SplitTransactionForm';
import { Segmented } from '../components/ui/Segmented';
import { CreateTransactionData, CreateSplitTransactionData } from '../api/transactions';
import { templatesAPI, TransactionTemplate } from '../api/templates';
import { loadCache, saveCache } from '../utils/offlineCache';
import { alertDialog, confirmDialog } from '../store/dialogStore';
import { notifyBudgetThresholds } from '../utils/budgetNotify';

export const AddTransaction: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { createTransaction, createSplitTransaction } = useTransactionsStore();
  const repeatTemplate = (location.state as { repeat?: Partial<CreateTransactionData> } | null)
    ?.repeat;
  const typeFromQuery = searchParams.get('type');
  const initialType: 'income' | 'expense' =
    repeatTemplate?.type || (typeFromQuery === 'income' ? 'income' : 'expense');
  const [type, setType] = useState<'income' | 'expense'>(initialType);
  const [isSplitMode, setIsSplitMode] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // ---------- быстрые шаблоны ----------
  const [templates, setTemplates] = useState<TransactionTemplate[]>(
    () => loadCache<TransactionTemplate[]>('templates') || []
  );
  // какой шаблон подставлен; key пересоздаёт форму, чтобы она взяла новые значения
  const [applied, setApplied] = useState<{ key: number; data: Partial<CreateTransactionData> } | null>(null);

  useEffect(() => {
    templatesAPI
      .getAll()
      .then((list) => {
        setTemplates(list);
        saveCache('templates', list);
      })
      .catch((err) => console.error('Failed to load templates:', err));
  }, []);

  const applyTemplate = (t: TransactionTemplate) => {
    setIsSplitMode(false);
    setApplied({
      key: Date.now(),
      data: {
        amount: Number(t.amount) || 0,
        accountId: t.accountId || '',
        categoryId: t.categoryId || '',
        title: t.title || '',
        shop: t.shop || '',
      },
    });
  };

  const saveTemplate = async (name: string, data: CreateTransactionData) => {
    try {
      const created = await templatesAPI.create({
        name,
        type,
        amount: data.amount || null,
        accountId: data.accountId,
        categoryId: data.categoryId,
        title: data.title,
        shop: data.shop,
      });
      const list = [...templates, created];
      setTemplates(list);
      saveCache('templates', list);
    } catch (err: any) {
      alertDialog(err.response?.data?.message || 'Не удалось сохранить шаблон');
    }
  };

  const removeTemplate = async (t: TransactionTemplate) => {
    if (!(await confirmDialog(`Удалить шаблон «${t.name}»?`))) return;
    try {
      await templatesAPI.delete(t.id);
      const list = templates.filter((x) => x.id !== t.id);
      setTemplates(list);
      saveCache('templates', list);
    } catch (err) {
      console.error('Failed to delete template:', err);
      alertDialog('Не удалось удалить шаблон');
    }
  };

  const typeTemplates = templates.filter((t) => t.type === type);

  const handleSubmit = async (data: any) => {
    try {
      setIsCreating(true);
      const saved = await createTransaction(data);
      navigate('/transactions');
      if (!saved) {
        alertDialog('Нет связи. Операция сохранена на этом устройстве и отправится, когда появится интернет.');
      } else if (data.type === 'expense') {
        notifyBudgetThresholds();
      }
    } catch (error) {
      console.error('Failed to create transaction:', error);
    } finally {
      setIsCreating(false);
    }
  };

  const handleSplitSubmit = async (data: CreateSplitTransactionData) => {
    setIsCreating(true);
    try {
      const saved = await createSplitTransaction(data);
      navigate('/transactions');
      if (!saved) {
        alertDialog('Нет связи. Операция сохранена на этом устройстве и отправится, когда появится интернет.');
      } else if (type === 'expense') {
        notifyBudgetThresholds();
      }
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-app pb-[calc(env(safe-area-inset-bottom)+7.5rem)]">
      {/* Header */}
      <div className="bg-surface border-b">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(-1)}
              className="text-secondary hover:text-primary"
            >
              <ArrowLeft size={24} />
            </button>
            <h1 className="text-2xl font-bold text-primary">
              Новая операция
            </h1>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        {repeatTemplate && (
          <p className="text-sm text-blue-600 bg-blue-50 rounded-lg px-4 py-2">
            Повтор операции — проверьте сумму и счёт перед сохранением
          </p>
        )}

        {/* Type Selector: красный — расход, зелёный — доход, чтобы случайно не занести не в тот режим */}
        <Segmented
          value={type}
          onChange={(next) => {
            setType(next);
            setApplied(null);
          }}
          options={[
            { value: 'expense', label: 'Расход', activeClass: 'bg-red-700 text-white' },
            { value: 'income', label: 'Доход', activeClass: 'bg-emerald-700 text-white' },
          ]}
        />

        {typeTemplates.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {typeTemplates.map((t) => (
              <span key={t.id} className="inline-flex items-center shrink-0 rounded-full border border-line bg-surface text-sm">
                <button type="button" className="pl-3 pr-1 py-1.5 text-primary" onClick={() => applyTemplate(t)}>
                  {t.name}
                </button>
                <button
                  type="button"
                  className="pl-1 pr-2.5 py-1.5 text-secondary hover:text-expense"
                  onClick={() => removeTemplate(t)}
                  aria-label={`Удалить шаблон ${t.name}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Split mode toggle — недоступен при повторе операции */}
        {!repeatTemplate && (
          <button
            type="button"
            onClick={() => setIsSplitMode((v) => !v)}
            className="text-sm text-blue-600 hover:text-blue-700"
          >
            {isSplitMode ? '← Обычная операция' : 'Разбить на несколько категорий →'}
          </button>
        )}

        {/* Form */}
        <div className="bg-surface rounded-xl shadow-sm border border-line p-6">
          {isSplitMode ? (
            <SplitTransactionForm type={type} onSubmit={handleSplitSubmit} isLoading={isCreating} />
          ) : (
            <TransactionForm
              key={applied?.key ?? 'blank'}
              onSaveTemplate={saveTemplate}
              type={type}
              onSubmit={handleSubmit}
              isLoading={isCreating}
              initialData={applied?.data ?? repeatTemplate}
            />
          )}
        </div>
      </div>
    </div>
  );
};
