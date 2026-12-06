import { Lightbulb, Sparkles, TrendingUp } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useExpenses } from '../hooks/useExpenses';
import { categoryTotals, monthKey, monthTotals, occurrences } from '../utils/analytics';
import { currency } from '../utils/formatters';
import { Empty } from '../components/ui';

export function Savings() {
  const { user } = useAuth();
  const { items, loading, error } = useExpenses(user?.uid);
  const all = occurrences(items);
  const now = new Date();
  const currentKey = monthKey(now);
  const previousKey = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const current = categoryTotals(all.filter((x) => monthKey(x.date) === currentKey));
  const previous = categoryTotals(all.filter((x) => monthKey(x.date) === previousKey));
  const growth = current.map((x) => {
    const before = previous.find((y) => y.name === x.name)?.value || 0;
    return { ...x, before, difference: x.value - before, percent: before > 0 ? (x.value - before) / before * 100 : null };
  }).filter((x) => x.value > 0 && x.difference > 0).sort((a, b) => b.difference - a.difference).slice(0, 3);
  const months = monthTotals(all, now, 4);
  const average = months.slice(0, 3).reduce((a, x) => a + x.total, 0) / 3;
  const total = months[3].total;
  const biggest = current.find((category) => category.value > 0);
  return <><div className="page-heading"><div><div className="breadcrumb">FINANÇAS <span>/</span> ANÁLISE DE ECONOMIA</div><h1>Boas escolhas começam aqui<span className="wave"> ✳</span></h1><p>Pequenos ajustes podem fazer uma grande diferença no futuro.</p></div></div>
    {error && <div className="error-box mb-5">{error}</div>}{loading ? <div className="panel p-6">Carregando análise...</div> : !items.length ? <div className="panel"><Empty title="Sem dados para analisar" text="Registre seus gastos para receber sugestões." /></div> : <>
      <div className="insight-hero"><div className="insight-hero-icon"><Sparkles size={24} /></div><div><span className="eyebrow light">UM OLHAR PARA SEU MÊS</span><h2>{average > 0 && total > average ? 'Seus gastos estão acima da média' : 'Acompanhe seus hábitos de perto'}</h2><p>{average > 0 && total > average ? `Neste mês, você gastou ${currency(total)}, acima da média de ${currency(average)} dos três meses anteriores.` : `Sua média dos três meses anteriores é ${currency(average)}. Acompanhar seus gastos é o primeiro passo para economizar.`}</p></div></div>
      <div className="savings-grid"><section className="panel p-6"><div className="panel-heading"><div><h2>Categorias em crescimento</h2><p>Comparação com o mês anterior</p></div><TrendingUp className="text-emerald-700" size={20} /></div>{growth.length ? <div className="insight-list">{growth.map((x) => <div className="insight-row" key={x.name}><div><strong>{x.name}</strong><span>{x.percent === null ? 'Sem gastos no mês anterior' : `${x.percent.toFixed(0)}% a mais que no mês anterior`}</span></div><strong>+ {currency(x.difference)}</strong></div>)}</div> : <Empty title="Nenhum aumento por aqui" text="Não há categorias em crescimento neste mês." />}</section>
      <section className="panel p-6"><div className="panel-heading"><div><h2>Uma ideia para economizar</h2><p>Uma sugestão simples para começar</p></div><Lightbulb className="text-amber-600" size={20} /></div>{biggest ? <div className="suggestion"><div className="suggestion-icon"><Lightbulb size={20} /></div><h3>Que tal rever {biggest.name}?</h3><p>Reduzir 10% dos gastos nessa categoria representa {currency(biggest.value * 0.1)} por mês e até <strong>{currency(biggest.value * 0.1 * 12)} por ano</strong>, se o padrão se mantiver.</p></div> : <Empty title="Comece registrando" text="Adicione gastos neste mês para receber uma sugestão." />}</section></div>
    </>}
  </>;
}
