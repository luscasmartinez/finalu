import type { Expense, ExpenseInput } from '../types';

export interface Occurrence { expense: Expense; date: Date; amount: number }
export interface Filters { start: string; end: string; category: string; store: string }
export const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

export function dashboardPeriod(filters: Filters, now: Date) {
  const selected = filters.start || filters.end;
  const reference = selected ? new Date(Number(selected.slice(0, 4)), Number(selected.slice(5, 7)) - 1, 1, 12) : now;
  const yearEnd = monthKey(reference) === monthKey(now)
    ? now
    : new Date(reference.getFullYear(), reference.getMonth() + 1, 0, 12);
  return { reference, yearEnd };
}

// Each purchase stays editable as one document; cents are distributed across its installments.
export function occurrences(expenses: Expense[]): Occurrence[] {
  return expenses.flatMap((expense) => {
    if (expense.tipoLancamento === 'pagamento') return [];
    const date = expense.data.toDate();
    const cents = Math.round(expense.valorTotal * 100);
    const base = Math.floor(cents / expense.parcelas);
    const remainder = cents % expense.parcelas;
    return Array.from({ length: expense.parcelas }, (_, index) => {
      const first = new Date(date.getFullYear(), date.getMonth() + index - ((expense.parcelaReferencia ?? 1) - 1), 1, 12);
      const day = Math.min(date.getDate(), new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate());
      return { expense, date: new Date(first.getFullYear(), first.getMonth(), day, 12), amount: (expense.tipoLancamento === 'estorno' ? -1 : 1) * (base + (index < remainder ? 1 : 0)) / 100 };
    });
  });
}
export function isPotentialNubankDuplicate(expense: Expense, input: ExpenseInput): boolean {
  if (expense.origem !== 'nubank' ||
    (expense.nomeLoja || '').toLocaleLowerCase('pt-BR') !== input.nomeLoja.toLocaleLowerCase('pt-BR') ||
    expense.parcelas !== input.parcelas || (!!expense.tipoLancamento !== !!input.tipoLancamento)) return false;
  if (input.parcelaReferencia === undefined && Math.round(expense.valorTotal * 100) !== Math.round(input.valorTotal * 100)) return false;
  return expense.tipoLancamento === 'pagamento'
    ? monthKey(expense.data.toDate()) === monthKey(input.data)
    : occurrences([expense]).some((item, index) => monthKey(item.date) === monthKey(input.data) &&
      (input.parcelaReferencia === undefined || index + 1 === input.parcelaReferencia));
}
export function installmentTotals(expense: Expense, now: Date) {
  const items = occurrences([expense]);
  const current = monthKey(now);
  return {
    paid: items.filter((item) => monthKey(item.date) < current).reduce((sum, item) => sum + Math.round(item.amount * 100), 0) / 100,
    due: items.filter((item) => monthKey(item.date) >= current).reduce((sum, item) => sum + Math.round(item.amount * 100), 0) / 100,
  };
}
export function filterOccurrences(items: Occurrence[], filters: Filters): Occurrence[] {
  return items.filter(({ expense, date }) => {
    const day = `${monthKey(date)}-${String(date.getDate()).padStart(2, '0')}`;
    return (!filters.start || day >= filters.start) && (!filters.end || day <= filters.end) &&
      (!filters.category || expense.categoria === filters.category) &&
      (!filters.store || (expense.nomeLoja || '').toLocaleLowerCase('pt-BR').includes(filters.store.toLocaleLowerCase('pt-BR')));
  });
}
export function monthTotals(items: Occurrence[], now: Date, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - count + i + 1, 1);
    const key = monthKey(date);
    return { key, label: date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''), total: items.filter((x) => monthKey(x.date) === key).reduce((sum, x) => sum + x.amount, 0) };
  });
}
export function categoryTotals(items: Occurrence[]) {
  const totals = new Map<string, number>();
  items.forEach((x) => totals.set(x.expense.categoria, (totals.get(x.expense.categoria) || 0) + x.amount));
  return [...totals].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}
