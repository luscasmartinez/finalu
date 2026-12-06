import { describe, expect, it } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import type { Expense } from '../types';
import { dashboardPeriod, filterOccurrences, installmentTotals, isPotentialNubankDuplicate, monthKey, monthTotals, occurrences } from './analytics';
import { budgetForMonth } from './budget';
import { localDate } from './formatters';

const expense: Expense = {
  id: '1', userId: 'u', data: Timestamp.fromDate(new Date(2025, 0, 31)), valorTotal: 100,
  parcelas: 3, valorParcela: 100 / 3, categoria: 'Lazer', nomeLoja: 'Cinema',
  createdAt: Timestamp.now(), updatedAt: Timestamp.now(),
};
describe('parcelas e filtros', () => {
  it('distribui centavos e ajusta dias ao fim de cada mês', () => {
    const items = occurrences([expense]);
    expect(items.map((x) => x.amount)).toEqual([33.34, 33.33, 33.33]);
    expect(items.map((x) => x.date.getDate())).toEqual([31, 28, 31]);
    expect(Math.round(items.reduce((sum, item) => sum + item.amount, 0) * 100)).toBe(10000);
  });
  it('filtra as parcelas por período, categoria e loja', () => {
    const items = filterOccurrences(occurrences([expense]), { start: '2025-02-01', end: '2025-02-28', category: 'Lazer', store: 'CINE' });
    expect(items).toHaveLength(1);
    expect(monthTotals(items, new Date(2025, 2, 1), 2).map((m) => m.total)).toEqual([33.33, 0]);
  });
  it('estima parcelas anteriores e futuras a partir da parcela de referência', () => {
    const imported: Expense = { ...expense, data: Timestamp.fromDate(new Date(2025, 11, 2)), origem: 'nubank', parcelaReferencia: 2, parcelas: 6, valorTotal: 345.48, valorParcela: 57.58 };
    const items = occurrences([imported]);
    expect(items.map((item) => item.date.getMonth())).toEqual([10, 11, 0, 1, 2, 3]);
    expect(items.map((item) => item.amount)).toEqual([57.58, 57.58, 57.58, 57.58, 57.58, 57.58]);
    expect(installmentTotals(imported, new Date(2025, 11, 15))).toEqual({ paid: 57.58, due: 287.9 });
    expect(installmentTotals(imported, new Date(2026, 4, 1))).toEqual({ paid: 345.48, due: 0 });
  });
  it('abate estorno e exclui pagamento das despesas', () => {
    const negative: Expense = { ...expense, origem: 'nubank', parcelas: 1, valorTotal: 98, valorParcela: 98, tipoLancamento: 'estorno' };
    expect(occurrences([negative])[0].amount).toBe(-98);
    expect(occurrences([{ ...negative, tipoLancamento: 'pagamento' }])).toEqual([]);
  });
  it('inclui a parcela importada no mês futuro selecionado e no planejamento', () => {
    const imported: Expense = { ...expense, data: Timestamp.fromDate(new Date(2026, 10, 12)), origem: 'nubank', parcelaReferencia: 1, parcelas: 12, valorTotal: 745.32, valorParcela: 62.11 };
    const filters = { start: '2027-01-01', end: '2027-01-31', category: '', store: '' };
    const { reference, yearEnd } = dashboardPeriod(filters, new Date(2026, 11, 6));
    const items = occurrences([imported]);
    const filtered = filterOccurrences(items, filters);
    expect(monthKey(reference)).toBe('2027-01');
    expect(localDate(yearEnd)).toBe('2027-01-31');
    expect(filtered.filter((item) => monthKey(item.date) === monthKey(reference)).map((item) => item.amount)).toEqual([62.11]);
    expect(monthTotals(filtered, reference, 12).at(-1)?.total).toBe(62.11);
    expect(budgetForMonth([], items, monthKey(reference), null).expensesCents).toBe(6211);
  });
  it('mantém o mês atual por padrão e usa a data final quando não há inicial', () => {
    const now = new Date(2026, 11, 6);
    const filters = { start: '', end: '', category: '', store: '' };
    expect(dashboardPeriod(filters, now)).toEqual({ reference: now, yearEnd: now });
    const past = dashboardPeriod({ ...filters, end: '2026-02-20' }, now);
    expect(monthKey(past.reference)).toBe('2026-02');
    expect(localDate(past.yearEnd)).toBe('2026-02-28');
  });
  it('sinaliza parcelas da mesma compra mesmo com valores diferentes, sem confundir outras compras', () => {
    const imported: Expense = { ...expense, data: Timestamp.fromDate(new Date(2026, 10, 12)), origem: 'nubank', parcelaReferencia: 1, parcelas: 12, valorTotal: 745.32, valorParcela: 62.11 };
    const next = { data: new Date(2026, 11, 12), nomeLoja: 'cinema', valorTotal: 744.84, parcelas: 12, categoria: 'Lazer' as const, descricao: '', origem: 'nubank' as const, parcelaReferencia: 2 };
    expect(isPotentialNubankDuplicate(imported, next)).toBe(true);
    expect(isPotentialNubankDuplicate(imported, { ...next, data: new Date(2027, 0, 12) })).toBe(false);
    expect(isPotentialNubankDuplicate(imported, { ...next, nomeLoja: 'Outra loja' })).toBe(false);
    expect(isPotentialNubankDuplicate(imported, { ...next, parcelaReferencia: undefined })).toBe(false);
  });
});
