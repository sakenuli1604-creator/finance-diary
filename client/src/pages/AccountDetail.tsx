import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Edit2, Trash2 } from 'lucide-react';
import { useAccountsStore } from '../store/accountsStore';
import { accountsAPI } from '../api/accounts';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { AccountForm } from '../components/accounts/AccountForm';
import { cleanTitle, formatOperationDate } from '../utils/format';
import { alertDialog, confirmDialog } from '../store/dialogStore';

export const AccountDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { selectedAccount, fetchAccount, updateAccount, deleteAccount } =
    useAccountsStore();

  const [history, setHistory] = useState<any[]>([]);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    if (id) {
      fetchAccount(id);
      loadHistory(id);
    }
  }, [id, fetchAccount]);

  const loadHistory = async (accountId: string) => {
    try {
      const data = await accountsAPI.getHistory(accountId);
      setHistory(data);
    } catch (error) {
      console.error('Failed to load history:', error);
    }
  };

  const handleUpdate = async (data: any) => {
    try {
      setIsUpdating(true);
      await updateAccount(id!, data);
      setIsEditModalOpen(false);
    } catch (error: any) {
      console.error('Failed to update account:', error);
      alertDialog(
        error.response?.data?.message === 'Cannot change currency of an account with operations'
          ? 'Нельзя сменить валюту счёта, на котором уже есть операции или переводы. Создайте новый счёт в нужной валюте.'
          : 'Не удалось сохранить изменения счёта. Попробуйте ещё раз.'
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!await confirmDialog('Вы уверены, что хотите удалить этот счёт?')) return;

    try {
      setIsDeleting(true);
      const archived = await deleteAccount(id!);
      if (archived) {
        alertDialog('У этого счёта есть операции, поэтому он не удалён, а архивирован — история сохранена, но счёт больше не активен.');
      }
      navigate('/accounts');
    } catch (error) {
      console.error('Failed to delete account:', error);
      setIsDeleting(false);
    }
  };

  const formatBalance = (balance: number) => {
    return new Intl.NumberFormat('ru-RU').format(balance);
  };

  if (!selectedAccount) {
    return <div className="text-center py-8">Загрузка...</div>;
  }

  return (
    <div className="min-h-screen bg-app pb-[calc(env(safe-area-inset-bottom)+7.5rem)]">
      {/* Header */}
      <div className="bg-surface border-b">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/accounts')}
              className="text-secondary hover:text-primary"
            >
              <ArrowLeft size={24} />
            </button>
            <h1 className="text-2xl font-bold text-primary">
              {selectedAccount.name}
            </h1>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* Account Info */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center text-3xl"
              style={{ backgroundColor: selectedAccount.color || '#E5E7EB' }}
            >
              {selectedAccount.icon || '💳'}
            </div>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={() => setIsEditModalOpen(true)}
              >
                <Edit2 size={18} />
              </Button>
              <Button
                variant="secondary"
                onClick={handleDelete}
                isLoading={isDeleting}
                className="!text-expense border border-expense/40"
                aria-label="Удалить счёт"
              >
                <Trash2 size={18} />
              </Button>
            </div>
          </div>

          <p className="text-sm text-secondary mb-1">Баланс</p>
          <p className="text-3xl font-bold text-primary">
            {formatBalance(Number(selectedAccount.balance))}{' '}
            {selectedAccount.currency}
          </p>
        </Card>

        {/* History */}
        <div>
          <h2 className="text-lg font-semibold mb-3">История операций</h2>
          {history.length === 0 ? (
            <Card className="p-6 text-center text-secondary">
              Пока нет операций
            </Card>
          ) : (
            <div className="space-y-2">
              {history.map((item) => {
                const isTransfer = item.kind === 'transfer';
                const amount = Number(item.amount);
                const title = isTransfer
                  ? item.description
                  : cleanTitle(item.title) || item.category?.name || item.description;
                const subtitle = [
                  !isTransfer && item.title && item.category?.name ? item.category.name : '',
                  formatOperationDate(item.date),
                  item.shop || '',
                ]
                  .filter(Boolean)
                  .join(' • ');
                return (
                  <Card
                    key={item.id}
                    className="p-3.5"
                    onClick={isTransfer ? undefined : () => navigate(`/transactions/${item.id}`)}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center text-xl shrink-0"
                          style={{ backgroundColor: isTransfer ? undefined : item.category?.color || '#E5E7EB' }}
                        >
                          {isTransfer ? '🔁' : item.category?.icon || '📌'}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-medium text-primary truncate">{title}</h3>
                          <p className="text-sm text-secondary truncate">{subtitle}</p>
                        </div>
                      </div>
                      <p
                        className={`text-lg font-bold shrink-0 ${amount >= 0 ? 'text-income' : 'text-expense'}`}
                      >
                        {amount >= 0 ? '+' : '-'}
                        {formatBalance(Math.abs(amount))} {item.currency || selectedAccount.currency}
                      </p>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Edit Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Редактировать счёт"
      >
        <AccountForm
          initialData={{
            name: selectedAccount.name,
            balance: Number(selectedAccount.balance),
            currency: selectedAccount.currency,
            icon: selectedAccount.icon || undefined,
            color: selectedAccount.color || undefined,
            type: selectedAccount.type || 'other',
            bankName: selectedAccount.bankName || '',
            cardLast4: selectedAccount.cardLast4 || '',
            progressGoalId: selectedAccount.progressGoalId || '',
          }}
          onSubmit={handleUpdate}
          isLoading={isUpdating}
        />
      </Modal>
    </div>
  );
};
