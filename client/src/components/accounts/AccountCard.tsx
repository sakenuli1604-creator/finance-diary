import React from 'react';
import { Wallet, Wifi } from 'lucide-react';
import { Account, Goal } from '../../types';
import { Amount } from '../ui/Amount';
import { shade } from '../../utils/color';
import { formatMoney } from '../../utils/format';

interface AccountCardProps {
  account: Account;
  // Для карточки «Накопления» — цель, выбранная в настройках счёта
  goal?: Goal | null;
  onClick?: () => void;
}

const DEFAULT_COLORS: Record<string, string> = {
  card: '#2563EB',
  cash: '#059669',
  savings: '#7C3AED',
  other: '#475569',
};

const fmt = formatMoney;

export const AccountCard: React.FC<AccountCardProps> = ({ account, goal, onClick }) => {
  const type = account.type || 'other';
  const base = account.color || DEFAULT_COLORS[type];
  // Градиент всегда уходит в тёмное, а текст всегда белый: любой выбранный цвет (даже кислотный)
  // выглядит спокойно, и читаемость не зависит от оттенка
  const text = 'text-white';
  const subtle = 'text-white/70';
  const background = `linear-gradient(135deg, ${shade(base, -0.1)} 0%, ${shade(base, -0.58)} 100%)`;

  const balance = (
    <Amount>
      {fmt(Number(account.balance))} {account.currency}
    </Amount>
  );

  const goalPercent =
    goal && Number(goal.targetAmount) > 0
      ? Math.min(100, (Number(goal.currentAmount) / Number(goal.targetAmount)) * 100)
      : 0;

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      className={`relative overflow-hidden rounded-2xl p-5 min-h-[176px] flex flex-col justify-between shadow-lg select-none ${
        onClick ? 'cursor-pointer active:scale-[0.99] transition-transform' : ''
      } ${text} ${account.isActive ? '' : 'opacity-60'}`}
      style={{ background }}
    >
      {/* декор: мягкие круги, как на настоящих картах */}
      <div className="absolute -right-10 -top-12 w-44 h-44 rounded-full bg-white/10 pointer-events-none" />
      <div className="absolute -left-14 -bottom-20 w-52 h-52 rounded-full bg-black/10 pointer-events-none" />

      {!account.isActive && (
        <span className="absolute top-3 right-3 z-10 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-black/30 text-white">
          Архив
        </span>
      )}

      {/* ---------- Банковская карта ---------- */}
      {type === 'card' && (
        <>
          <div className="relative z-10 flex items-start justify-between">
            <p className="text-sm font-semibold uppercase tracking-wider truncate pr-6">
              {account.bankName || account.name}
            </p>
            <Wifi size={20} className={`rotate-90 shrink-0 ${subtle}`} />
          </div>
          <div className="relative z-10 space-y-3">
            <div className="w-10 h-7 rounded-md bg-gradient-to-br from-yellow-200 to-yellow-500 opacity-90" />
            <p className="text-2xl font-bold leading-none">{balance}</p>
          </div>
          <div className="relative z-10 flex items-end justify-between gap-3 min-h-[1.25rem]">
            {account.cardLast4 && (
              <p className="text-sm tracking-[0.2em] font-medium">•••• {account.cardLast4}</p>
            )}
            {/* название счёта внизу — только если сверху уже стоит название банка, иначе оно было бы дважды */}
            {account.bankName && (
              <p className={`text-xs truncate ${subtle} ${account.cardLast4 ? '' : 'text-sm'}`}>
                {account.name}
              </p>
            )}
          </div>
        </>
      )}

      {/* ---------- Наличные ---------- */}
      {type === 'cash' && (
        <>
          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center">
                <Wallet size={18} />
              </span>
              <p className="text-sm font-semibold uppercase tracking-wider">Наличные</p>
            </div>
            <span className="text-2xl">{account.icon || '💵'}</span>
          </div>
          <p className="relative z-10 text-3xl font-bold leading-none">{balance}</p>
          <p className={`relative z-10 text-sm truncate ${subtle}`}>{account.name}</p>
        </>
      )}

      {/* ---------- Накопления ---------- */}
      {type === 'savings' && (
        <>
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-2xl">{account.icon || '🐖'}</span>
              <p className="text-sm font-semibold uppercase tracking-wider truncate">{account.name}</p>
            </div>
            <p className="text-lg font-bold shrink-0">{balance}</p>
          </div>

          <div className="relative z-10">
            {goal ? (
              <>
                <div className="flex items-baseline justify-between gap-2 mb-1.5">
                  <p className="text-sm font-medium truncate">
                    {goal.icon ? `${goal.icon} ` : '🎯 '}
                    {goal.name}
                  </p>
                  <p className="text-sm font-bold shrink-0">{goalPercent.toFixed(0)}%</p>
                </div>
                <div className="h-2.5 rounded-full overflow-hidden bg-white/25">
                  <div
                    className="h-full rounded-full bg-white"
                    style={{ width: `${goalPercent}%` }}
                  />
                </div>
                <p className={`text-xs mt-1.5 ${subtle}`}>
                  <Amount>
                    {fmt(Number(goal.currentAmount))} из {fmt(Number(goal.targetAmount))} {goal.currency}
                  </Amount>
                </p>
              </>
            ) : (
              <p className={`text-sm ${subtle}`}>
                Выберите цель в настройках счёта — её прогресс появится здесь
              </p>
            )}
          </div>
        </>
      )}

      {/* ---------- Другой счёт ---------- */}
      {type === 'other' && (
        <>
          <div className="relative z-10 flex items-center gap-3">
            <span className="w-11 h-11 rounded-full bg-white/20 flex items-center justify-center text-2xl">
              {account.icon || '💳'}
            </span>
            <p className="font-semibold truncate">{account.name}</p>
          </div>
          <p className="relative z-10 text-3xl font-bold leading-none">{balance}</p>
          <span />
        </>
      )}
    </div>
  );
};
