import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowLeftRight } from 'lucide-react';
import { useExchangeRatesStore } from '../store/exchangeRatesStore';
import { Card } from '../components/ui/Card';
import { CURRENCIES, convertAmount } from '../utils/currency';

export const Converter: React.FC = () => {
  const navigate = useNavigate();
  const { rates, updatedAt, fetchRates } = useExchangeRatesStore();

  const [amount, setAmount] = useState('100');
  const [from, setFrom] = useState('$');
  const [to, setTo] = useState('₸');

  useEffect(() => {
    fetchRates();
  }, [fetchRates]);

  const numericAmount = parseFloat(amount) || 0;
  const converted = convertAmount(numericAmount, from, to, rates);

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  return (
    <div className="min-h-screen bg-app pb-[calc(env(safe-area-inset-bottom)+7.5rem)]">
      <div className="bg-surface border-b border-line">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/')} className="text-secondary hover:text-primary">
              <ArrowLeft size={24} />
            </button>
            <h1 className="text-2xl font-bold text-primary">Конвертер валют</h1>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        <Card className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-secondary mb-2">Сумма</label>
            <input
              type="number"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full text-3xl font-bold text-center py-3 px-4 rounded-xl border border-line bg-app text-primary tabular-nums outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition"
              autoFocus
            />
          </div>

          <div className="flex items-center gap-3">
            <select
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="flex-1 min-w-0 px-3 py-2 border border-line rounded-lg bg-surface text-primary outline-none"
            >
              {CURRENCIES.map((c) => (
                <option key={c.symbol} value={c.symbol}>
                  {c.symbol} — {c.label}
                </option>
              ))}
            </select>

            <button
              onClick={swap}
              className="p-2 rounded-full bg-muted text-secondary hover:text-primary shrink-0"
              title="Поменять местами"
            >
              <ArrowLeftRight size={18} />
            </button>

            <select
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="flex-1 min-w-0 px-3 py-2 border border-line rounded-lg bg-surface text-primary outline-none"
            >
              {CURRENCIES.map((c) => (
                <option key={c.symbol} value={c.symbol}>
                  {c.symbol} — {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="text-center py-4 border-t border-line">
            <p className="text-sm text-secondary mb-1">Результат</p>
            <p className="text-3xl font-bold text-primary">
              {converted.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} {to}
            </p>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-baseline justify-between mb-3 gap-3">
            <p className="text-sm font-medium text-primary">Курс к 1 {from}</p>
            {updatedAt && (
              <p className="text-xs text-secondary">
                Обновлено{' '}
                {new Date(updatedAt).toLocaleString('ru-RU', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            )}
          </div>
          <div className="divide-y divide-line">
            {CURRENCIES.filter((c) => c.symbol !== from).map((c) => (
              <button
                key={c.symbol}
                type="button"
                onClick={() => setTo(c.symbol)}
                className={`w-full flex items-center justify-between py-2.5 px-2 -mx-2 rounded-lg text-sm transition-colors ${
                  to === c.symbol ? 'bg-blue-500/10' : 'hover:bg-muted'
                }`}
                title="Выбрать как валюту результата"
              >
                <span className="text-primary">
                  <span className="font-medium">{c.code.toUpperCase()}</span>
                  <span className="text-secondary"> · {c.label}</span>
                </span>
                <span className="text-primary font-medium tabular-nums">
                  {convertAmount(1, from, c.symbol, rates).toLocaleString('ru-RU', {
                    maximumFractionDigits: 4,
                  })}{' '}
                  {c.symbol}
                </span>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
