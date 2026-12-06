import type { BudgetSettings, Salary } from '../types';
import { categoryTotals, monthKey, type Occurrence } from './analytics';

export const MAX_SALARY_CENTS = 100_000_000_000;
export const validMonth = (month: string) => /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month);
export const validPercentage = (value: number) => Number.isFinite(value) && value > 0 && value <= 100 && Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;

export function salaryForMonth(salaries: Salary[], month: string): Salary | null {
  return salaries.reduce<Salary | null>((latest, salary) =>
    salary.month <= month && (!latest || salary.month > latest.month) ? salary : latest, null);
}

export function budgetForMonth(salaries: Salary[], items: Occurrence[], month: string, settings: BudgetSettings | null) {
  const salary = salaryForMonth(salaries, month);
  const monthlyItems = items.filter((item) => monthKey(item.date) === month);
  const expensesCents = monthlyItems.reduce((sum, item) => sum + Math.round(item.amount * 100), 0);
  const categories = categoryTotals(monthlyItems);
  if (!salary) return { salary: null, expensesCents, remainingCents: null, spendingPercent: null, expenseAlert: false, highCategories: [] };
  const spendingPercent = expensesCents / salary.valorCentavos * 100;
  const reaches = (amountCents: number, limit: number) => amountCents * 10_000 >= salary.valorCentavos * Math.round(limit * 100);
  return {
    salary,
    expensesCents,
    remainingCents: salary.valorCentavos - expensesCents,
    spendingPercent,
    expenseAlert: settings ? reaches(expensesCents, settings.limiteDespesas) : false,
    highCategories: settings ? categories.filter((category) => reaches(Math.round(category.value * 100), settings.limiteCategoria)) : [],
  };
}
