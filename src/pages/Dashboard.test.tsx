import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { Timestamp } from 'firebase/firestore';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Filters } from '../utils/analytics';

const state = vi.hoisted(() => ({ filters: { start: '', end: '', category: '', store: '' } as Filters }));

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return {
    ...actual,
    useState: <T,>(initial: T | (() => T)) => actual.useState(
      typeof initial === 'object' && initial !== null && 'start' in initial ? state.filters as T : initial,
    ),
  };
});
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { uid: 'u' }, profile: { nome: 'Lucas' }, admin: false }),
}));
vi.mock('../hooks/useExpenses', () => ({
  useExpenses: () => ({
    items: [{
      id: '1', userId: 'u', data: Timestamp.fromDate(new Date(2026, 10, 12)), nomeLoja: 'Loja',
      valorTotal: 745.32, parcelas: 12, valorParcela: 62.11, categoria: 'Outros', origem: 'nubank', parcelaReferencia: 1,
    }],
    loading: false, error: '',
  }),
}));
vi.mock('../hooks/useBudget', () => ({
  useBudget: () => ({ salaries: [], settings: null, loading: false, error: '' }),
}));
vi.mock('../components/ExpenseForm', () => ({ ExpenseForm: () => null }));

import { Dashboard } from './Dashboard';

describe('dashboard com parcelas futuras', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('mostra o mês selecionado e sua parcela prevista', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 6, 12));
    state.filters = { start: '2027-01-01', end: '2027-01-31', category: '', store: '' };
    const html = renderToStaticMarkup(<MemoryRouter><Dashboard /></MemoryRouter>);
    expect(html).toContain('janeiro de 2027');
    expect(html.match(/Gasto no mês[\s\S]*?<\/small>/)?.[0]).toContain('62,11');
    expect(html).toContain('Total do mês de referência');
    expect(html).toContain('Os valores futuros são previsões');
  });

  it('avisa quando a data inicial é posterior à data final', () => {
    state.filters = { start: '2027-01-01', end: '2026-12-31', category: '', store: '' };
    const html = renderToStaticMarkup(<MemoryRouter><Dashboard /></MemoryRouter>);
    expect(html).toContain('A data inicial deve ser anterior ou igual à data final');
    expect(html).not.toContain('Seu resumo');
  });
});
