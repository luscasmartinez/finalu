import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectMapping, isNubankSheet, parseAmount, parseDate, parseRows, readSheet } from './parsers';

describe('importação de planilhas', () => {
  afterEach(() => { vi.useRealTimers(); });
  it('reconhece colunas com variações e valida cada linha', () => {
    const rows = [
      ['DATA COMPRA', 'Nome Loja', 'Valor Total', 'Parcelas', 'categoria'],
      ['15/01/2025', 'Mercado', '1.234,56', '2', 'alimentacao'],
      ['31/02/2025', 'Loja', '10', '0', 'Lazer'],
      ['2025-01-20', '', '15.20', '', ''],
    ];
    const result = parseRows(rows, detectMapping(rows[0]));
    expect(result[0].input).toMatchObject({ valorTotal: 1234.56, parcelas: 2, categoria: 'Alimentação' });
    expect(result[1].errors).toContain('Data inválida.');
    expect(result[1].errors).toContain('Parcelas deve ser um inteiro entre 1 e 120.');
    expect(result[2].input).toMatchObject({ valorTotal: 15.2, parcelas: 1, categoria: 'Outros' });
  });
  it('interpreta datas Excel em UTC sem deslocar o dia no Brasil', () => {
    const date = parseDate(new Date('2025-01-15T00:00:00.000Z'))!;
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2025, 0, 15]);
    expect(parseDate('2025-02-29')).toBeNull();
  });
  it('rejeita valores inválidos', () => {
    expect(parseAmount('R$ 1.234,56')).toBe(1234.56);
    expect(parseAmount('1,234')).toBeNaN();
  });
  it('interpreta parcelas e valores negativos de uma fatura Nubank', () => {
    const rows = [
      ['date', 'title', 'amount'],
      ['2025-12-02', 'Loja Exemplo - Parcela 2/6', '57,58'],
      ['2025-12-02', 'Loja Exemplo', '- 98,00'],
      ['2025-12-02', 'Loja - Parcela 7/6', '10,00'],
      ['2025-12-02', 'Loja - Parcela incorreta', '10,00'],
    ];
    expect(isNubankSheet(rows[0])).toBe(true);
    const result = parseRows(rows, detectMapping(rows[0]), true);
    expect(result[0].input).toMatchObject({ nomeLoja: 'Loja Exemplo', valorTotal: 345.48, parcelas: 6, parcelaReferencia: 2, origem: 'nubank' });
    expect(result[1].input).toMatchObject({ valorTotal: 98, parcelas: 1, tipoLancamento: 'estorno' });
    expect(result[2].errors).toContain('Parcela atual inválida.');
    expect(result[3].errors).toContain('Formato de parcela não reconhecido; revise a linha.');
  });
  it('lê fatura CSV com parcelas de referência futuras, mantendo a restrição para outros gastos', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 6, 12));
    const file = new File([
      'date,title,amount\n2027-01-06,Loja A - Parcela 2/12,"249,62"\n2026-12-24,Loja B - Parcela 2/2,"110,00"\n2027-01-05,Compra avulsa,"10,00"\n',
    ], 'fatura.csv', { type: 'text/csv' });
    const rows = await readSheet(file);
    expect(isNubankSheet(rows[0])).toBe(true);
    const parsed = parseRows(rows, detectMapping(rows[0]), true);
    expect(parsed[0].input).toMatchObject({ origem: 'nubank', parcelas: 12, parcelaReferencia: 2 });
    expect(parsed[1].input).toMatchObject({ origem: 'nubank', parcelas: 2, parcelaReferencia: 2 });
    expect(parsed[2].errors).toContain('A data não pode estar no futuro.');
    expect(parseRows(rows, detectMapping(rows[0]), false)[0].errors).toContain('A data não pode estar no futuro.');
  });
});
