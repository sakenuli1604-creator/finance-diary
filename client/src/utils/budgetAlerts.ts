export interface BudgetAlert {
  budgetId: string;
  budgetName: string;
  percentage: number;
  isOverBudget: boolean;
  periodStart: string;
}

// Какие из предупреждений ещё не показывались: каждый порог (80% и 100%) — один раз за период бюджета
export const pickNewAlerts = (alerts: BudgetAlert[], shown: string[]) => {
  const fresh: { text: string; key: string }[] = [];
  for (const a of alerts) {
    const threshold = a.isOverBudget || a.percentage >= 100 ? 100 : a.percentage >= 80 ? 80 : 0;
    if (!threshold) continue;
    const key = `${a.budgetId}:${threshold}:${a.periodStart}`;
    if (shown.includes(key)) continue;
    fresh.push({
      key,
      text:
        threshold === 100
          ? `🚨 «${a.budgetName}»: лимит израсходован`
          : `⚠️ «${a.budgetName}»: израсходовано ${Math.round(a.percentage)}%`,
    });
  }
  return fresh;
};
