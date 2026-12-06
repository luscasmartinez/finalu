import { useState } from 'react';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useExpenses } from '../hooks/useExpenses';
import { removeExpense } from '../services/expenses';
import { currency, dateBR, friendlyError } from '../utils/formatters';
import type { Expense } from '../types';
import { Button, Empty, Input, Modal } from '../components/ui';
import { ExpenseForm } from '../components/ExpenseForm';
import { installmentTotals } from '../utils/analytics';

export function Expenses() {
  const { user, admin } = useAuth();
  const [params] = useSearchParams();
  const target = admin && params.get('uid') ? params.get('uid')! : user!.uid;
  const { items, loading, error } = useExpenses(target);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Expense | undefined>();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<Expense | null>(null);
  const [busy, setBusy] = useState(false);
  const filtered = items.filter((x) => `${x.nomeLoja} ${x.categoria} ${x.descricao}`.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));
  async function remove() {
    if (!deleting) return;
    setBusy(true);
    try { await removeExpense(deleting.id); toast.success('Gasto excluído.'); setDeleting(null); } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); }
  }
  return <><div className="page-heading"><div><div className="breadcrumb">FINANÇAS <span>/</span> MEUS GASTOS</div><h1>Meus gastos</h1><p>Todos os seus registros, organizados em um só lugar.</p></div><Button onClick={() => { setEditing(undefined); setOpen(true); }}><Plus size={18} /> Novo gasto</Button></div>
    {target !== user?.uid && <div className="notice mb-5">Você está gerenciando gastos de outro usuário. <Link className="text-link" to="/admin">Voltar ao painel</Link></div>}
    <section className="panel"><div className="list-toolbar"><div><h2>Histórico de gastos</h2><p>{filtered.length} {filtered.length === 1 ? 'registro encontrado' : 'registros encontrados'}</p></div><div className="search-wrap"><Search size={17} /><Input placeholder="Buscar gastos..." aria-label="Buscar gastos" value={search} onChange={(e) => setSearch(e.target.value)} /></div></div>
      {error && <div className="error-box m-5">{error}</div>}
      {loading ? <p className="p-6 text-muted">Carregando gastos...</p> : filtered.length ? <div className="table-scroll"><table><thead><tr><th>LOJA / DESCRIÇÃO</th><th>DATA</th><th>CATEGORIA</th><th>PARCELAS</th><th>VALOR TOTAL</th><th>PAGO ESTIMADO</th><th>A PAGAR ESTIMADO</th><th><span className="sr-only">Ações</span></th></tr></thead><tbody>{filtered.map((expense) => { const totals = installmentTotals(expense, new Date()); return <tr key={expense.id}><td><strong>{expense.nomeLoja || 'Sem loja'}</strong><small>{expense.tipoLancamento ? `Possível ${expense.tipoLancamento} — confira` : expense.descricao || '—'}</small></td><td>{dateBR(expense.data.toDate())}</td><td><span className="category-badge">{expense.categoria}</span></td><td>{expense.parcelaReferencia ? `${expense.parcelaReferencia}/${expense.parcelas} · ` : ''}{expense.parcelas}x de {currency(expense.valorParcela)}</td><td><strong>{currency(expense.tipoLancamento === 'estorno' ? -expense.valorTotal : expense.valorTotal)}</strong></td><td>{expense.tipoLancamento ? '—' : currency(totals.paid)}</td><td>{expense.tipoLancamento ? '—' : currency(totals.due)}</td><td><div className="flex gap-1"><button className="icon-button" aria-label="Editar gasto" onClick={() => { setEditing(expense); setOpen(true); }}><Pencil size={16} /></button><button className="icon-button" aria-label="Excluir gasto" onClick={() => setDeleting(expense)}><Trash2 size={16} /></button></div></td></tr>; })}</tbody></table></div> : <Empty title="Nenhum gasto encontrado" text="Adicione seu primeiro gasto para começar." />}
      <p className="p-6 text-sm text-muted">Pago estimado considera meses anteriores; o mês atual e futuros são a pagar. Não confirma pagamentos reais. Nas importações Nubank, as demais parcelas são estimadas pelo valor da parcela importada.</p>
    </section>
    <Modal open={open} onOpenChange={setOpen} title={editing ? 'Editar gasto' : 'Adicionar gasto'} description="Preencha as informações da compra."><ExpenseForm key={editing?.id || 'new'} userId={target} expense={editing} onDone={() => setOpen(false)} /></Modal>
    <Modal open={!!deleting} onOpenChange={(value) => { if (!value) setDeleting(null); }} title="Excluir gasto?" description="Esta ação remove a compra e todas as suas parcelas das análises."><div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setDeleting(null)}>Cancelar</Button><Button variant="danger" disabled={busy} onClick={remove}>{busy ? 'Excluindo...' : 'Sim, excluir'}</Button></div></Modal>
  </>;
}
