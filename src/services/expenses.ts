import { collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, Timestamp, updateDoc, where, writeBatch, type Unsubscribe } from 'firebase/firestore';
import { db } from './firebase';
import type { Expense, ExpenseInput } from '../types';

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
  // Firestore permits at most 500 writes per batch. A failed batch is reported to the caller.
  let imported = 0;
  for (let i = 0; i < inputs.length; i += 400) {
    const batch = writeBatch(db);
    inputs.slice(i, i + 400).forEach((input) => batch.set(doc(collection(db, 'gastos')), {
      ...dataFor(input), userId, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    }));
    try {
      await batch.commit();
      imported += Math.min(400, inputs.length - i);
    } catch (error) {
      throw new Error(`Importação interrompida após ${imported} registro(s). ${error instanceof Error ? error.message : 'Erro no Firebase.'}`);
    }
  }
}
export const removeExpense = (id: string) => deleteDoc(doc(db, 'gastos', id));
