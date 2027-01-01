import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { analyticsAPI, AnalyticsSummary, CategoryAnalytics } from '../api/analytics';
import { useAuthStore } from '../store/authStore';
import { Button } from '../components/ui/Button';
import { cleanTitle, distributePercentages, formatMoney, formatPercent } from '../utils/format';
import { saveReportPdf, ReportBlock } from '../utils/reportPdf';
import { alertDialog } from '../store/dialogStore';

interface ReportData {
  summary: AnalyticsSummary;
  categories: CategoryAnalytics[];
  top: any[];
}

// При равных суммах порядок всегда один и тот же: сверху более свежая операция
const sortTopExpenses = (items: any[]) =>
  [...items].sort(
    (a, b) =>
      Number(b.amount) - Number(a.amount) ||
      new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime()
  );

// Месячный отчёт. PDF приложение собирает само (utils/reportPdf): работает и там, где печать недоступна
export const Report: React.FC = () => {
  const navigate = useNavigate();
  const currency = useAuthStore((s) => s.user?.primaryCurrency) || '₸';
  const [offset, setOffset] = useState(0); // 0 — текущий месяц, -1 — прошлый
  const [data, setData] = useState<ReportData | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const to = new Date(now.getFullYear(), now.getMonth() + offset + 1, 1, 0, 0, 0, -1);
  const monthTitle = (() => {
    const label = from
      .toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
      .replace(/\s?г\.$/, '');
    return label.charAt(0).toUpperCase() + label.slice(1);
  })();

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError('');
    const f = from.toISOString();
    const t = to.toISOString();
    Promise.all([
      analyticsAPI.getSummary(f, t),
      analyticsAPI.getByCategory(f, t),
      analyticsAPI.getTopExpenses(f, t, 10),
    ])
      .then(([summary, categories, top]) => {
        if (!cancelled) setData({ summary, categories, top: sortTopExpenses(top) });
      })
      .catch(() => {
        if (!cancelled) setError('Не удалось загрузить отчёт. Проверьте соединение.');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offset]);

  // имя файла PDF браузер берёт из заголовка страницы
  useEffect(() => {
    const previous = document.title;
    document.title = `Отчёт — ${monthTitle}`;
    return () => {
      document.title = previous;
    };
  }, [monthTitle]);

  const money = (value: number) => `${formatMoney(value)} ${currency}`;

  const categoriesWithPercentages = (type: 'expense' | 'income') => {
    const rows = (data?.categories || [])
      .filter((c) => c.type === type)
      .sort((a, b) => b.total - a.total || a.categoryName.localeCompare(b.categoryName, 'ru'));
    const percents = distributePercentages(rows.map((c) => Number(c.total)), 0);
    return rows.map((c, i) => ({ ...c, percentage: percents[i] }));
  };

  const savePdf = async () => {
    if (!data) return;
    setSaving(true);
    const blocks: ReportBlock[] = [
      { type: 'title', text: `Финансовый дневник — ${monthTitle}` },
      { type: 'row', cells: ['Доходы', money(data.summary.totalIncome)], bold: true },
      { type: 'row', cells: ['Расходы', money(data.summary.totalExpense)], bold: true },
      { type: 'row', cells: ['Разница', money(data.summary.savings)], bold: true },
    ];
    for (const [type, title] of [
      ['expense', 'Расходы по категориям'],
      ['income', 'Доходы по категориям'],
    ] as const) {
      const rows = categoriesWithPercentages(type);
      if (rows.length === 0) continue;
      blocks.push({ type: 'heading', text: title });
      rows.forEach((c) =>
        blocks.push({
          type: 'row',
          cells: [`${c.categoryIcon || ''} ${c.categoryName}`.trim(), `${c.count}×`, formatPercent(c.percentage, 0), money(c.total)],
        })
      );
    }
    if (data.top.length > 0) {
      blocks.push({ type: 'heading', text: 'Крупнейшие расходы' });
      data.top.forEach((t) =>
        blocks.push({
          type: 'row',
          cells: [
            `${new Date(t.transactionDate).toLocaleDateString('ru-RU')}  ${cleanTitle(t.title) || t.category?.name || ''}`,
            `${formatMoney(Number(t.amount))} ${t.currency}`,
          ],
        })
      );
    }
    const month = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}`;
    try {
      await saveReportPdf(blocks, `otchet-${month}.pdf`);
    } catch (err) {
      console.error('PDF failed:', err);
      alertDialog('Не удалось создать PDF. Попробуйте ещё раз.');
    } finally {
      setSaving(false);
    }
  };

  const section = (type: 'expense' | 'income', title: string) => {
    const rows = categoriesWithPercentages(type);
    if (rows.length === 0) return null;
    return (
      <section className="report-block">
        <h2 className="font-semibold text-primary mb-2">{title}</h2>
        <table className="w-full text-sm">
          <tbody>
            {rows.map((c) => (
              <tr key={c.categoryId} className="border-b border-line">
                <td className="py-1.5 text-primary">
                  {c.categoryIcon} {c.categoryName}
                </td>
                <td className="py-1.5 pl-3 text-right text-secondary whitespace-nowrap tabular-nums">{c.count}×</td>
                <td className="py-1.5 pl-3 text-right text-secondary whitespace-nowrap tabular-nums">{formatPercent(c.percentage, 0)}</td>
                <td className="py-1.5 text-right text-primary whitespace-nowrap tabular-nums pl-3">{money(c.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    );
  };

  return (
    <div className="min-h-screen bg-app pb-[calc(env(safe-area-inset-bottom)+7.5rem)]">
      <div className="bg-surface border-b border-line no-print">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          <button onClick={() => navigate('/analytics')} className="text-secondary hover:text-primary">
            <ArrowLeft size={24} />
          </button>
          <h1 className="text-2xl font-bold text-primary flex-1">Отчёт за месяц</h1>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        <div className="flex items-center justify-between no-print">
          <button onClick={() => setOffset(offset - 1)} className="p-2 text-secondary" aria-label="Предыдущий месяц">
            <ChevronLeft size={22} />
          </button>
          <span className="font-medium text-primary">{monthTitle}</span>
          <button
            onClick={() => setOffset(offset + 1)}
            disabled={offset >= 0}
            className="p-2 text-secondary disabled:opacity-30"
            aria-label="Следующий месяц"
          >
            <ChevronRight size={22} />
          </button>
        </div>

        {error && <p className="text-expense text-center">{error}</p>}
        {!data && !error && <p className="text-secondary text-center">Загрузка...</p>}

        {data && (
          <>
            <div className="print-only">
              <h1 className="text-2xl font-bold">Финансовый дневник — {monthTitle}</h1>
            </div>
            <section className="report-block grid grid-cols-3 gap-2 text-center">
              {[
                ['Доходы', data.summary.totalIncome, 'text-income'],
                ['Расходы', data.summary.totalExpense, 'text-expense'],
                ['Разница', data.summary.savings, data.summary.savings >= 0 ? 'text-income' : 'text-expense'],
              ].map(([label, value, color]) => (
                <div key={label as string} className="border border-line rounded-lg p-2">
                  <p className="text-xs text-secondary">{label}</p>
                  <p className={`font-bold text-sm ${color}`}>{money(value as number)}</p>
                </div>
              ))}
            </section>

            {section('expense', 'Расходы по категориям')}
            {section('income', 'Доходы по категориям')}

            {data.top.length > 0 && (
              <section className="report-block">
                <h2 className="font-semibold text-primary mb-2">Крупнейшие расходы</h2>
                <table className="w-full text-sm">
                  <tbody>
                    {data.top.map((t) => (
                      <tr key={t.id} className="border-b border-line">
                        <td className="py-1.5 text-secondary whitespace-nowrap pr-3">
                          {new Date(t.transactionDate).toLocaleDateString('ru-RU')}
                        </td>
                        <td className="py-1.5 text-primary">
                          {cleanTitle(t.title) || t.category?.name}
                        </td>
                        <td className="py-1.5 text-right text-primary whitespace-nowrap pl-3">
                          {formatMoney(Number(t.amount))} {t.currency}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            <Button fullWidth className="no-print" onClick={savePdf} isLoading={saving}>
              Сохранить как PDF
            </Button>
          </>
        )}
      </div>
    </div>
  );
};
