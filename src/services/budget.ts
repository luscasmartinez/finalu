import { collection, deleteDoc, doc, onSnapshot, runTransaction, serverTimestamp, setDoc, type Unsubscribe } from 'firebase/firestore';
import { db } from './firebase';
import type { BudgetSettings, Salary } from '../types';

export function subscribeSalaries(userId: string, onData: (items: Salary[]) => void, onError: (error: Error) => void): Unsubscribe {
  return onSnapshot(collection(db, 'users', userId, 'salarios'), (snapshot) => {
    onData(snapshot.docs.map((item) => ({ month: item.id, valorCentavos: item.data().valorCentavos as number })).sort((a, b) => b.month.localeCompare(a.month)));
  }, onError);
}
export function subscribeBudgetSettings(userId: string, onData: (settings: BudgetSettings | null) => void, onError: (error: Error) => void): Unsubscribe {
  return onSnapshot(doc(db, 'users', userId, 'settings', 'financeiro'), (snapshot) => {
    onData(snapshot.exists() ? snapshot.data() as BudgetSettings : null);
  }, onError);
}
export async function saveSalary(userId: string, month: string, valorCentavos: number) {
  const ref = doc(db, 'users', userId, 'salarios', month);
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (snapshot.exists()) transaction.update(ref, { valorCentavos, updatedAt: serverTimestamp() });
    else transaction.set(ref, { valorCentavos, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  });
}
export const removeSalary = (userId: string, month: string) => deleteDoc(doc(db, 'users', userId, 'salarios', month));
export const saveBudgetSettings = (userId: string, settings: BudgetSettings) =>
  setDoc(doc(db, 'users', userId, 'settings', 'financeiro'), { ...settings, updatedAt: serverTimestamp() });
