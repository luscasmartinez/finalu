import { AlertTriangle, ArrowRight, CircleDollarSign, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { BudgetSettings, Salary } from '../types';
import type { Occurrence } from '../utils/analytics';
import { budgetForMonth } from '../utils/budget';
import { currency } from '../utils/formatters';

export function BudgetOverview({ salaries, settings, items, month, settingsLink }: {
  salaries: Salary[];
  settings: BudgetSettings | null;
  items: Occurrence[];
  month: string;
  settingsLink?: string;
}) {
  const budget = budgetForMonth(salaries, items, month, settings);
  const percentage = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  return <section className="panel budget-overview">
    <div className="panel-heading"><div><h2>Planejamento do mês</h2><p>Salário líquido e despesas previstas para o mês completo</p></div>{settingsLink && <Link className="text-link small-link" to={settingsLink}>Configurar <ArrowRight size={15} /></Link>}</div>
    <div className="budget-stats">
      <div><span><CircleDollarSign size={16} /> Salário líquido</span><strong>{budget.salary ? currency(budget.salary.valorCentavos / 100) : 'Não informado'}</strong></div>
      <div><span><Wallet size={16} /> Despesas previstas</span><strong>{currency(budget.expensesCents / 100)}</strong></div>
      <div><span><ArrowRight size={16} /> Saldo previsto</span><strong className={budget.remainingCents !== null && budget.remainingCents < 0 ? 'text-red-700' : ''}>{budget.remainingCents !== null ? currency(budget.remainingCents / 100) : '—'}</strong></div>
    </div>
    {!budget.salary ? <p className="budget-info">Não há salário vigente neste mês. Cadastre um valor para calcular o saldo e os alertas.</p> : <>
      <p className="budget-info">{percentage(budget.spendingPercent!)}% do salário comprometido. Inclui gastos registrados e parcelas previstas, mas não despesas futuras ainda não registradas ou outras receitas.</p>
      {!settings && <p className="budget-info">Configure seus limites percentuais para receber alertas de gastos elevados.</p>}
      {budget.remainingCents !== null && budget.remainingCents <= 0 && <div className="budget-alert danger" role="status"><AlertTriangle size={18} /><span>{budget.remainingCents < 0 ? `Risco de faltar ${currency(-budget.remainingCents / 100)} neste mês: as despesas previstas superam o salário.` : 'O salário está totalmente comprometido: o saldo previsto é zero.'}</span></div>}
      {budget.expenseAlert && <div className="budget-alert" role="status"><AlertTriangle size={18} /><span>As despesas representam {percentage(budget.spendingPercent!)}% do salário e atingiram seu limite de {percentage(settings!.limiteDespesas)}%.</span></div>}
      {budget.highCategories.map((category) => <div className="budget-alert" role="status" key={category.name}><AlertTriangle size={18} /><span>{category.name}: {currency(category.value)} ({percentage(category.value * 10000 / budget.salary!.valorCentavos)}% do salário), atingindo seu limite de {percentage(settings!.limiteCategoria)}% por categoria.</span></div>)}
    </>}
  </section>;
}
