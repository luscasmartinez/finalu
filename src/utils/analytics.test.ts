import { describe, expect, it } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import type { Expense } from '../types';
import { filterOccurrences, monthTotals, occurrences } from './analytics';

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
});
