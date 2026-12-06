import { describe, expect, it } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import type { Expense, Salary } from '../types';
import { occurrences } from './analytics';
import { budgetForMonth, salaryForMonth, validPercentage } from './budget';

const salaries: Salary[] = [{ month: '2025-01', valorCentavos: 100_000 }, { month: '2025-04', valorCentavos: 150_000 }];
const purchase: Expense = {
  id: '1', userId: 'u', data: Timestamp.fromDate(new Date(2025, 0, 31)), valorTotal: 1200,
  parcelas: 3, valorParcela: 400, categoria: 'Alimentação', createdAt: Timestamp.now(), updatedAt: Timestamp.now(),
};

describe('salário e planejamento', () => {
  it('respeita o mês de vigência sem alterar meses anteriores', () => {
    expect(salaryForMonth(salaries, '2024-12')).toBeNull();
    expect(salaryForMonth(salaries, '2025-03')?.valorCentavos).toBe(100_000);
    expect(salaryForMonth(salaries, '2025-04')?.valorCentavos).toBe(150_000);
    expect(salaryForMonth(salaries, '2026-01')?.valorCentavos).toBe(150_000);
  });
  it('inclui parcelas previstas e compara com limites configurados', () => {
    const result = budgetForMonth(salaries, occurrences([purchase]), '2025-02', { limiteDespesas: 40, limiteCategoria: 40 });
    expect(result.expensesCents).toBe(40_000);
    expect(result.remainingCents).toBe(60_000);
    expect(result.expenseAlert).toBe(true);
    expect(result.highCategories.map((item) => item.name)).toEqual(['Alimentação']);
    const below = budgetForMonth(salaries, occurrences([purchase]), '2025-02', { limiteDespesas: 40.01, limiteCategoria: 40.01 });
    expect(below.expenseAlert).toBe(false);
    expect(below.highCategories).toHaveLength(0);
  });
  it('não presume salário ou limites e calcula saldo negativo em centavos', () => {
    const items = occurrences([{ ...purchase, valorTotal: 1200, parcelas: 1 }]);
    expect(budgetForMonth([], items, '2025-01', null).remainingCents).toBeNull();
    const budget = budgetForMonth(salaries, items, '2025-01', null);
    expect(budget.remainingCents).toBe(-20_000);
    expect(budget.expenseAlert).toBe(false);
    expect(budget.highCategories).toHaveLength(0);
    expect(validPercentage(0)).toBe(false);
    expect(validPercentage(100)).toBe(true);
    expect(validPercentage(100.01)).toBe(false);
  });
});
