import { useMemo, useState, type ChangeEvent } from 'react';
import { Download, FileSpreadsheet, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { useExpenses } from '../hooks/useExpenses';
import { ImportExpensesError, importExpenses } from '../services/expenses';
import { detectMapping, fields, isNubankSheet, parseRows, readSheet, type Field as MappingField } from '../utils/parsers';
import { monthKey, occurrences } from '../utils/analytics';
import { currency, dateBR, friendlyError } from '../utils/formatters';
import { Button, Empty, Field, Select } from '../components/ui';

type Cell = string | number | boolean | Date | null;
export function ImportPage() {
  const { user } = useAuth();
  const { items, loading, error: expenseError } = useExpenses(user?.uid);
  const [rows, setRows] = useState<Cell[][]>([]);
  const [name, setName] = useState('');
  const [mapping, setMapping] = useState<Record<MappingField, number>>({ data: -1, nomeLoja: -1, valorTotal: -1, parcelas: -1, categoria: -1, descricao: -1 });
  const [busy, setBusy] = useState(false);
  const [imported, setImported] = useState(false);
  const [interrupted, setInterrupted] = useState(false);
  const [nubank, setNubank] = useState(false);
  const [selection, setSelection] = useState<Record<number, boolean>>({});
  const parsed = useMemo(() => parseRows(rows, mapping, nubank), [rows, mapping, nubank]);
  const potentialDuplicates = useMemo(() => {
    const duplicates = new Set<number>();
    for (const row of parsed) {
      const input = row.input;
      if (!input || !nubank) continue;
      if (items.some((expense) => expense.origem === 'nubank' &&
        (expense.nomeLoja || '').toLocaleLowerCase('pt-BR') === input.nomeLoja.toLocaleLowerCase('pt-BR') &&
        expense.parcelas === input.parcelas && (!!expense.tipoLancamento === !!input.tipoLancamento) &&
        Math.round(expense.valorTotal * 100) === Math.round(input.valorTotal * 100) &&
        (expense.tipoLancamento === 'pagamento' ? monthKey(expense.data.toDate()) === monthKey(input.data) :
          occurrences([expense]).some((item, index) => monthKey(item.date) === monthKey(input.data) &&
            (input.parcelaReferencia === undefined || index + 1 === input.parcelaReferencia))))) duplicates.add(row.line);
    }
    return duplicates;
  }, [items, parsed, nubank]);
  const valid = parsed.filter((row) => row.input && (selection[row.line] ?? !potentialDuplicates.has(row.line)));
  async function selectFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setRows([]); setName(''); setImported(false); setInterrupted(false); setSelection({});
    try {
      const result = await readSheet(file);
      if (result.length < 2) throw new Error('A planilha precisa ter cabeçalho e pelo menos uma linha.');
      setRows(result); setName(file.name); setMapping(detectMapping(result[0])); setNubank(isNubankSheet(result[0]));
    } catch (error) { toast.error(friendlyError(error)); }
    e.target.value = '';
  }
  async function submit() {
    if (!user || !valid.length) return;
    setBusy(true);
    try {
      await importExpenses(user.uid, valid.flatMap((row) => row.input ? [row.input] : []));
      toast.success(`${valid.length} gasto(s) importado(s).`);
      setImported(true);
    } catch (error) {
      toast.error(friendlyError(error), { duration: 10000 });
      // Avoid accidental duplicates after a partially successful multi-batch import.
      if (error instanceof ImportExpensesError && error.imported > 0) setInterrupted(true);
    } finally { setBusy(false); }
  }
  return <><div className="page-heading"><div><div className="breadcrumb">FINANÇAS <span>/</span> IMPORTAR PLANILHA</div><h1>Importar planilha</h1><p>Traga seus gastos para cá de um jeito simples e rápido.</p></div><a className="btn btn-secondary" href="/modelo-gastos.csv" download><Download size={17} /> Baixar modelo CSV</a></div>
    <div className="import-layout"><section className="panel p-6"><div className="panel-heading"><div><h2>Selecione um arquivo</h2><p>Importe seus dados em poucos passos</p></div></div><label className="upload-zone"><div className="upload-icon"><UploadCloud size={25} /></div><strong>{name || 'Escolha sua planilha'}</strong><span>CSV ou XLSX com cabeçalho e dados</span><span className="upload-action">Selecionar arquivo</span><input type="file" accept=".csv,.xlsx" className="sr-only" onChange={selectFile} /></label><p className="helper-text">Inclua as colunas de data e valor total. Loja, parcelas, categoria e descrição são opcionais.</p></section>
    <aside className="panel p-6"><div className="guide-icon"><FileSpreadsheet size={22} /></div><h2 className="mt-4">Antes de importar</h2><p className="mt-2 text-sm leading-6 text-muted">Prepare sua planilha seguindo estas orientações:</p><ol className="guide-list"><li>Use a primeira linha como cabeçalho.</li><li>Datas no formato DD/MM/AAAA ou AAAA-MM-DD.</li><li>Use aspas para vírgulas em CSV.</li><li>Revise os dados antes de confirmar.</li></ol></aside></div>
    {!!rows.length && <><section className="panel mt-5 p-6"><div className="panel-heading"><div><h2>Mapear colunas</h2><p>Confira se as colunas foram identificadas corretamente.</p></div></div><label className="flex items-center gap-2 mb-4"><input type="checkbox" checked={nubank} onChange={(e) => { setNubank(e.target.checked); setSelection({}); }} /> Interpretar como fatura Nubank (valor por parcela)</label>{nubank && <div className="notice mb-4">A data de cada linha é considerada o mês da parcela indicada, não o vencimento da fatura. Outras parcelas são estimadas pelo mesmo valor. Valores negativos são registrados como possíveis estornos e reduzem despesas; edite-os se forem pagamentos. A comparação de duplicados é aproximada: confira também compras iguais e gastos manuais.</div>}<div className="mapping-grid">{fields.map((field) => <Field label={`${field.label}${field.required ? ' *' : ''}`} key={field.key}><Select value={mapping[field.key]} onChange={(e) => { setMapping({ ...mapping, [field.key]: Number(e.target.value) }); setSelection({}); }}><option value={-1}>Não importar</option>{rows[0].map((header, i) => <option value={i} key={i}>{String(header || `Coluna ${i + 1}`)}</option>)}</Select></Field>)}</div></section>
    <section className="panel mt-5"><div className="list-toolbar"><div><h2>Prévia da importação</h2><p>{valid.length} selecionada(s) · {parsed.filter((row) => row.errors.length).length} com erro</p></div><Button onClick={submit} disabled={busy || loading || !!expenseError || imported || interrupted || !valid.length || mapping.data < 0 || mapping.valorTotal < 0}>{busy ? 'Importando...' : imported ? 'Importação finalizada' : interrupted ? 'Importação interrompida' : `Importar ${valid.length} selecionada(s)`}</Button></div>
      {expenseError && <div className="error-box m-5">Não foi possível verificar gastos existentes: {expenseError}</div>}
      {interrupted && <div className="error-box m-5">Alguns registros foram importados. Confira seus gastos antes de selecionar o arquivo novamente, para evitar duplicações.</div>}
      {parsed.length ? <div className="table-scroll"><table><thead><tr><th>IMPORTAR</th><th>LINHA</th><th>DATA</th><th>LOJA</th><th>VALOR TOTAL</th><th>PARCELAS</th><th>STATUS</th></tr></thead><tbody>{parsed.map((row) => <tr key={row.line}><td><input type="checkbox" aria-label={`Importar linha ${row.line}`} disabled={!row.input || busy || imported || interrupted} checked={!!row.input && (selection[row.line] ?? !potentialDuplicates.has(row.line))} onChange={(e) => setSelection({ ...selection, [row.line]: e.target.checked })} /></td><td>{row.line}</td><td>{row.input ? dateBR(row.input.data) : String(row.cells[mapping.data] ?? '—')}</td><td>{row.input?.nomeLoja || '—'}</td><td>{row.input ? currency(row.input.tipoLancamento ? -row.input.valorTotal : row.input.valorTotal) : String(row.cells[mapping.valorTotal] ?? '—')}</td><td>{row.input?.parcelaReferencia ? `${row.input.parcelaReferencia}/${row.input.parcelas}` : row.input?.parcelas || '—'}</td><td>{row.errors.length ? <span className="text-red-700">{row.errors.join(' ')}</span> : potentialDuplicates.has(row.line) ? 'Possível duplicado — confira antes de marcar' : row.input?.tipoLancamento ? 'Possível estorno ou pagamento — revisar depois' : <span className="text-emerald-700">Pronta para importar</span>}</td></tr>)}</tbody></table></div> : <Empty title="Planilha vazia" text="Adicione linhas à planilha e tente novamente." />}
    </section></>}
  </>;
}
