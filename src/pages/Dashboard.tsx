import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, CalendarDays, CircleDollarSign, Plus, TrendingUp, Wallet, SlidersHorizontal } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { useExpenses } from '../hooks/useExpenses';
import { categoryTotals, dashboardPeriod, filterOccurrences, monthKey, monthTotals, occurrences, type Filters } from '../utils/analytics';
import { currency, dateBR, localDate } from '../utils/formatters';
import { CATEGORIES } from '../types';
import { Button, Empty, Field, Input, Modal, Select } from '../components/ui';
import { ExpenseForm } from '../components/ExpenseForm';
import { BudgetOverview } from '../components/BudgetOverview';
import { useBudget } from '../hooks/useBudget';

const colors = ['#486f62', '#a8c3a6', '#e3b46e', '#92aeb7', '#d99980', '#b6a2c6', '#d0d5ca'];
export function Dashboard() {
  const { user, profile, admin } = useAuth();
  const [params] = useSearchParams();
  const target = admin && params.get('uid') ? params.get('uid')! : user!.uid;
  const { items, loading, error } = useExpenses(target);
  const budget = useBudget(target);
  const [open, setOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<Filters>({ start: '', end: '', category: '', store: '' });
  const now = new Date();
  const invalidRange = !!filters.start && !!filters.end && filters.start > filters.end;
  const { reference, yearEnd } = dashboardPeriod(filters, now);
  const isCurrentMonth = monthKey(reference) === monthKey(now);
  const all = useMemo(() => occurrences(items), [items]);
  const filtered = useMemo(() => filterOccurrences(all, filters), [all, filters]);
  const thisMonth = filtered.filter((x) => monthKey(x.date) === monthKey(reference));
  const thisYear = filtered.filter((x) => x.date.getFullYear() === reference.getFullYear() && localDate(x.date) <= localDate(yearEnd));
  const sum = (arr: typeof filtered) => arr.reduce((total, x) => total + x.amount, 0);
  const currentTotal = sum(thisMonth);
  const yearTotal = sum(thisYear);
  const max = Math.max(0, ...thisMonth.map((x) => x.amount));
  const categories = categoryTotals(thisMonth).filter((category) => category.value > 0);
  const categorySum = categories.reduce((total, category) => total + category.value, 0);
  const months = monthTotals(filtered, reference, 12);
  const stores = [...thisMonth.reduce((map, item) => {
    const name = item.expense.nomeLoja?.trim() || 'Sem loja';
    map.set(name, (map.get(name) || 0) + item.amount);
    return map;
  }, new Map<string, number>())].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 5);
  const recent = filtered.filter((x) => localDate(x.date) <= localDate(now)).sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 5);
  const stats = [
    { label: 'Gasto no mês', value: currentTotal, icon: Wallet, hint: isCurrentMonth ? 'Total do mês atual' : 'Total do mês de referência', tone: 'green' },
    { label: 'Gasto no ano', value: yearTotal, icon: CircleDollarSign, hint: isCurrentMonth ? `Acumulado em ${reference.getFullYear()}` : 'Acumulado até o mês de referência', tone: 'sand' },
    { label: 'Média mensal', value: yearTotal / (reference.getMonth() + 1), icon: TrendingUp, hint: 'Média dos meses deste ano', tone: 'blue' },
    { label: 'Maior gasto', value: max, icon: ArrowUpRight, hint: 'Maior parcela neste mês', tone: 'peach' },
  ];
  return <>
    <div className="page-heading"><div><div className="breadcrumb">FINANÇAS <span>/</span> VISÃO GERAL</div><h1>{target === user?.uid ? `Olá, ${profile?.nome.split(' ')[0]}!` : 'Visão do usuário'} <span className="wave">✳</span></h1><p>Aqui está um resumo de como anda a sua vida financeira.</p></div><div className="heading-actions"><Button variant="secondary" onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal size={16} /> Filtros</Button><Button onClick={() => setOpen(true)}><Plus size={18} /> Novo gasto</Button></div></div>
    {target !== user?.uid && <div className="notice mb-5">Você está visualizando os dados de outro usuário. <Link className="text-link" to="/">Voltar à minha visão</Link></div>}
    {showFilters && <div className="panel filter-panel"><Field label="De"><Input type="date" value={filters.start} onChange={(e) => setFilters({ ...filters, start: e.target.value })} /></Field><Field label="Até"><Input type="date" value={filters.end} onChange={(e) => setFilters({ ...filters, end: e.target.value })} /></Field><Field label="Categoria"><Select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}><option value="">Todas</option>{CATEGORIES.map((x) => <option key={x}>{x}</option>)}</Select></Field><Field label="Loja"><Input placeholder="Buscar loja" value={filters.store} onChange={(e) => setFilters({ ...filters, store: e.target.value })} /></Field><Button variant="ghost" onClick={() => setFilters({ start: '', end: '', category: '', store: '' })}>Limpar</Button></div>}
    {invalidRange && <div className="error-box mb-5" role="alert">A data inicial deve ser anterior ou igual à data final. Corrija o período nos filtros.</div>}
    {error && <div className="error-box">{error}</div>}
    {loading ? <div className="panel p-8 text-muted">Carregando seus dados...</div> : !invalidRange && <>
      <div className="section-intro"><div><h2>Seu resumo</h2><p>{filters.start || filters.end ? 'Mês de referência: início do período, ou fim quando não houver início.' : 'Uma visão rápida das suas finanças'}</p></div><span className="date-pill"><CalendarDays size={15} /> {reference.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</span></div>
      {monthKey(reference) > monthKey(now) && <div className="notice mb-5">Os valores futuros são previsões baseadas nos gastos e parcelas já registrados.</div>}
      <div className="stats-grid">{stats.map(({ label, value, icon: Icon, hint, tone }) => <div className="stat-card" key={label}><div className="stat-top"><span>{label}</span><div className={`stat-icon ${tone}`}><Icon size={18} /></div></div><strong>{currency(value)}</strong><small>{hint}</small></div>)}</div>
      {budget.error ? <div className="error-box mt-4" role="alert">Não foi possível carregar o salário e os limites: {budget.error}</div> : budget.loading ? <div className="panel mt-4 p-6 text-muted">Carregando planejamento...</div> : !error && <div className="mt-4"><BudgetOverview salaries={budget.salaries} settings={budget.settings} items={all} month={monthKey(reference)} settingsLink={target === user?.uid ? '/salario' : `/salario?uid=${encodeURIComponent(target)}`} /></div>}
      <div className="dashboard-grid">
        <section className="panel chart-panel"><div className="panel-heading"><div><h2>Evolução de gastos</h2><p>Seu comportamento ao longo do tempo</p></div><span className="chart-period">Últimos 12 meses</span></div>
          <div className="chart-large"><ResponsiveContainer width="100%" height="100%"><AreaChart data={months} margin={{ top: 10, right: 4, left: -20, bottom: 0 }}><defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#83ae99" stopOpacity={0.35} /><stop offset="95%" stopColor="#83ae99" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#edf0eb" strokeDasharray="3 3" /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8a958c' }} /><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8a958c' }} tickFormatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v)} /><Tooltip formatter={(value: number) => currency(value)} labelFormatter={(_, payload) => payload?.[0]?.payload?.key || ''} /><Area type="monotone" dataKey="total" name="Gasto" stroke="#527b68" strokeWidth={2.5} fill="url(#area)" /></AreaChart></ResponsiveContainer></div>
        </section>
        <section className="panel chart-panel"><div className="panel-heading"><div><h2>Por categoria</h2><p>Distribuição neste mês</p></div></div>
          {categories.length ? <><div className="donut-wrap"><ResponsiveContainer width="100%" height={185}><PieChart><Pie data={categories} dataKey="value" nameKey="name" innerRadius={58} outerRadius={78} paddingAngle={3} stroke="none">{categories.map((entry, i) => <Cell key={entry.name} fill={colors[i % colors.length]} />)}</Pie><Tooltip formatter={(value: number) => currency(value)} /></PieChart></ResponsiveContainer><div className="donut-center"><small>TOTAL DO MÊS</small><strong>{currency(currentTotal)}</strong></div></div><div className="legend">{categories.slice(0, 5).map((item, i) => <div key={item.name}><span><i style={{ backgroundColor: colors[i % colors.length] }} />{item.name}</span><strong>{Math.round(item.value / categorySum * 100)}%</strong></div>)}</div>{categorySum !== currentTotal && <p className="text-xs text-muted mt-2">O gráfico considera apenas categorias com saldo positivo; o total inclui estornos.</p>}</> : <Empty title="Sem categorias positivas" text="O total inclui eventuais estornos." />}
        </section>
      </div>
      <div className="dashboard-grid bottom-grid"><section className="panel"><div className="panel-heading padded"><div><h2>Gastos recentes</h2><p>Suas últimas movimentações</p></div><Link to={target === user?.uid ? '/gastos' : `/gastos?uid=${encodeURIComponent(target)}`} className="text-link small-link">Ver todos <ArrowRight size={15} /></Link></div>
        {recent.length ? <div className="transaction-list">{recent.map(({ expense, date, amount }, i) => <div className="transaction" key={`${expense.id}-${i}`}><div className="transaction-icon"><ArrowDownLeft size={17} /></div><div className="transaction-name"><strong>{expense.nomeLoja || expense.categoria}</strong><span>{expense.tipoLancamento === 'estorno' ? 'Possível estorno · ' : ''}{expense.categoria} · {dateBR(date)}</span></div><strong className="transaction-amount">{amount < 0 ? '+ ' : '− '}{currency(Math.abs(amount))}</strong></div>)}</div> : <Empty title="Nenhuma movimentação" text="Seus gastos recentes aparecerão aqui." />}
      </section><section className="panel chart-panel"><div className="panel-heading"><div><h2>Principais lojas</h2><p>Onde você mais gastou neste mês</p></div></div>{stores.length ? <div className="chart-stores"><ResponsiveContainer width="100%" height="100%"><BarChart data={stores} layout="vertical" margin={{ left: 10, right: 20 }}><XAxis type="number" hide /><YAxis type="category" dataKey="name" width={95} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#637168' }} /><Tooltip formatter={(value: number) => currency(value)} /><Bar dataKey="value" name="Gasto" fill="#87a997" radius={[0, 5, 5, 0]} barSize={14} /></BarChart></ResponsiveContainer></div> : <Empty title="Sem lojas por enquanto" text="Acompanhe aqui seus principais gastos." />}</section></div>
    </>}
    <Modal open={open} onOpenChange={setOpen} title="Adicionar gasto" description="Registre uma nova despesa."><ExpenseForm userId={target} onDone={() => setOpen(false)} /></Modal>
  </>;
}
