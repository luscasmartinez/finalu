import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { BudgetOverview } from '../components/BudgetOverview';
import { Button, Empty, Field, Input, Modal } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { useBudget } from '../hooks/useBudget';
import { useExpenses } from '../hooks/useExpenses';
import { removeSalary, saveBudgetSettings, saveSalary } from '../services/budget';
import type { BudgetSettings, Salary } from '../types';
import { monthKey, occurrences } from '../utils/analytics';
import { MAX_SALARY_CENTS, validMonth, validPercentage } from '../utils/budget';
import { currency, friendlyError } from '../utils/formatters';
import { parseAmount } from '../utils/parsers';

function monthLabel(month: string) {
  const [year, value] = month.split('-');
  return `${value}/${year}`;
}

function SettingsForm({ settings, userId }: { settings: BudgetSettings | null; userId: string }) {
  const [expenseLimit, setExpenseLimit] = useState(settings ? String(settings.limiteDespesas).replace('.', ',') : '');
  const [categoryLimit, setCategoryLimit] = useState(settings ? String(settings.limiteCategoria).replace('.', ',') : '');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const limiteDespesas = parseAmount(expenseLimit);
    const limiteCategoria = parseAmount(categoryLimit);
    if (!validPercentage(limiteDespesas) || !validPercentage(limiteCategoria)) {
      toast.error('Informe percentuais maiores que zero e até 100, com no máximo duas casas decimais.'); return;
    }
    setBusy(true);
    try { await saveBudgetSettings(userId, { limiteDespesas, limiteCategoria }); toast.success('Limites atualizados.'); }
    catch (error) { toast.error(friendlyError(error)); } finally { setBusy(false); }
  }
  return <form className="space-y-4" onSubmit={submit}>
    <Field label="Limite de despesas totais (%)"><Input inputMode="decimal" placeholder="Ex.: 80" value={expenseLimit} onChange={(e) => setExpenseLimit(e.target.value)} required /></Field>
    <Field label="Limite por categoria (%)"><Input inputMode="decimal" placeholder="Ex.: 30" value={categoryLimit} onChange={(e) => setCategoryLimit(e.target.value)} required /></Field>
    <p className="text-xs leading-5 text-muted">Os alertas aparecem quando o percentual escolhido for atingido. Eles usam o salário vigente e as despesas do mês completo.</p>
    <Button disabled={busy}>{busy ? 'Salvando...' : 'Salvar limites'}</Button>
  </form>;
}

export function SalaryPage() {
  const { user, admin } = useAuth();
  const [params] = useSearchParams();
  const target = admin && params.get('uid') ? params.get('uid')! : user!.uid;
  const { salaries, settings, loading, error } = useBudget(target);
  const { items, loading: expensesLoading, error: expensesError } = useExpenses(target);
  const [month, setMonth] = useState(monthKey(new Date()));
  const [effectiveMonth, setEffectiveMonth] = useState(monthKey(new Date()));
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Salary | null>(null);
  const occurrencesForBudget = useMemo(() => occurrences(items), [items]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const value = parseAmount(amount);
    const cents = Math.round(value * 100);
    if (!validMonth(effectiveMonth) || !Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_SALARY_CENTS) {
      toast.error('Informe um mês válido e um salário positivo de até R$ 1.000.000.000,00.'); return;
    }
    setBusy(true);
    try { await saveSalary(target, effectiveMonth, cents); toast.success('Salário salvo a partir do mês informado.'); setAmount(''); }
    catch (err) { toast.error(friendlyError(err)); } finally { setBusy(false); }
  }
  async function remove() {
    if (!deleting) return;
    setBusy(true);
    try { await removeSalary(target, deleting.month); toast.success('Registro de salário removido.'); setDeleting(null); }
    catch (err) { toast.error(friendlyError(err)); } finally { setBusy(false); }
  }
  const hasExistingMonth = salaries.some((salary) => salary.month === effectiveMonth);
  return <>
    <div className="page-heading"><div><div className="breadcrumb">FINANÇAS <span>/</span> SALÁRIO E PLANEJAMENTO</div><h1>Salário e planejamento</h1><p>Compare seu salário líquido com os gastos e planeje os próximos meses.</p></div></div>
    {target !== user?.uid && <div className="notice mb-5">Você está gerenciando o planejamento de outro usuário. <Link className="text-link" to={`/?uid=${encodeURIComponent(target)}`}>Voltar ao dashboard</Link></div>}
    {(error || expensesError) && <div className="error-box mb-5" role="alert">Não foi possível carregar o planejamento: {error || expensesError}</div>}
    {loading || expensesLoading ? <div className="panel p-6 text-muted">Carregando planejamento...</div> : !error && !expensesError && <>
      <div className="mb-4 max-w-48"><Field label="Mês de referência"><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></Field></div>
      {validMonth(month) ? <BudgetOverview salaries={salaries} settings={settings} items={occurrencesForBudget} month={month} /> : <div className="error-box">Selecione um mês válido para visualizar o planejamento.</div>}
      <div className="savings-grid mt-5">
        <section className="panel p-6"><div className="panel-heading"><div><h2>Cadastrar ou atualizar salário</h2><p>O valor se repete a partir do mês escolhido</p></div></div>
          <form onSubmit={submit} className="mt-5 space-y-4">
            <Field label="Salário líquido mensal (R$)"><Input inputMode="decimal" placeholder="Ex.: 3.500,00" value={amount} onChange={(e) => setAmount(e.target.value)} required /></Field>
            <Field label="Vigente a partir de"><Input type="month" value={effectiveMonth} onChange={(e) => setEffectiveMonth(e.target.value)} required /></Field>
            <p className="text-xs leading-5 text-muted">Meses anteriores não mudam. O valor permanece vigente até o próximo salário cadastrado.{hasExistingMonth && ' Já existe um valor neste mês; salvar irá substituí-lo.'}</p>
            <Button disabled={busy}>{busy ? 'Salvando...' : 'Salvar salário'}</Button>
          </form>
        </section>
        <section className="panel p-6"><div className="panel-heading"><div><h2>Seus limites de alerta</h2><p>Defina os percentuais em relação ao salário</p></div></div><div className="mt-5"><SettingsForm key={`${target}-${settings?.limiteDespesas ?? ''}-${settings?.limiteCategoria ?? ''}`} settings={settings} userId={target} /></div></section>
      </div>
      <section className="panel mt-5"><div className="list-toolbar"><div><h2>Histórico de salários</h2><p>Valores e meses a partir dos quais passaram a valer</p></div></div>
        {salaries.length ? <div className="table-scroll"><table><thead><tr><th>VIGÊNCIA</th><th>SALÁRIO LÍQUIDO</th><th>AÇÃO</th></tr></thead><tbody>{salaries.map((salary) => <tr key={salary.month}><td>{monthLabel(salary.month)}</td><td><strong>{currency(salary.valorCentavos / 100)}</strong></td><td><button className="icon-button" aria-label={`Excluir salário a partir de ${monthLabel(salary.month)}`} onClick={() => setDeleting(salary)}><Trash2 size={16} /></button></td></tr>)}</tbody></table></div> : <Empty title="Nenhum salário cadastrado" text="Informe seu salário líquido para iniciar o planejamento." />}
      </section>
    </>}
    <Modal open={!!deleting} onOpenChange={(open) => { if (!open) setDeleting(null); }} title="Excluir salário?" description={`O salário anterior voltará a valer a partir de ${deleting ? monthLabel(deleting.month) : ''}, até o próximo registro. Isso pode alterar o planejamento desses meses.`}><div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setDeleting(null)}>Cancelar</Button><Button variant="danger" disabled={busy} onClick={remove}>{busy ? 'Excluindo...' : 'Excluir registro'}</Button></div></Modal>
  </>;
}
