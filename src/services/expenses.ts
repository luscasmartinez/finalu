import { collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, Timestamp, updateDoc, where, writeBatch, type Unsubscribe } from 'firebase/firestore';
import { db } from './firebase';
import type { Expense, ExpenseInput } from '../types';
import { friendlyError } from '../utils/formatters';

const IMPORT_BATCH_SIZE = 6;

export class ImportExpensesError extends Error {
  constructor(public readonly imported: number, error: unknown) {
    const permissionDenied = typeof error === 'object' && error !== null && 'code' in error && error.code === 'permission-denied';
    super(`Importação interrompida após ${imported} registro(s). ${friendlyError(error)}${permissionDenied ? ' Verifique se as regras atuais do Firestore foram publicadas e se sua conta está ativa.' : ''}`);
    this.name = 'ImportExpensesError';
  }
}

function dataFor(input: ExpenseInput) {
  return { ...input, data: Timestamp.fromDate(input.data), valorParcela: input.valorTotal / input.parcelas };
}
export function subscribeExpenses(userId: string, all: boolean, onData: (items: Expense[]) => void, onError: (error: Error) => void): Unsubscribe {
  const ref = collection(db, 'gastos');
  return onSnapshot(all ? query(ref) : query(ref, where('userId', '==', userId)), (snap) => {
    onData(snap.docs.map((item) => ({ id: item.id, ...item.data() } as Expense)).sort((a, b) => b.data.toMillis() - a.data.toMillis()));
  }, onError);
}
export async function saveExpense(userId: string, input: ExpenseInput, id?: string) {
  if (id) {
    await updateDoc(doc(db, 'gastos', id), { ...dataFor(input), updatedAt: serverTimestamp() });
  } else {
    await importExpenses(userId, [input]);
  }
}
export async function importExpenses(userId: string, inputs: ExpenseInput[]) {
  // Each write can use three rule document accesses; batches are limited to 20.
  let imported = 0;
  for (let i = 0; i < inputs.length; i += IMPORT_BATCH_SIZE) {
    const batch = writeBatch(db);
    const chunk = inputs.slice(i, i + IMPORT_BATCH_SIZE);
    chunk.forEach((input) => batch.set(doc(collection(db, 'gastos')), {
      ...dataFor(input), userId, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    }));
    try {
      await batch.commit();
      imported += chunk.length;
    } catch (error) {
      throw new ImportExpensesError(imported, error);
    }
  }
}
export const removeExpense = (id: string) => deleteDoc(doc(db, 'gastos', id));
