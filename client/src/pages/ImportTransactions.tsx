import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Upload, AlertTriangle, CheckCircle2 } from 'lucide-react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { extractPdfLines, parsePdfStatementLines } from '../utils/pdfStatement';
import { useAccountsStore } from '../store/accountsStore';
import { useCategoriesStore } from '../store/categoriesStore';
import { isInternalTransfer, INTERNAL_CATEGORY } from '../utils/internalTransfer';
import { transactionsAPI, ImportRow } from '../api/transactions';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { formatMoney } from '../utils/format';

type Step = 'upload' | 'map' | 'preview' | 'done';
type AmountMode = 'single' | 'split';

function parseDate(raw: string): Date | null {
  const value = String(raw).trim();
  if (!value) return null;

  const native = new Date(value);
  if (!isNaN(native.getTime()) && /\d{4}/.test(value)) return native;

  const match = value.match(/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{2,4})/);
  if (match) {
    const [, d, m, y] = match;
    const year = y.length === 2 ? 2000 + parseInt(y) : parseInt(y);
    const date = new Date(year, parseInt(m) - 1, parseInt(d));
    if (!isNaN(date.getTime())) return date;
  }

  return null;
}

function parseAmount(raw: string): number {
  if (raw === undefined || raw === null) return NaN;
  const cleaned = String(raw)
    .replace(/[^\d,.\-]/g, '')
    .replace(/\s/g, '')
    .replace(',', '.');
  return parseFloat(cleaned);
}

export const ImportTransactions: React.FC = () => {
  const navigate = useNavigate();
  const { accounts, fetchAccounts } = useAccountsStore();
  const { categories, fetchCategories } = useCategoriesStore();

  const [step, setStep] = useState<Step>('upload');
  const [accountId, setAccountId] = useState('');
  const [rawRows, setRawRows] = useState<Record<string, any>[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [error, setError] = useState('');

  const [dateCol, setDateCol] = useState('');
  const [titleCol, setTitleCol] = useState('');
  const [amountMode, setAmountMode] = useState<AmountMode>('single');
  const [amountCol, setAmountCol] = useState('');
  const [invertSign, setInvertSign] = useState(false);
  const [expenseCol, setExpenseCol] = useState('');
  const [incomeCol, setIncomeCol] = useState('');

  const [expenseCategoryId, setExpenseCategoryId] = useState('');
  const [incomeCategoryId, setIncomeCategoryId] = useState('');

  const [isProcessing, setIsProcessing] = useState(false);
  const [isParsingPdf, setIsParsingPdf] = useState(false);
  const [importedCount, setImportedCount] = useState(0);

  const [previewRows, setPreviewRows] = useState<ImportRow[]>([]);
  const [skippedCount, setSkippedCount] = useState(0);
  // индексы строк превью, которые пользователь исключил из импорта (строки не удаляем — отсев обратим)
  const [excluded, setExcluded] = useState<Set<number>>(new Set());
  // результаты проверки перед импортом: возможные дубли и категории, подобранные по истории
  const [dupIdx, setDupIdx] = useState<Set<number>>(new Set());
  const [autoIdx, setAutoIdx] = useState<Set<number>>(new Set());
  // строки-переводы между своими счетами
  const [internalIdx, setInternalIdx] = useState<Set<number>>(new Set());
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [applyPrompt, setApplyPrompt] = useState<{
    title: string;
    categoryId: string;
    indexes: number[];
  } | null>(null);
  const analyzeToken = useRef(0);

  useEffect(() => {
    fetchAccounts();
    fetchCategories();
  }, [fetchAccounts, fetchCategories]);

  useEffect(() => {
    if (accounts.length > 0 && !accountId) setAccountId(accounts[0].id);
  }, [accounts, accountId]);

  useEffect(() => {
    const expenseCats = categories.filter((c) => c.type === 'expense');
    const incomeCats = categories.filter((c) => c.type === 'income');
    if (expenseCats.length > 0 && !expenseCategoryId) setExpenseCategoryId(expenseCats[0].id);
    if (incomeCats.length > 0 && !incomeCategoryId) setIncomeCategoryId(incomeCats[0].id);
  }, [categories]);

  const handleFile = (file: File) => {
    setError('');
    const lowerName = file.name.toLowerCase();
    const isCsv = lowerName.endsWith('.csv');
    const isPdf = lowerName.endsWith('.pdf');

    if (isCsv) {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (result) => {
          const rows = result.data as Record<string, any>[];
          if (rows.length === 0) {
            setError('Файл пустой или не удалось его прочитать');
            return;
          }
          setColumns(Object.keys(rows[0]));
          setRawRows(rows);
          guessColumns(Object.keys(rows[0]));
          setStep('map');
        },
        error: () => setError('Не удалось прочитать CSV-файл'),
      });
    } else if (isPdf) {
      setIsParsingPdf(true);
      extractPdfLines(file)
        .then((lines) => {
          const { rows, columns } = parsePdfStatementLines(lines);
          if (rows.length === 0) {
            setError(
              'Не удалось распознать таблицу операций в этом PDF. Возможно, это скан/фото ' +
                '(текст не выделяется) или банк использует необычный формат — попробуйте ' +
                'выгрузить выписку в CSV или Excel, так надёжнее.'
            );
            return;
          }
          setColumns(columns);
          setRawRows(rows);
          guessColumns(columns);
          setStep('map');
        })
        .catch(() => setError('Не удалось прочитать PDF-файл'))
        .finally(() => setIsParsingPdf(false));
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheet = workbook.Sheets[workbook.SheetNames[0]];
          const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' }) as Record<string, any>[];
          if (rows.length === 0) {
            setError('Файл пустой или не удалось его прочитать');
            return;
          }
          setColumns(Object.keys(rows[0]));
          setRawRows(rows);
          guessColumns(Object.keys(rows[0]));
          setStep('map');
        } catch {
          setError('Не удалось прочитать Excel-файл');
        }
      };
      reader.readAsArrayBuffer(file);
    }
  };

  const guessColumns = (cols: string[]) => {
    const find = (patterns: RegExp) => cols.find((c) => patterns.test(c.toLowerCase()));
    setDateCol(find(/дата|date/) || '');
    setTitleCol(find(/назв|описан|коммент|title|description|детали/) || '');
    setAmountCol(find(/сумма|amount/) || '');
    setExpenseCol(find(/расход|списан|дебет|debit/) || '');
    setIncomeCol(find(/доход|пополн|кредит|credit/) || '');
  };

  const buildPreview = (): { rows: ImportRow[]; skipped: number } => {
    const parsed: ImportRow[] = [];
    let skipped = 0;

    for (const row of rawRows) {
      const date = dateCol ? parseDate(row[dateCol]) : null;
      if (!date) {
        skipped++;
        continue;
      }

      let amount = 0;
      let type: 'income' | 'expense' = 'expense';

      if (amountMode === 'single') {
        const value = parseAmount(row[amountCol]);
        if (isNaN(value) || value === 0) {
          skipped++;
          continue;
        }
        const signed = invertSign ? -value : value;
        type = signed >= 0 ? 'income' : 'expense';
        amount = Math.abs(signed);
      } else {
        const expenseVal = expenseCol ? parseAmount(row[expenseCol]) : NaN;
        const incomeVal = incomeCol ? parseAmount(row[incomeCol]) : NaN;
        if (!isNaN(expenseVal) && expenseVal > 0) {
          type = 'expense';
          amount = expenseVal;
        } else if (!isNaN(incomeVal) && incomeVal > 0) {
          type = 'income';
          amount = incomeVal;
        } else {
          skipped++;
          continue;
        }
      }

      parsed.push({
        date: date.toISOString(),
        amount,
        type,
        title: titleCol ? String(row[titleCol] || '').slice(0, 200) : undefined,
        categoryId: type === 'income' ? incomeCategoryId : expenseCategoryId,
      });
    }

    return { rows: parsed, skipped };
  };

  const normalizeTitle = (t?: string) => (t || '').trim().toLowerCase().replace(/\s+/g, ' ');

  // Категории «Между своими счетами» (расход и доход) создаём один раз, когда такие строки впервые встретились
  const ensureInternalCategories = async (types: Set<'income' | 'expense'>) => {
    const ids: Partial<Record<'income' | 'expense', string>> = {};
    for (const type of Array.from(types)) {
      const existing = useCategoriesStore
        .getState()
        .categories.find((c) => c.type === type && c.name === INTERNAL_CATEGORY.name);
      const category =
        existing ||
        (await useCategoriesStore
          .getState()
          .createCategory({ ...INTERNAL_CATEGORY, type, excludeFromStats: true }));
      ids[type] = category.id;
    }
    return ids;
  };

  const goToPreview = () => {
    const { rows, skipped } = buildPreview();
    setPreviewRows(rows);
    setSkippedCount(skipped);
    setExcluded(new Set());
    setDupIdx(new Set());
    setAutoIdx(new Set());
    setApplyPrompt(null);
    setStep('preview');

    // Превью показываем сразу, а дубли и подсказки категорий подтягиваем следом.
    // Если проверка не удалась — импорт работает как раньше.
    const token = ++analyzeToken.current;
    setIsAnalyzing(true);

    const internal = new Set<number>();
    rows.forEach((r, i) => isInternalTransfer(r.title) && internal.add(i));
    setInternalIdx(internal);

    const internalDone = internal.size
      ? ensureInternalCategories(new Set(Array.from(internal).map((i) => rows[i].type)))
          .then((ids) => {
            if (token !== analyzeToken.current) return;
            setPreviewRows((current) =>
              current.map((row, i) => {
                const id = internal.has(i) ? ids[row.type] : undefined;
                return id && row.categoryId === rows[i]?.categoryId ? { ...row, categoryId: id } : row;
              })
            );
          })
          .catch((err) => console.error('Failed to prepare category for internal transfers:', err))
      : Promise.resolve();

    const analyzeDone = transactionsAPI
      .analyzeImport(accountId, rows)
      .then(({ duplicates, suggestions }) => {
        if (token !== analyzeToken.current) return;

        const dups = new Set<number>();
        const autos = new Set<number>();
        duplicates.forEach((isDup, i) => isDup && dups.add(i));

        setPreviewRows((current) =>
          current.map((row, i) => {
            // у переводов между своими счетами категория своя, история её не перебивает
            const suggested = internal.has(i) ? null : suggestions[i];
            const category = suggested ? categories.find((c) => c.id === suggested) : null;
            // подставляем только если категория подходит по типу и пользователь её ещё не менял
            if (category && category.type === row.type && row.categoryId === rows[i]?.categoryId) {
              if (category.id !== row.categoryId) autos.add(i);
              return { ...row, categoryId: category.id };
            }
            return row;
          })
        );
        setAutoIdx(autos);
        setDupIdx(dups);
        // возможные дубли снимаем с импорта, но их можно вернуть галочкой
        setExcluded((prev) => new Set([...Array.from(prev), ...Array.from(dups)]));
      })
      .catch((err) => console.error('Import analysis failed:', err));

    Promise.all([internalDone, analyzeDone]).finally(() => {
      if (token === analyzeToken.current) setIsAnalyzing(false);
    });
  };

  const updateRowCategory = (index: number, categoryId: string) => {
    setPreviewRows((rows) => rows.map((r, i) => (i === index ? { ...r, categoryId } : r)));
    setAutoIdx((prev) => {
      const next = new Set(prev);
      next.delete(index);
      return next;
    });

    // Другие операции с таким же названием — предлагаем поставить им ту же категорию одним нажатием
    const changed = previewRows[index];
    const key = normalizeTitle(changed?.title);
    if (!key) {
      setApplyPrompt(null);
      return;
    }
    const similar = previewRows
      .map((r, i) => ({ r, i }))
      .filter(
        ({ r, i }) =>
          i !== index &&
          r.type === changed.type &&
          normalizeTitle(r.title) === key &&
          r.categoryId !== categoryId
      )
      .map(({ i }) => i);
    setApplyPrompt(
      similar.length > 0 ? { title: changed.title || '', categoryId, indexes: similar } : null
    );
  };

  const applyCategoryToSimilar = () => {
    if (!applyPrompt) return;
    const targets = new Set(applyPrompt.indexes);
    setPreviewRows((rows) =>
      rows.map((r, i) => (targets.has(i) ? { ...r, categoryId: applyPrompt.categoryId } : r))
    );
    setAutoIdx((prev) => new Set(Array.from(prev).filter((i) => !targets.has(i))));
    setApplyPrompt(null);
  };

  const toggleExcluded = (index: number) => {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const includeAll = () => setExcluded(new Set());
  const excludeAll = () => setExcluded(new Set(previewRows.map((_, i) => i)));
  const excludeByType = (type: 'income' | 'expense') =>
    setExcluded((prev) => {
      const next = new Set(prev);
      previewRows.forEach((r, i) => {
        if (r.type === type) next.add(i);
      });
      return next;
    });

  const includedRows = previewRows.filter((_, i) => !excluded.has(i));
  const includedIncome = includedRows
    .filter((r) => r.type === 'income')
    .reduce((sum, r) => sum + r.amount, 0);
  const includedExpense = includedRows
    .filter((r) => r.type === 'expense')
    .reduce((sum, r) => sum + r.amount, 0);

  const handleImport = async () => {
    if (includedRows.length === 0) {
      setError('Нет ни одной строки, которую можно импортировать');
      return;
    }
    try {
      setIsProcessing(true);
      const result = await transactionsAPI.bulkImport(accountId, includedRows);
      setImportedCount(result.imported);
      setStep('done');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Не удалось импортировать операции');
    } finally {
      setIsProcessing(false);
    }
  };

  const canProceedToPreview =
    dateCol && (amountMode === 'single' ? amountCol : expenseCol || incomeCol);

  return (
    <div className="min-h-screen bg-app pb-[calc(env(safe-area-inset-bottom)+7.5rem)]">
      <div className="bg-surface border-b border-line">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/transactions')} className="text-secondary hover:text-primary">
              <ArrowLeft size={24} />
            </button>
            <h1 className="text-2xl font-bold text-primary">Импорт из выписки</h1>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        {error && (
          <Card className="p-4 bg-expense/10 border-expense/30 flex gap-3">
            <AlertTriangle className="text-expense shrink-0" size={20} />
            <p className="text-sm text-secondary">{error}</p>
          </Card>
        )}

        {step === 'upload' && (
          <Card className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-secondary mb-2">
                На какой счёт импортировать
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full px-4 py-2 border border-line rounded-lg bg-surface text-primary outline-none"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.icon} {a.name} ({a.currency})
                  </option>
                ))}
              </select>
            </div>

            <label className="w-full h-32 border-2 border-dashed border-line rounded-lg flex flex-col items-center justify-center gap-2 hover:border-blue-500 transition-colors cursor-pointer">
              {isParsingPdf ? (
                <>
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" />
                  <span className="text-sm text-secondary">Читаю PDF...</span>
                </>
              ) : (
                <>
                  <Upload className="text-secondary" size={28} />
                  <span className="text-sm text-secondary">
                    Выбери файл выписки — CSV, Excel (.xlsx) или PDF
                  </span>
                </>
              )}
              <input
                type="file"
                accept=".csv,.xlsx,.xls,.pdf"
                className="hidden"
                disabled={isParsingPdf}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
              />
            </label>

            <p className="text-xs text-secondary">
              Выгрузи историю операций из приложения своего банка (обычно в разделе
              «История» → «Экспорт» / «Скачать выписку») и загрузи файл сюда. На следующем шаге
              нужно будет указать, какая колонка — дата, а какая — сумма.
            </p>
            <p className="text-xs text-secondary">
              PDF: работает только с текстовыми выписками, где текст можно выделить —
              со сканами/фото не справится. Разбор эвристический, так что перед импортом
              обязательно проверь превью — колонки и суммы можно поправить на следующем шаге.
            </p>

            <div className="pt-2 border-t border-line">
              <p className="text-xs text-secondary mb-2">
                Есть только отдельные чеки (например, из Kaspi) вместо общей выписки? Такие чеки
                обычно — картинка внутри PDF, без текста внутри, поэтому этот разбор их не увидит.
              </p>
              <button
                type="button"
                onClick={() => navigate('/transactions/import-receipts')}
                className="text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                Загрузить отдельные чеки (с распознаванием) →
              </button>
            </div>
          </Card>
        )}

        {step === 'map' && (
          <Card className="p-6 space-y-4">
            <h2 className="font-semibold text-primary">Какая колонка за что отвечает?</h2>

            <div>
              <label className="block text-sm font-medium text-secondary mb-2">Дата операции</label>
              <select
                value={dateCol}
                onChange={(e) => setDateCol(e.target.value)}
                className="w-full px-4 py-2 border border-line rounded-lg bg-surface text-primary outline-none"
              >
                <option value="">Не выбрано</option>
                {columns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-secondary mb-2">
                Название/описание (необязательно)
              </label>
              <select
                value={titleCol}
                onChange={(e) => setTitleCol(e.target.value)}
                className="w-full px-4 py-2 border border-line rounded-lg bg-surface text-primary outline-none"
              >
                <option value="">Не выбрано</option>
                {columns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAmountMode('single')}
                className={`flex-1 py-2 rounded-lg text-sm font-medium ${
                  amountMode === 'single' ? 'bg-blue-600 text-white' : 'bg-muted text-secondary'
                }`}
              >
                Одна колонка суммы
              </button>
              <button
                type="button"
                onClick={() => setAmountMode('split')}
                className={`flex-1 py-2 rounded-lg text-sm font-medium ${
                  amountMode === 'split' ? 'bg-blue-600 text-white' : 'bg-muted text-secondary'
                }`}
              >
                Отдельно расход/доход
              </button>
            </div>

            {amountMode === 'single' ? (
              <div className="space-y-2">
                <label className="block text-sm font-medium text-secondary mb-2">Сумма</label>
                <select
                  value={amountCol}
                  onChange={(e) => setAmountCol(e.target.value)}
                  className="w-full px-4 py-2 border border-line rounded-lg bg-surface text-primary outline-none"
                >
                  <option value="">Не выбрано</option>
                  {columns.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-2 text-sm text-secondary">
                  <input
                    type="checkbox"
                    checked={invertSign}
                    onChange={(e) => setInvertSign(e.target.checked)}
                  />
                  Инвертировать знак (если расходы у банка идут как положительные числа)
                </label>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-secondary mb-2">Расход</label>
                  <select
                    value={expenseCol}
                    onChange={(e) => setExpenseCol(e.target.value)}
                    className="w-full px-3 py-2 border border-line rounded-lg bg-surface text-primary outline-none"
                  >
                    <option value="">Не выбрано</option>
                    {columns.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-secondary mb-2">Доход</label>
                  <select
                    value={incomeCol}
                    onChange={(e) => setIncomeCol(e.target.value)}
                    className="w-full px-3 py-2 border border-line rounded-lg bg-surface text-primary outline-none"
                  >
                    <option value="">Не выбрано</option>
                    {columns.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-line">
              <div>
                <label className="block text-sm font-medium text-secondary mb-2">
                  Категория для расходов
                </label>
                <select
                  value={expenseCategoryId}
                  onChange={(e) => setExpenseCategoryId(e.target.value)}
                  className="w-full px-3 py-2 border border-line rounded-lg bg-surface text-primary outline-none"
                >
                  {categories
                    .filter((c) => c.type === 'expense')
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon} {c.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary mb-2">
                  Категория для доходов
                </label>
                <select
                  value={incomeCategoryId}
                  onChange={(e) => setIncomeCategoryId(e.target.value)}
                  className="w-full px-3 py-2 border border-line rounded-lg bg-surface text-primary outline-none"
                >
                  {categories
                    .filter((c) => c.type === 'income')
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon} {c.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <p className="text-xs text-secondary">
              Это категория по умолчанию — на следующем шаге, перед самим импортом,
              можно будет поправить её у каждой операции отдельно.
            </p>

            <Button fullWidth disabled={!canProceedToPreview} onClick={goToPreview}>
              Далее — превью
            </Button>
          </Card>
        )}

        {step === 'preview' && (
          <Card className="p-6 space-y-4">
            <h2 className="font-semibold text-primary">Проверь перед импортом</h2>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <span className="text-income font-medium">
                Будет добавлено: {includedRows.length} из {previewRows.length}
              </span>
              {skippedCount > 0 && (
                <span className="text-expense font-medium">
                  Пропущено (не удалось разобрать): {skippedCount}
                </span>
              )}
            </div>

            {isAnalyzing && (
              <p className="text-xs text-secondary animate-pulse">
                Проверяем, нет ли таких операций в дневнике, и подбираем категории по истории…
              </p>
            )}
            {!isAnalyzing && dupIdx.size > 0 && (
              <div className="text-xs bg-amber-500/10 text-amber-700 rounded-lg px-3 py-2">
                Похожи на уже добавленные: {dupIdx.size} (та же сумма, тип и день) — они сняты с импорта.
                Если это не дубли, верните галочку.
              </div>
            )}
            {!isAnalyzing && autoIdx.size > 0 && (
              <p className="text-xs text-secondary">
                Категории подобраны по вашей истории: {autoIdx.size}. Помечены «авто» — их можно поменять.
              </p>
            )}
            {applyPrompt && (
              <div className="text-xs bg-blue-500/10 text-blue-700 rounded-lg px-3 py-2 flex items-center justify-between gap-3">
                <span>
                  Ещё {applyPrompt.indexes.length} с названием «{applyPrompt.title}». Поставить им ту же категорию?
                </span>
                <span className="flex gap-3 shrink-0">
                  <button type="button" className="font-semibold" onClick={applyCategoryToSimilar}>
                    Применить
                  </button>
                  <button type="button" onClick={() => setApplyPrompt(null)}>
                    Нет
                  </button>
                </span>
              </div>
            )}

            <p className="text-xs text-secondary">
              Категорию каждой операции можно сразу поправить тут. Снимите галочку у
              ненужных операций — они не попадут в импорт (потом удалять вручную не придётся).
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={includeAll}
                className="px-3 py-1.5 rounded-full text-xs font-medium bg-muted text-secondary hover:text-primary"
              >
                Выбрать все
              </button>
              <button
                type="button"
                onClick={excludeAll}
                className="px-3 py-1.5 rounded-full text-xs font-medium bg-muted text-secondary hover:text-primary"
              >
                Снять все
              </button>
              <button
                type="button"
                onClick={() => excludeByType('income')}
                className="px-3 py-1.5 rounded-full text-xs font-medium bg-muted text-secondary hover:text-primary"
              >
                Убрать все доходы
              </button>
              <button
                type="button"
                onClick={() => excludeByType('expense')}
                className="px-3 py-1.5 rounded-full text-xs font-medium bg-muted text-secondary hover:text-primary"
              >
                Убрать все расходы
              </button>
            </div>

            <div className="flex flex-wrap gap-x-4 text-sm text-secondary">
              <span>
                Расходы:{' '}
                <span className="text-expense font-medium">
                  -{formatMoney(includedExpense)}
                </span>
              </span>
              <span>
                Доходы:{' '}
                <span className="text-income font-medium">
                  +{formatMoney(includedIncome)}
                </span>
              </span>
            </div>

            <div className="border border-line rounded-lg overflow-hidden">
              <div className="max-h-[32rem] overflow-y-auto divide-y divide-line">
                {previewRows.map((row, i) => (
                  <div
                    key={i}
                    className={`px-3 py-2.5 text-sm space-y-1.5 ${excluded.has(i) ? 'opacity-40' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="checkbox"
                        checked={!excluded.has(i)}
                        onChange={() => toggleExcluded(i)}
                        className="w-4 h-4 shrink-0"
                        aria-label="Включить в импорт"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-primary truncate">{row.title || '—'}</p>
                        <p className="text-secondary text-xs">
                          {new Date(row.date).toLocaleDateString('ru-RU')}
                          {dupIdx.has(i) && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 text-[10px] font-medium">
                              похоже на дубль
                            </span>
                          )}
                          {internalIdx.has(i) && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-muted text-secondary text-[10px] font-medium">
                              свой счёт
                            </span>
                          )}
                          {autoIdx.has(i) && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-700 text-[10px] font-medium">
                              авто
                            </span>
                          )}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 ${row.type === 'income' ? 'text-income' : 'text-expense'}`}
                      >
                        {row.type === 'income' ? '+' : '-'}
                        {formatMoney(row.amount)}
                      </span>
                    </div>
                    <select
                      value={row.categoryId}
                      onChange={(e) => updateRowCategory(i, e.target.value)}
                      disabled={excluded.has(i)}
                      className="w-full px-2 py-1.5 text-xs border border-line rounded-md bg-surface text-primary outline-none"
                    >
                      {categories
                        .filter((c) => c.type === row.type)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.icon} {c.name}
                          </option>
                        ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <Button variant="secondary" fullWidth onClick={() => setStep('map')}>
                Назад
              </Button>
              <Button fullWidth isLoading={isProcessing} onClick={handleImport}>
                Импортировать {includedRows.length}
              </Button>
            </div>
          </Card>
        )}

        {step === 'done' && (
          <Card className="p-8 text-center space-y-4">
            <CheckCircle2 className="mx-auto text-income" size={48} />
            <p className="text-primary font-semibold">Готово!</p>
            <p className="text-secondary text-sm">
              Импортировано операций: {importedCount}
            </p>
            <Button fullWidth onClick={() => navigate('/transactions')}>
              К списку операций
            </Button>
          </Card>
        )}
      </div>
    </div>
  );
};
