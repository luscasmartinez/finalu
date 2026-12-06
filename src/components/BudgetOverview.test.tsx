import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import type { Expense } from '../types';
import { occurrences } from '../utils/analytics';
import { BudgetOverview } from './BudgetOverview';

const expense: Expense = {
  id: '1', userId: 'u', data: Timestamp.fromDate(new Date(2025, 0, 10)), valorTotal: 1200,
  parcelas: 1, valorParcela: 1200, categoria: 'Lazer', createdAt: Timestamp.now(), updatedAt: Timestamp.now(),
};

describe('resumo do planejamento', () => {
  it('apresenta risco e alertas personalizados quando o salário é insuficiente', () => {
    const html = renderToStaticMarkup(<BudgetOverview month="2025-01" salaries={[{ month: '2025-01', valorCentavos: 100000 }]} settings={{ limiteDespesas: 80, limiteCategoria: 30 }} items={occurrences([expense])} />);
    expect(html).toContain('Risco de faltar');
    expect(html).toContain('atingiram seu limite de 80%');
    expect(html).toContain('Lazer:');
  });
  it('não informa saldo quando o salário ainda não está vigente', () => {
    const html = renderToStaticMarkup(<BudgetOverview month="2024-12" salaries={[{ month: '2025-01', valorCentavos: 100000 }]} settings={null} items={[]} />);
    expect(html).toContain('Não há salário vigente neste mês');
    expect(html).not.toContain('Risco de faltar');
  });
});
