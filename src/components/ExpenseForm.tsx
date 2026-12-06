import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import type { Expense, ExpenseInput } from '../types';
import { CATEGORIES } from '../types';
import { parseAmount, parseDate, validateInput } from '../utils/parsers';
import { friendlyError, localDate, today } from '../utils/formatters';
import { saveExpense } from '../services/expenses';
import { Button, Field, Input, Select } from './ui';

export function ExpenseForm({ userId, expense, onDone }: { userId: string; expense?: Expense; onDone: () => void }) {
  const [date, setDate] = useState(expense ? localDate(expense.data.toDate()) : today());
  const [store, setStore] = useState(expense?.nomeLoja || '');
  const [amount, setAmount] = useState(expense ? String(expense.valorTotal) : '');
  const [installments, setInstallments] = useState(expense?.parcelas || 1);
  const [category, setCategory] = useState<ExpenseInput['categoria']>(expense?.categoria || 'Outros');
  const [description, setDescription] = useState(expense?.descricao || '');
  const [reference, setReference] = useState(expense?.parcelaReferencia ?? 1);
  const [entryType, setEntryType] = useState<'estorno' | 'pagamento'>(expense?.tipoLancamento || 'estorno');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const input: ExpenseInput = { data: parseDate(date) || new Date(NaN), nomeLoja: store.trim(), valorTotal: parseAmount(amount), parcelas: installments, categoria: category, descricao: description.trim(),
      ...(expense?.origem ? { origem: expense.origem } : {}),
      ...(expense?.parcelaReferencia !== undefined ? { parcelaReferencia: reference } : {}),
      ...(expense?.tipoLancamento ? { tipoLancamento: entryType } : {}) };
    const errors = validateInput(input);
    if (errors.length) { toast.error(errors.join(' ')); return; }
    setBusy(true);
    try { await saveExpense(userId, input, expense?.id); toast.success(expense ? 'Gasto atualizado.' : 'Gasto adicionado.'); onDone(); }
    catch (error) { toast.error(friendlyError(error)); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-2"><Field label={expense?.parcelaReferencia !== undefined ? 'Data da parcela de referência *' : 'Data da compra *'}><Input type="date" max={expense?.parcelaReferencia !== undefined ? undefined : today()} value={date} onChange={(e) => setDate(e.target.value)} required /></Field>
    <Field label="Valor total (R$) *"><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" required /></Field></div>
    <Field label="Nome da loja"><Input value={store} onChange={(e) => setStore(e.target.value)} placeholder="Ex.: Mercado do bairro" maxLength={150} /></Field>
    <div className="grid gap-4 sm:grid-cols-2"><Field label="Categoria *"><Select value={category} onChange={(e) => setCategory(e.target.value as ExpenseInput['categoria'])}>{CATEGORIES.map((x) => <option key={x}>{x}</option>)}</Select></Field>
    <Field label="Número de parcelas"><Input type="number" min={1} max={120} step={1} value={installments} onChange={(e) => setInstallments(Number(e.target.value))} required /></Field></div>
    {expense?.parcelaReferencia !== undefined && <Field label="Parcela correspondente à data"><Input type="number" min={1} max={installments} step={1} value={reference} onChange={(e) => setReference(Number(e.target.value))} required /></Field>}
    {expense?.tipoLancamento && <><Field label="Classificação do valor negativo"><Select value={entryType} onChange={(e) => setEntryType(e.target.value as 'estorno' | 'pagamento')}><option value="estorno">Possível estorno — reduz despesas</option><option value="pagamento">Pagamento de fatura — não reduz despesas</option></Select></Field><p className="text-xs text-muted">Confira a classificação: o arquivo não distingue automaticamente estorno de pagamento.</p></>}
    <Field label="Descrição"><Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Adicione uma observação" maxLength={1000} /></Field>
    <p className="text-xs leading-5 text-muted">Compras parceladas aparecem distribuídas mês a mês nas análises.</p>
    <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" onClick={onDone}>Cancelar</Button><Button disabled={busy}>{busy ? 'Salvando...' : 'Salvar gasto'}</Button></div>
  </form>;
}
