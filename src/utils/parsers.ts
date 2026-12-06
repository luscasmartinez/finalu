import Papa from 'papaparse';
import readXlsxFile from 'read-excel-file';
import { CATEGORIES, type Category, type ExpenseInput } from '../types';
import { today } from './formatters';

type Cell = string | number | boolean | Date | null;
export interface ParsedRow { line: number; input?: ExpenseInput; errors: string[]; cells: Cell[] }
export type Field = 'data' | 'nomeLoja' | 'valorTotal' | 'parcelas' | 'categoria' | 'descricao';
export const fields: { key: Field; label: string; required?: boolean }[] = [
  { key: 'data', label: 'Data', required: true }, { key: 'nomeLoja', label: 'Loja' },
  { key: 'valorTotal', label: 'Valor total', required: true }, { key: 'parcelas', label: 'Parcelas' },
  { key: 'categoria', label: 'Categoria' }, { key: 'descricao', label: 'Descrição' },
];
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const aliases: Record<Field, string[]> = {
  data: ['data', 'date', 'datacompra'],
  nomeLoja: ['nomeloja', 'loja', 'estabelecimento', 'comercio', 'title'],
  valorTotal: ['valortotal', 'valor', 'total', 'preco', 'amount'],
  parcelas: ['parcelas', 'numeroparcelas', 'qtdparcelas'],
  categoria: ['categoria', 'category'],
  descricao: ['descricao', 'observacao', 'obs'],
};
export function detectMapping(headers: Cell[]): Record<Field, number> {
  return Object.fromEntries(fields.map(({ key }) => [key, headers.findIndex((h) => aliases[key].includes(normalize(String(h ?? ''))))])) as Record<Field, number>;
}
export async function readSheet(file: File): Promise<Cell[][]> {
  if (file.name.toLowerCase().endsWith('.xlsx')) return await readXlsxFile(file) as Cell[][];
  if (!file.name.toLowerCase().endsWith('.csv')) throw new Error('Selecione um arquivo CSV ou XLSX.');
  const text = await file.text();
  const result = Papa.parse<string[]>(text, { skipEmptyLines: 'greedy' });
  if (result.errors.length) throw new Error(`Não foi possível ler o CSV: ${result.errors[0].message}`);
  return result.data;
}
export function parseDate(value: Cell): Date | null {
  // Excel date cells are returned by read-excel-file in UTC.
  if (value instanceof Date && !Number.isNaN(value.getTime())) return new Date(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const text = String(value ?? '').trim();
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!br && !iso) return null;
  const year = Number(br ? br[3] : iso![1]);
  const month = Number(br ? br[2] : iso![2]);
  const day = Number(br ? br[1] : iso![3]);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}
export function parseAmount(value: Cell): number {
  let text = String(value ?? '').trim().replace(/\s|R\$/g, '');
  if (text.includes(',')) text = text.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return NaN;
  return Number(text);
}
export function validateInput(input: ExpenseInput): string[] {
  const errors: string[] = [];
  if (Number.isNaN(input.data.getTime())) errors.push('Data inválida.');
  else {
    const date = `${input.data.getFullYear()}-${String(input.data.getMonth() + 1).padStart(2, '0')}-${String(input.data.getDate()).padStart(2, '0')}`;
    if (date > today() && !(input.origem === 'nubank' && input.parcelaReferencia !== undefined)) errors.push('A data não pode estar no futuro.');
  }
  if (!Number.isFinite(input.valorTotal) || input.valorTotal <= 0 || !Number.isSafeInteger(Math.round(input.valorTotal * 100))) errors.push('Valor deve ser maior que zero.');
  if (!Number.isInteger(input.parcelas) || input.parcelas < 1 || input.parcelas > 120) errors.push('Parcelas deve ser um inteiro entre 1 e 120.');
  if (input.parcelaReferencia !== undefined && (!Number.isInteger(input.parcelaReferencia) || input.parcelaReferencia < 1 || input.parcelaReferencia > input.parcelas)) errors.push('Parcela atual inválida.');
  if ((input.parcelaReferencia !== undefined || input.tipoLancamento !== undefined) && input.origem !== 'nubank') errors.push('Origem do lançamento inválida.');
  if (input.tipoLancamento && (input.parcelas !== 1 || input.parcelaReferencia !== undefined)) errors.push('Estorno ou pagamento não pode ser parcelado.');
  if (Math.round(input.valorTotal * 100) < input.parcelas) errors.push('Cada parcela deve ter pelo menos R$ 0,01.');
  if (!CATEGORIES.includes(input.categoria)) errors.push('Categoria inválida.');
  if (input.nomeLoja.length > 150 || input.descricao.length > 1000) errors.push('Loja ou descrição excede o limite de caracteres.');
  return errors;
}
export function isNubankSheet(headers: Cell[]): boolean {
  const normalized = headers.map((header) => normalize(String(header ?? '')));
  return ['date', 'title', 'amount'].every((name) => normalized.includes(name));
}
export function parseRows(rows: Cell[][], mapping: Record<Field, number>, nubank = false): ParsedRow[] {
  return rows.slice(1).map((cells, index) => {
    const get = (field: Field) => mapping[field] < 0 ? null : cells[mapping[field]] ?? null;
    const date = parseDate(get('data'));
    const categoryText = String(get('categoria') ?? '').trim();
    const category = CATEGORIES.find((c) => normalize(c) === normalize(categoryText));
    const installments = get('parcelas');
    const title = String(get('nomeLoja') ?? '').trim();
    const installmentMatch = nubank ? /^(.*?)\s*-\s*parcela\s+(\d+)\s*\/\s*(\d+)\s*$/i.exec(title) : null;
    const amountText = String(get('valorTotal') ?? '').trim();
    const negative = nubank && /^-/.test(amountText);
    const amount = parseAmount(negative ? amountText.slice(1) : get('valorTotal'));
    const count = installmentMatch ? Number(installmentMatch[3]) : 1;
    const input: ExpenseInput = {
      data: date ?? new Date(NaN), nomeLoja: installmentMatch ? installmentMatch[1].trim() : title,
      valorTotal: parseAmount(get('valorTotal')), parcelas: installments === null || String(installments).trim() === '' ? 1 : Number(installments),
      categoria: (category || 'Outros') as Category, descricao: String(get('descricao') ?? '').trim(),
    };
    if (nubank) {
      input.origem = 'nubank';
      input.valorTotal = Math.round(amount * 100) * count / 100;
      input.parcelas = count;
      if (installmentMatch) input.parcelaReferencia = Number(installmentMatch[2]);
      if (negative) input.tipoLancamento = 'estorno';
    }
    const errors = validateInput(input);
    if (nubank && /-\s*parcela\b/i.test(title) && !installmentMatch) errors.push('Formato de parcela não reconhecido; revise a linha.');
    if (categoryText && !category) errors.push('Categoria não reconhecida.');
    return { line: index + 2, input: errors.length ? undefined : input, errors, cells };
  });
}
