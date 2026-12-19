import React from 'react';
import { Goal } from '../../types';
import { Card } from '../ui/Card';
import { formatMoney, countDays } from '../../utils/format';

interface GoalCardProps {
  goal: Goal;
  onClick?: () => void;
}

export const GoalCard: React.FC<GoalCardProps> = ({ goal, onClick }) => {
  const progress = (Number(goal.currentAmount) / Number(goal.targetAmount)) * 100;
  const isCompleted = progress >= 100;

  const formatAmount = formatMoney;

  const daysLeft = goal.deadline
    ? Math.ceil(
        (new Date(goal.deadline).getTime() - new Date().getTime()) /
          (1000 * 60 * 60 * 24)
      )
    : null;

  const remaining = Math.max(0, Number(goal.targetAmount) - Number(goal.currentAmount));

  // Темп: сколько откладывать в месяц, чтобы успеть к сроку
  const perMonth =
    !isCompleted && daysLeft !== null && daysLeft > 0 && remaining > 0
      ? remaining / Math.max(1, Math.ceil(daysLeft / 30))
      : null;

  return (
    <Card onClick={onClick} className="p-4">
      {/* строка 1: иконка, название, процент */}
      <div className="flex items-center justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="text-2xl shrink-0">{goal.icon || '🎯'}</div>
          <div className="min-w-0">
            <h3 className="font-semibold text-primary truncate">{goal.name}</h3>
            {daysLeft !== null && (
              <p className="text-xs text-secondary">
                {daysLeft > 0
                  ? `Осталось ${countDays(daysLeft)}`
                  : daysLeft === 0
                  ? 'Срок — сегодня'
                  : 'Срок истёк'}
              </p>
            )}
          </div>
        </div>
        {isCompleted ? (
          <span className="bg-income/10 text-income text-xs font-medium px-2 py-1 rounded-full shrink-0">
            ✓ Достигнута
          </span>
        ) : (
          <span className="text-sm font-semibold text-blue-600 shrink-0">{Math.round(progress)}%</span>
        )}
      </div>

      {/* строка 2: прогресс */}
      <div className="w-full bg-muted-strong rounded-full h-2 mb-2.5">
        <div
          className={`h-2 rounded-full transition-all ${isCompleted ? 'bg-green-500' : 'bg-blue-500'}`}
          style={{ width: `${Math.min(progress, 100)}%` }}
        />
      </div>

      {/* строка 3: суммы и остаток */}
      <div className="flex items-baseline justify-between gap-3 text-sm tabular-nums">
        <p className="text-primary font-semibold">
          {formatAmount(Number(goal.currentAmount))}{' '}
          <span className="text-secondary font-normal">
            / {formatAmount(Number(goal.targetAmount))} {goal.currency}
          </span>
        </p>
        {!isCompleted && (
          <p className="text-secondary text-xs text-right">
            осталось {formatAmount(remaining)} {goal.currency}
          </p>
        )}
      </div>

      {perMonth !== null && (
        <p className="text-xs text-secondary mt-1.5">
          Чтобы успеть: ≈ {formatAmount(Math.ceil(perMonth))} {goal.currency}/мес
        </p>
      )}
    </Card>
  );
};
