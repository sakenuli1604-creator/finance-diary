import React, { useEffect, useState } from 'react';
import { CreditCard, Wallet, PiggyBank, Layers } from 'lucide-react';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { AccountCard } from './AccountCard';
import { CreateAccountData } from '../../api/accounts';
import { StickyActions } from '../ui/StickyActions';
import { useGoalsStore } from '../../store/goalsStore';

interface AccountFormProps {
  onSubmit: (data: CreateAccountData) => Promise<void>;
  initialData?: CreateAccountData;
  isLoading?: boolean;
}

type AccountType = 'card' | 'cash' | 'savings' | 'other';

const TYPES: { value: AccountType; label: string; icon: React.ReactNode; defaultIcon: string; defaultColor: string }[] = [
  { value: 'card', label: 'Банковская карта', icon: <CreditCard size={20} />, defaultIcon: '💳', defaultColor: '#2563EB' },
  { value: 'cash', label: 'Наличные', icon: <Wallet size={20} />, defaultIcon: '💵', defaultColor: '#059669' },
  { value: 'savings', label: 'Накопления', icon: <PiggyBank size={20} />, defaultIcon: '🐖', defaultColor: '#7C3AED' },
  { value: 'other', label: 'Другой счёт', icon: <Layers size={20} />, defaultIcon: '💰', defaultColor: '#475569' },
];

const ICONS = [
  '💳', '💰', '🏦', '💵', '💸', '🪙', '👛', '🐖', '🎓', '💼',
  '🏠', '🚗', '✈️', '🛒', '🎁', '📈', '🧾', '🎮', '🏥', '⭐',
];

const COLORS = [
  '#EF4444', '#F97316', '#F59E0B', '#EAB308', '#84CC16',
  '#10B981', '#059669', '#14B8A6', '#06B6D4', '#0EA5E9',
  '#3B82F6', '#2563EB', '#6366F1', '#8B5CF6', '#7C3AED',
  '#EC4899', '#F43F5E', '#475569', '#1F2937', '#FDE68A',
];

export const AccountForm: React.FC<AccountFormProps> = ({
  onSubmit,
  initialData,
  isLoading = false,
}) => {
  const { goals, fetchGoals } = useGoalsStore();

  const [formData, setFormData] = useState<CreateAccountData>({
    name: initialData?.name || '',
    balance: initialData?.balance || 0,
    currency: initialData?.currency || '₸',
    icon: initialData?.icon || '💳',
    color: initialData?.color || '#2563EB',
    type: initialData?.type || 'other',
    bankName: initialData?.bankName || '',
    cardLast4: initialData?.cardLast4 || '',
    progressGoalId: initialData?.progressGoalId || '',
  });

  useEffect(() => {
    fetchGoals();
  }, [fetchGoals]);

  const type = (formData.type || 'other') as AccountType;

  const changeType = (next: AccountType) => {
    const prev = TYPES.find((t) => t.value === type)!;
    const target = TYPES.find((t) => t.value === next)!;
    setFormData((d) => ({
      ...d,
      type: next,
      // иконку и цвет подменяем только если пользователь их не настраивал (стоят значения прежнего типа по умолчанию)
      icon: d.icon === prev.defaultIcon ? target.defaultIcon : d.icon,
      color: d.color === prev.defaultColor ? target.defaultColor : d.color,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      ...formData,
      bankName: type === 'card' ? (formData.bankName || '').trim() : null,
      cardLast4: type === 'card' ? (formData.cardLast4 || '').replace(/\D/g, '').slice(0, 4) : null,
      progressGoalId: type === 'savings' && formData.progressGoalId ? formData.progressGoalId : null,
    });
  };

  const selectedGoal = goals.find((g) => g.id === formData.progressGoalId) || null;

  const previewAccount = {
    id: 'preview',
    userId: '',
    name: formData.name || 'Название счёта',
    balance: formData.balance || 0,
    currency: formData.currency || '₸',
    icon: formData.icon,
    color: formData.color,
    isActive: true,
    type,
    bankName: formData.bankName,
    cardLast4: formData.cardLast4,
    createdAt: '',
    updatedAt: '',
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Предпросмотр: карточка меняется по мере заполнения */}
      <AccountCard account={previewAccount} goal={selectedGoal} />

      <div>
        <label className="block text-sm font-medium text-secondary mb-2">Тип счёта</label>
        <div className="grid grid-cols-2 gap-2">
          {TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => changeType(t.value)}
              className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border-2 text-sm font-medium transition-all ${
                type === t.value
                  ? 'border-blue-500 bg-blue-500/10 text-primary'
                  : 'border-line text-secondary hover:text-primary'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <Input
        label="Название счёта"
        placeholder={type === 'cash' ? 'Кошелёк' : 'Kaspi Gold'}
        value={formData.name}
        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
        required
      />

      {type === 'card' && (
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Банк"
            placeholder="Kaspi"
            maxLength={40}
            value={formData.bankName || ''}
            onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
          />
          <Input
            label="Последние 4 цифры"
            placeholder="необязательно"
            inputMode="numeric"
            maxLength={4}
            value={formData.cardLast4 || ''}
            onChange={(e) =>
              setFormData({ ...formData, cardLast4: e.target.value.replace(/\D/g, '').slice(0, 4) })
            }
          />
        </div>
      )}

      {type === 'savings' && (
        <div>
          <label className="block text-sm font-medium text-secondary mb-2">
            Цель для прогресса на карточке
          </label>
          <select
            className="w-full px-4 py-2 border border-line rounded-lg bg-surface text-primary focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            value={formData.progressGoalId || ''}
            onChange={(e) => setFormData({ ...formData, progressGoalId: e.target.value })}
          >
            <option value="">— не выбрана —</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.icon || '🎯'} {g.name}
                {g.isCompleted ? ' ✓' : ''}
              </option>
            ))}
          </select>
          {goals.length === 0 && (
            <p className="text-xs text-secondary mt-1">Целей пока нет — создайте их на вкладке «Цели».</p>
          )}
        </div>
      )}

      <Input
        label="Начальный баланс"
        type="number"
        step="0.01"
        placeholder="0"
        value={formData.balance}
        onChange={(e) => setFormData({ ...formData, balance: parseFloat(e.target.value) || 0 })}
      />

      <div>
        <label className="block text-sm font-medium text-secondary mb-2">Валюта</label>
        <select
          className="w-full px-4 py-2 border border-line rounded-lg bg-surface text-primary focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          value={formData.currency}
          onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
        >
          <option value="₸">₸ (Тенге)</option>
          <option value="$">$ (Доллар)</option>
          <option value="€">€ (Евро)</option>
          <option value="₽">₽ (Рубль)</option>
          <option value="₴">₴ (Гривна)</option>
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-secondary mb-2">Иконка</label>
        <div className="grid grid-cols-5 gap-2">
          {ICONS.map((icon) => (
            <button
              key={icon}
              type="button"
              className={`p-2.5 text-2xl rounded-lg border-2 transition-all ${
                formData.icon === icon ? 'border-blue-500 bg-blue-500/10' : 'border-line'
              }`}
              onClick={() => setFormData({ ...formData, icon })}
            >
              {icon}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-secondary mb-2">Цвет карточки</label>
        <div className="grid grid-cols-5 gap-2">
          {COLORS.map((color) => (
            <button
              key={color}
              type="button"
              className={`h-9 rounded-lg border-2 transition-all ${
                formData.color === color ? 'border-primary scale-110' : 'border-transparent'
              }`}
              style={{ backgroundColor: color }}
              onClick={() => setFormData({ ...formData, color })}
            />
          ))}
        </div>
        <label className="flex items-center gap-3 mt-3 text-sm text-secondary">
          Свой цвет
          <input
            type="color"
            value={/^#[0-9a-fA-F]{6}$/.test(formData.color || '') ? formData.color : '#2563EB'}
            onChange={(e) => setFormData({ ...formData, color: e.target.value.toUpperCase() })}
            className="w-12 h-9 p-0 border border-line rounded-lg bg-transparent cursor-pointer"
          />
        </label>
      </div>

      <StickyActions>
        <Button type="submit" fullWidth isLoading={isLoading}>
          {initialData ? 'Сохранить' : 'Создать счёт'}
        </Button>
      </StickyActions>
    </form>
  );
};
