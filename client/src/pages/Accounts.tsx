import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, ArrowLeft, ArrowLeftRight, ChevronDown } from 'lucide-react';
import { useAccountsStore } from '../store/accountsStore';
import { useAuthStore } from '../store/authStore';
import { useExchangeRatesStore } from '../store/exchangeRatesStore';
import { useTransfersStore } from '../store/transfersStore';
import { useGoalsStore } from '../store/goalsStore';
import { AccountCard } from '../components/accounts/AccountCard';
import { AccountForm } from '../components/accounts/AccountForm';
import { TransferForm } from '../components/transfers/TransferForm';
import { Modal } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Amount } from '../components/ui/Amount';
import { convertAmount } from '../utils/currency';
import { alertDialog } from '../store/dialogStore';

export const Accounts: React.FC = () => {
  const navigate = useNavigate();
  const {
    accounts,
    isLoading,
    fetchAccounts,
    createAccount,
  } = useAccountsStore();
  const { user } = useAuthStore();
  const { rates, fetchRates } = useExchangeRatesStore();
  const { createTransfer } = useTransfersStore();
  const { goals, fetchGoals } = useGoalsStore();
  const primaryCurrency = user?.primaryCurrency || '₸';

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  useEffect(() => {
    fetchRates();
  }, [fetchRates]);

  // цели нужны карточкам типа «Накопления» (прогресс выбранной цели)
  useEffect(() => {
    fetchGoals();
  }, [fetchGoals]);

  const handleCreateAccount = async (data: any) => {
    try {
      setIsCreating(true);
      await createAccount(data);
      setIsModalOpen(false);
    } catch (error) {
      console.error('Failed to create account:', error);
    } finally {
      setIsCreating(false);
    }
  };

  const handleTransfer = async (data: Parameters<typeof createTransfer>[0]) => {
    const saved = await createTransfer(data);
    setIsTransferModalOpen(false);
    if (!saved) {
      alertDialog('Нет связи. Перевод сохранён на этом устройстве и отправится, когда появится интернет.');
      return;
    }
    fetchAccounts(); // подтягиваем свежие балансы обоих счетов
  };

  const totalBalance = accounts.reduce(
    (sum, acc) =>
      sum +
      (acc.isActive ? convertAmount(Number(acc.balance), acc.currency, primaryCurrency, rates) : 0),
    0
  );

  const formatBalance = (balance: number) => {
    return new Intl.NumberFormat('ru-RU').format(balance);
  };

  return (
    <div className="min-h-screen bg-app pb-[calc(env(safe-area-inset-bottom)+7.5rem)]">
      {/* Header */}
      <div className="bg-surface border-b">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/')}
              className="text-secondary hover:text-primary"
            >
              <ArrowLeft size={24} />
            </button>
            <h1 className="text-2xl font-bold text-primary">Счета</h1>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Total Balance + действия рядом (раньше справа была пустота, а кнопки занимали отдельную строку) */}
        <Card className="p-5">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <p className="text-sm text-secondary mb-1">Общий баланс</p>
              <p className="text-3xl font-bold text-primary tabular-nums">
                <Amount>
                  {formatBalance(totalBalance)} {primaryCurrency}
                </Amount>
              </p>
            </div>
            <div className="flex gap-2">
              {accounts.filter((a) => a.isActive).length >= 2 && (
                <Button
                  onClick={() => setIsTransferModalOpen(true)}
                  variant="secondary"
                  className="flex items-center gap-1.5 text-sm"
                >
                  <ArrowLeftRight size={16} />
                  Перевод
                </Button>
              )}
              <Button onClick={() => setIsModalOpen(true)} className="flex items-center gap-1.5 text-sm">
                <Plus size={16} />
                Счёт
              </Button>
            </div>
          </div>
        </Card>

        {/* Accounts List */}
        {/* «Загрузка» только пока показывать нечего: при сохранении список остаётся на месте и не мигает */}
        {isLoading && accounts.length === 0 ? (
          <div className="text-center py-8 text-secondary">Загрузка...</div>
        ) : accounts.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-secondary mb-4">У вас пока нет счетов</p>
            <Button onClick={() => setIsModalOpen(true)}>
              Создать первый счёт
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {accounts
                .filter((a) => a.isActive)
                .map((account) => (
                  <AccountCard
                    key={account.id}
                    account={account}
                    goal={goals.find((g) => g.id === account.progressGoalId) || null}
                    onClick={() => navigate(`/accounts/${account.id}`)}
                  />
                ))}
            </div>

            {accounts.some((a) => !a.isActive) && (
              <div>
                <button
                  onClick={() => setShowArchived((v) => !v)}
                  className="flex items-center gap-1.5 text-sm text-secondary hover:text-primary"
                >
                  Архив ({accounts.filter((a) => !a.isActive).length})
                  <ChevronDown
                    size={16}
                    className={`transition-transform ${showArchived ? 'rotate-180' : ''}`}
                  />
                </button>
                {showArchived && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
                    {accounts
                      .filter((a) => !a.isActive)
                      .map((account) => (
                        <AccountCard
                          key={account.id}
                          account={account}
                          goal={goals.find((g) => g.id === account.progressGoalId) || null}
                          onClick={() => navigate(`/accounts/${account.id}`)}
                        />
                      ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Create Account Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Новый счёт"
      >
        <AccountForm onSubmit={handleCreateAccount} isLoading={isCreating} />
      </Modal>

      {/* Transfer Between Accounts Modal */}
      <Modal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        title="Перевод между счетами"
      >
        <TransferForm
          accounts={accounts}
          rates={rates}
          onSubmit={handleTransfer}
          onCancel={() => setIsTransferModalOpen(false)}
        />
      </Modal>
    </div>
  );
};
