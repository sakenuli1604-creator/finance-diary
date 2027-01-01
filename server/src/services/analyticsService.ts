import { prisma } from '../lib/prisma';
import { getExchangeRates } from './exchangeRateService';
import { convertAmount } from '../utils/currency';
import {
  addDaysTz,
  dateKeyTz,
  monthKeyTz,
  startOfDayTz,
  startOfMonthTz,
  startOfWeekTz,
} from '../utils/timezone';
import { getUserTimezone } from '../utils/userTimezone';


// excludeTagIds — конкретные проектные теги, которые пользователь сейчас решил скрыть из "обычной" аналитики
// (не все проектные теги разом — только выбранные).
function hasExcludedTag(t: { tags?: Array<{ tag: { id: string } }> }, excludeTagIds: Set<string>) {
  return !!t.tags?.some((tt) => excludeTagIds.has(tt.tag.id));
}

function filterExcluded<T extends { tags?: Array<{ tag: { id: string } }> }>(
  transactions: T[],
  excludeTagIds: string[]
): T[] {
  if (excludeTagIds.length === 0) return transactions;
  const set = new Set(excludeTagIds);
  return transactions.filter((t) => !hasExcludedTag(t, set));
}

// Категории с галочкой «не учитывать в статистике» (долги и т.п.) в аналитику не попадают.
// Остальные разделы (главная, бюджеты, список операций, балансы счетов) считаются как раньше.
const COUNTED = { category: { excludeFromStats: false } };

class AnalyticsService {
  async getSummary(userId: string, dateFrom?: Date, dateTo?: Date, excludeTagIds: string[] = []) {
    const where: any = { userId, isDeleted: false, ...COUNTED };

    if (dateFrom || dateTo) {
      where.transactionDate = {};
      if (dateFrom) where.transactionDate.gte = dateFrom;
      if (dateTo) where.transactionDate.lte = dateTo;
    }

    const [user, transactionsRaw, accounts] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { primaryCurrency: true } }),
      prisma.transaction.findMany({
        where,
        include: {
          category: true,
          account: { select: { currency: true } },
          tags: { include: { tag: true } },
        },
      }),
      prisma.account.findMany({
        where: { userId, isActive: true },
        select: { balance: true, currency: true },
      }),
    ]);

    const transactions = filterExcluded(transactionsRaw, excludeTagIds);

    const primaryCurrency = user?.primaryCurrency || '₸';
    const hasMixedCurrencies =
      transactions.some((t) => t.currency && t.currency !== primaryCurrency) ||
      accounts.some((acc) => acc.currency !== primaryCurrency);

    let rates: Record<string, number> = {};
    if (hasMixedCurrencies) {
      try {
        rates = (await getExchangeRates()).rates;
      } catch {
        // без курса — считаем без конвертации
      }
    }

    const income = transactions
      .filter((t) => t.type === 'income')
      .reduce(
        (sum, t) =>
          sum + convertAmount(Number(t.amount), t.currency || primaryCurrency, primaryCurrency, rates),
        0
      );

    const expense = transactions
      .filter((t) => t.type === 'expense')
      .reduce(
        (sum, t) =>
          sum + convertAmount(Number(t.amount), t.currency || primaryCurrency, primaryCurrency, rates),
        0
      );

    const savings = income - expense;

    // Баланс всех активных счетов, сконвертированный в основную валюту
    const balance = accounts.reduce(
      (sum, acc) => sum + convertAmount(Number(acc.balance), acc.currency, primaryCurrency, rates),
      0
    );

    return {
      totalIncome: income,
      totalExpense: expense,
      savings,
      balance,
      transactionCount: transactions.length,
      currency: primaryCurrency,
    };
  }

  async getByCategory(userId: string, dateFrom?: Date, dateTo?: Date, excludeTagIds: string[] = []) {
    const where: any = { userId, isDeleted: false, ...COUNTED };

    if (dateFrom || dateTo) {
      where.transactionDate = {};
      if (dateFrom) where.transactionDate.gte = dateFrom;
      if (dateTo) where.transactionDate.lte = dateTo;
    }

    const [user, transactionsRaw] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { primaryCurrency: true } }),
      prisma.transaction.findMany({
        where,
        include: {
          category: true,
          account: { select: { currency: true } },
          tags: { include: { tag: true } },
        },
      }),
    ]);

    const transactions = filterExcluded(transactionsRaw, excludeTagIds);

    const primaryCurrency = user?.primaryCurrency || '₸';
    const hasMixedCurrencies = transactions.some(
      (t) => t.currency && t.currency !== primaryCurrency
    );

    let rates: Record<string, number> = {};
    if (hasMixedCurrencies) {
      try {
        rates = (await getExchangeRates()).rates;
      } catch {
        // без курса — считаем без конвертации
      }
    }

    // Группируем по категориям
    const categoryMap = new Map();

    transactions.forEach((t) => {
      const categoryId = t.categoryId;
      if (!categoryMap.has(categoryId)) {
        categoryMap.set(categoryId, {
          categoryId,
          categoryName: t.category.name,
          categoryIcon: t.category.icon,
          categoryColor: t.category.color,
          type: t.type,
          total: 0,
          count: 0,
        });
      }

      const cat = categoryMap.get(categoryId);
      cat.total += convertAmount(Number(t.amount), t.currency || primaryCurrency, primaryCurrency, rates);
      cat.count += 1;
    });

    const result = Array.from(categoryMap.values());

    // Добавляем процент
    const totalExpense = result
      .filter((c) => c.type === 'expense')
      .reduce((sum, c) => sum + c.total, 0);

    const totalIncome = result
      .filter((c) => c.type === 'income')
      .reduce((sum, c) => sum + c.total, 0);

    result.forEach((c) => {
      const base = c.type === 'expense' ? totalExpense : totalIncome;
      c.percentage = base > 0 ? (c.total / base) * 100 : 0;
    });

    return result.sort((a, b) => b.total - a.total);
  }

  async getTrends(
    userId: string,
    dateFrom: Date,
    dateTo: Date,
    groupBy: 'day' | 'week' | 'month' = 'day',
    excludeTagIds: string[] = []
  ) {
    const [timezone, user, transactionsRaw] = await Promise.all([
      getUserTimezone(userId),
      prisma.user.findUnique({ where: { id: userId }, select: { primaryCurrency: true } }),
      prisma.transaction.findMany({
        where: {
          userId,
          isDeleted: false,
          ...COUNTED,
          transactionDate: {
            gte: dateFrom,
            lte: dateTo,
          },
        },
        include: {
          account: { select: { currency: true } },
          tags: { include: { tag: true } },
        },
        orderBy: {
          transactionDate: 'asc',
        },
      }),
    ]);

    const transactions = filterExcluded(transactionsRaw, excludeTagIds);

    const primaryCurrency = user?.primaryCurrency || '₸';
    const hasMixedCurrencies = transactions.some(
      (t) => t.currency && t.currency !== primaryCurrency
    );

    let rates: Record<string, number> = {};
    if (hasMixedCurrencies) {
      try {
        rates = (await getExchangeRates()).rates;
      } catch {
        // без курса — считаем без конвертации
      }
    }

    // Ключ бакета по той же схеме, что и группировка транзакций ниже (недели — с понедельника).
    // Все границы считаются в часовом поясе пользователя, а не сервера (на Railway/GitHub Actions это UTC).
    const bucketKey = (date: Date): string => {
      if (groupBy === 'day') {
        return dateKeyTz(date, timezone);
      } else if (groupBy === 'week') {
        return dateKeyTz(startOfWeekTz(date, timezone), timezone);
      }
      return monthKeyTz(date, timezone);
    };

    // Группируем по датам
    const trendMap = new Map();

    // Заранее создаём все бакеты периода (даже без операций — будут нулевыми),
    // чтобы график всегда показывал ровные интервалы (напр. 4-5 недель на месяц), а не только те точки, где были траты
    let bucketDate =
      groupBy === 'day'
        ? startOfDayTz(dateFrom, timezone)
        : groupBy === 'week'
          ? startOfWeekTz(dateFrom, timezone)
          : startOfMonthTz(dateFrom, timezone);
    while (bucketDate <= dateTo) {
      const key = bucketKey(bucketDate);
      if (!trendMap.has(key)) {
        trendMap.set(key, { date: key, income: 0, expense: 0 });
      }
      if (groupBy === 'day') {
        bucketDate = addDaysTz(bucketDate, 1, timezone);
      } else if (groupBy === 'week') {
        bucketDate = addDaysTz(bucketDate, 7, timezone);
      } else {
        bucketDate = startOfMonthTz(bucketDate, timezone, 1);
      }
    }
    // и последний бакет, куда попадает сам dateTo (на случай если шаг его перескочил)
    const lastKey = bucketKey(dateTo);
    if (!trendMap.has(lastKey)) {
      trendMap.set(lastKey, { date: lastKey, income: 0, expense: 0 });
    }

    transactions.forEach((t) => {
      const date = new Date(t.transactionDate);
      const dateKey = bucketKey(date);

      if (!trendMap.has(dateKey)) {
        trendMap.set(dateKey, {
          date: dateKey,
          income: 0,
          expense: 0,
        });
      }

      const trend = trendMap.get(dateKey);
      const converted = convertAmount(Number(t.amount), t.currency || primaryCurrency, primaryCurrency, rates);
      if (t.type === 'income') {
        trend.income += converted;
      } else {
        trend.expense += converted;
      }
    });

    return Array.from(trendMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
  }

  async getTopExpenses(
    userId: string,
    dateFrom?: Date,
    dateTo?: Date,
    limit = 10,
    excludeTagIds: string[] = [],
    type: 'expense' | 'income' = 'expense'
  ) {
    const where: any = {
      userId,
      type,
      isDeleted: false,
      ...COUNTED,
    };

    if (dateFrom || dateTo) {
      where.transactionDate = {};
      if (dateFrom) where.transactionDate.gte = dateFrom;
      if (dateTo) where.transactionDate.lte = dateTo;
    }

    const expenses = await prisma.transaction.findMany({
      where,
      include: {
        category: true,
        account: true,
        tags: { include: { tag: true } },
      },
      orderBy: [
        { amount: 'desc' },
        { transactionDate: 'desc' },
        { id: 'desc' },
      ],
      // берём с запасом, чтобы после фильтрации проектных остался нужный limit
      take: excludeTagIds.length > 0 ? limit * 3 + 10 : limit,
    });

    const filtered = filterExcluded(expenses, excludeTagIds);
    return filtered.slice(0, limit);
  }

  // Разбивка расходов по тегам — сколько ушло на каждый тег.
  // wantProject=true — только проектные теги (напр. сборка сервера), false — только обычные (напр. "Гардероб")
  async getTagsBreakdown(userId: string, dateFrom: Date | undefined, dateTo: Date | undefined, wantProject: boolean) {
    const where: any = {
      userId,
      type: 'expense',
      isDeleted: false,
      ...COUNTED,
    };

    if (dateFrom || dateTo) {
      where.transactionDate = {};
      if (dateFrom) where.transactionDate.gte = dateFrom;
      if (dateTo) where.transactionDate.lte = dateTo;
    }

    const [user, transactions] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { primaryCurrency: true } }),
      prisma.transaction.findMany({
        where,
        include: {
          account: { select: { currency: true } },
          tags: { include: { tag: true } },
        },
      }),
    ]);

    const primaryCurrency = user?.primaryCurrency || '₸';
    const hasMixedCurrencies = transactions.some((t) => t.currency && t.currency !== primaryCurrency);

    let rates: Record<string, number> = {};
    if (hasMixedCurrencies) {
      try {
        rates = (await getExchangeRates()).rates;
      } catch {
        // без курса — считаем без конвертации
      }
    }

    const tagMap = new Map<string, { tagId: string; name: string; color: string; total: number; count: number }>();

    transactions.forEach((t) => {
      const matchingTags = t.tags.filter((tt) => tt.tag.isProject === wantProject);
      if (matchingTags.length === 0) return;

      const amount = convertAmount(Number(t.amount), t.currency || primaryCurrency, primaryCurrency, rates);

      matchingTags.forEach((tt) => {
        if (!tagMap.has(tt.tag.id)) {
          tagMap.set(tt.tag.id, { tagId: tt.tag.id, name: tt.tag.name, color: tt.tag.color, total: 0, count: 0 });
        }
        const entry = tagMap.get(tt.tag.id)!;
        entry.total += amount;
        entry.count += 1;
      });
    });

    return Array.from(tagMap.values()).sort((a, b) => b.total - a.total);
  }

  async getProjectsBreakdown(userId: string, dateFrom?: Date, dateTo?: Date) {
    return this.getTagsBreakdown(userId, dateFrom, dateTo, true);
  }

  async getRegularTagsBreakdown(userId: string, dateFrom?: Date, dateTo?: Date) {
    return this.getTagsBreakdown(userId, dateFrom, dateTo, false);
  }

  async getExpensiveDays(userId: string, dateFrom?: Date, dateTo?: Date, limit = 5) {
    const where: any = {
      userId,
      type: 'expense',
      isDeleted: false,
      ...COUNTED,
    };

    if (dateFrom || dateTo) {
      where.transactionDate = {};
      if (dateFrom) where.transactionDate.gte = dateFrom;
      if (dateTo) where.transactionDate.lte = dateTo;
    }

    const [timezone, expenses] = await Promise.all([
      getUserTimezone(userId),
      prisma.transaction.findMany({
        where,
      }),
    ]);

    // Группируем по дням в часовом поясе пользователя
    const dayMap = new Map();

    expenses.forEach((t) => {
      const dateKey = dateKeyTz(new Date(t.transactionDate), timezone);

      if (!dayMap.has(dateKey)) {
        dayMap.set(dateKey, {
          date: dateKey,
          total: 0,
          count: 0,
        });
      }

      const day = dayMap.get(dateKey);
      day.total += Number(t.amount);
      day.count += 1;
    });

    return Array.from(dayMap.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, limit);
  }

  async getAccountsBreakdown(userId: string) {
    const accounts = await prisma.account.findMany({
      where: {
        userId,
        isActive: true,
      },
    });

    const total = accounts.reduce((sum, acc) => sum + Number(acc.balance), 0);

    return accounts.map((acc) => ({
      accountId: acc.id,
      accountName: acc.name,
      balance: Number(acc.balance),
      percentage: total > 0 ? (Number(acc.balance) / total) * 100 : 0,
      icon: acc.icon,
      color: acc.color,
    }));
  }

  async getRatingStats(userId: string) {
    const ratedTransactions = await prisma.transaction.findMany({
      where: {
        userId,
        type: 'expense',
        isDeleted: false,
        ...COUNTED,
        rating: {
          not: null,
        },
      },
    });

    const total = ratedTransactions.length;
    const successful = ratedTransactions.filter((t) => t.rating! >= 4).length;
    const regretted = ratedTransactions.filter((t) => t.rating! <= 2).length;

    return {
      total,
      successful,
      regretted,
      successRate: total > 0 ? (successful / total) * 100 : 0,
      regretRate: total > 0 ? (regretted / total) * 100 : 0,
    };
  }

  async getPendingReviews(userId: string) {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const pending = await prisma.transaction.findMany({
      where: {
        userId,
        type: 'expense',
        isDeleted: false,
        ...COUNTED,
        rating: null,
        transactionDate: {
          lte: sevenDaysAgo,
        },
      },
      include: {
        category: true,
        account: true,
      },
      orderBy: {
        transactionDate: 'desc',
      },
      take: 20,
    });

    return pending;
  }

  async getRegrettedPurchases(userId: string) {
    const regretted = await prisma.transaction.findMany({
      where: {
        userId,
        type: 'expense',
        isDeleted: false,
        ...COUNTED,
        rating: {
          lte: 2,
        },
      },
      include: {
        category: true,
        account: true,
      },
      orderBy: {
        ratingDate: 'desc',
      },
    });

    return regretted;
  }
}

export default new AnalyticsService();
