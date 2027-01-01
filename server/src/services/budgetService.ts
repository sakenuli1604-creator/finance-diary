import { prisma } from '../lib/prisma';
import {
  addDaysTz,
  startOfWeekTz,
  startOfMonthTz,
  startOfYearTz,
} from '../utils/timezone';
import { getUserTimezone } from '../utils/userTimezone';
import { getExchangeRates } from './exchangeRateService';
import { convertAmount } from '../utils/currency';


export interface CreateBudgetDTO {
  categoryId?: string;
  name: string;
  amount: number;
  period: 'daily' | 'weekly' | 'monthly' | 'yearly';
  rollover?: boolean;
}

export interface UpdateBudgetDTO {
  categoryId?: string | null;
  rollover?: boolean;
  name?: string;
  amount?: number;
  period?: 'daily' | 'weekly' | 'monthly' | 'yearly';
  isActive?: boolean;
}

// Границы периода бюджета в часовом поясе пользователя (неделя — с понедельника).
// offset: 0 — текущий период, -1 — прошлый
function getPeriodRange(period: string, tz: string, offset = 0): { start: Date; end: Date } {
  const now = new Date();

  if (period === 'daily') {
    return { start: addDaysTz(now, offset, tz), end: addDaysTz(now, offset + 1, tz) };
  }

  if (period === 'weekly') {
    return { start: startOfWeekTz(now, tz, offset), end: startOfWeekTz(now, tz, offset + 1) };
  }

  if (period === 'yearly') {
    return { start: startOfYearTz(now, tz, offset), end: startOfYearTz(now, tz, offset + 1) };
  }

  // monthly по умолчанию
  return { start: startOfMonthTz(now, tz, offset), end: startOfMonthTz(now, tz, offset + 1) };
}

class BudgetService {
  private async spentBetween(
    userId: string,
    budget: any,
    range: { start: Date; end: Date },
    rates: Record<string, number>
  ): Promise<number> {
    const where: any = {
      userId,
      type: 'expense',
      isDeleted: false,
      transactionDate: { gte: range.start, lt: range.end },
    };
    if (budget.categoryId) where.categoryId = budget.categoryId;

    const transactions = await prisma.transaction.findMany({
      where,
      include: { account: { select: { currency: true } } },
    });

    return transactions.reduce(
      (sum, t) => sum + convertAmount(Number(t.amount), t.currency, budget.currency, rates),
      0
    );
  }

  private async attachSpent(userId: string, budget: any, rates: Record<string, number>) {
    const tz = await getUserTimezone(userId);
    const current = getPeriodRange(budget.period, tz);
    const spent = await this.spentBetween(userId, budget, current, rates);
    const amount = Number(budget.amount);

    // Перенос остатка: только из предыдущего периода и только если бюджет тогда уже существовал.
    // Перерасход не переносится (следующий период не урезается)
    let carried = 0;
    if (budget.rollover && budget.createdAt < current.start) {
      const previous = getPeriodRange(budget.period, tz, -1);
      carried = Math.max(amount - (await this.spentBetween(userId, budget, previous, rates)), 0);
    }

    const limit = amount + carried;
    const percentage = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;

    return {
      ...budget,
      spent,
      carried,
      limit,
      percentage,
      remaining: Math.max(limit - spent, 0),
      isOverBudget: spent > limit,
      periodStart: current.start,
    };
  }

  async getAll(userId: string, activeOnly = true) {
    const where: any = { userId };
    if (activeOnly) where.isActive = true;

    const budgets = await prisma.budget.findMany({
      where,
      include: { category: true },
      orderBy: { createdAt: 'desc' },
    });

    const hasMixedCurrencies = budgets.length > 0; // курс нужен почти всегда — расходы могут быть в других валютах
    let rates: Record<string, number> = {};
    if (hasMixedCurrencies) {
      try {
        rates = (await getExchangeRates()).rates;
      } catch {
        // без курса — считаем без конвертации там, где валюты совпадают
      }
    }

    return Promise.all(budgets.map((b) => this.attachSpent(userId, b, rates)));
  }

  async getById(userId: string, id: string) {
    const budget = await prisma.budget.findFirst({
      where: { id, userId },
      include: { category: true },
    });
    if (!budget) {
      throw new Error('Budget not found');
    }

    let rates: Record<string, number> = {};
    try {
      rates = (await getExchangeRates()).rates;
    } catch {
      // без курса
    }

    return this.attachSpent(userId, budget, rates);
  }

  async create(userId: string, data: CreateBudgetDTO) {
    if (!data.name || !Number.isFinite(Number(data.amount)) || Number(data.amount) <= 0) {
      throw new Error('name and a positive amount are required');
    }

    if (data.categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: data.categoryId, OR: [{ userId }, { userId: null }] },
      });
      if (!category) {
        throw new Error('Category not found');
      }
    }

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { primaryCurrency: true } });

    return prisma.budget.create({
      data: {
        userId,
        categoryId: data.categoryId,
        name: data.name,
        amount: data.amount,
        currency: user?.primaryCurrency || '₸',
        period: data.period,
        rollover: data.rollover === true,
      },
      include: { category: true },
    });
  }

  async update(userId: string, id: string, data: UpdateBudgetDTO) {
    const existing = await prisma.budget.findFirst({ where: { id, userId } });
    if (!existing) {
      throw new Error('Budget not found');
    }

    if (data.amount !== undefined && (!Number.isFinite(Number(data.amount)) || Number(data.amount) <= 0)) {
      throw new Error('amount must be positive');
    }

    if (data.categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: data.categoryId, OR: [{ userId }, { userId: null }] },
      });
      if (!category) {
        throw new Error('Category not found');
      }
    }

    // только эти поля: чужой userId и прочее из тела запроса сюда не попадут
    const { name, amount, period, isActive, rollover, categoryId } = data;
    return prisma.budget.update({
      where: { id },
      data: {
        name,
        amount,
        period,
        isActive,
        rollover,
        ...(categoryId !== undefined ? { categoryId: categoryId || null } : {}),
      },
      include: { category: true },
    });
  }

  async delete(userId: string, id: string) {
    const existing = await prisma.budget.findFirst({ where: { id, userId } });
    if (!existing) {
      throw new Error('Budget not found');
    }
    await prisma.budget.delete({ where: { id } });
  }

  // Бюджеты, которые почти исчерпаны или превышены — для предупреждений/ленты событий
  async getAlerts(userId: string) {
    const budgets = await this.getAll(userId, true);
    return budgets
      .filter((b) => b.percentage >= 80)
      .map((b) => ({
        budgetId: b.id,
        budgetName: b.name,
        periodStart: b.periodStart,
        categoryName: b.category?.name,
        percentage: b.percentage,
        remaining: b.remaining,
        currency: b.currency,
        isOverBudget: b.isOverBudget,
        severity: b.isOverBudget ? 'critical' : b.percentage >= 90 ? 'warning' : 'info',
      }));
  }
}

export default new BudgetService();
