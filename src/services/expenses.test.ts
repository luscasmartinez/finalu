import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExpenseInput } from '../types';

const mocks = vi.hoisted(() => ({
  batches: [] as { set: ReturnType<typeof vi.fn>; commit: ReturnType<typeof vi.fn> }[],
  failAt: -1,
}));
vi.mock('./firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/firestore')>();
  return {
    ...actual,
    collection: vi.fn(() => ({})),
    doc: vi.fn(() => ({})),
    serverTimestamp: vi.fn(() => ({})),
    writeBatch: vi.fn(() => {
      const index = mocks.batches.length;
      const batch = { set: vi.fn(), commit: vi.fn().mockImplementation(() =>
        index === mocks.failAt ? Promise.reject({ code: 'permission-denied' }) : Promise.resolve()) };
      mocks.batches.push(batch);
      return batch;
    }),
  };
});

import { importExpenses, ImportExpensesError } from './expenses';

const input: ExpenseInput = {
  data: new Date(2025, 0, 10), nomeLoja: 'Loja', valorTotal: 20, parcelas: 1,
  categoria: 'Outros', descricao: '', origem: 'nubank',
};

describe('importação de gastos', () => {
  beforeEach(() => { mocks.batches.length = 0; mocks.failAt = -1; });

  it('divide 45 registros em lotes dentro do limite de acessos das regras', async () => {
    await importExpenses('alice', Array.from({ length: 45 }, () => input));
    expect(mocks.batches.map((batch) => batch.set.mock.calls.length)).toEqual([6, 6, 6, 6, 6, 6, 6, 3]);
    expect(mocks.batches.every((batch) => batch.commit.mock.calls.length === 1)).toBe(true);
  });

  it.each([0, 1])('informa quantos registros foram gravados quando o lote %i falha', async (failedBatch) => {
    mocks.failAt = failedBatch;
    const error = await importExpenses('alice', Array.from({ length: 13 }, () => input)).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(ImportExpensesError);
    if (!(error instanceof ImportExpensesError)) throw new Error('Erro de importação esperado.');
    expect(error.imported).toBe(failedBatch * 6);
    expect(error.message).toContain('regras atuais do Firestore');
    expect(mocks.batches).toHaveLength(failedBatch + 1);
  });
});
