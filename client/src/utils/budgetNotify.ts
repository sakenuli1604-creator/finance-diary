import api from '../api/axios';
import { alertDialog } from '../store/dialogStore';
import { pickNewAlerts, BudgetAlert } from './budgetAlerts';

const KEY = 'fd-budget-notified';

// Вызывается после добавления расхода. Сбой здесь не должен мешать самой операции
export const notifyBudgetThresholds = async (): Promise<void> => {
  try {
    const { data } = await api.get<BudgetAlert[]>('/budgets/alerts');
    const shown: string[] = JSON.parse(localStorage.getItem(KEY) || '[]');
    const fresh = pickNewAlerts(data, shown);
    if (fresh.length === 0) return;
    localStorage.setItem(KEY, JSON.stringify([...shown, ...fresh.map((f) => f.key)].slice(-200)));
    await alertDialog(fresh.map((f) => f.text).join('\n'));
  } catch (error) {
    console.error('Budget notification failed:', error);
  }
};
