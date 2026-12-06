import { FirebaseError } from 'firebase/app';
import { doc, getDocFromServer, runTransaction, serverTimestamp, type Firestore } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from './firebase';

export async function createProfile(user: Pick<User, 'uid' | 'email'>, name: string, database: Firestore = db) {
  const nome = name.trim();
  if (!nome || nome.length > 100 || !user.email) {
    throw new Error('Informe um nome válido e entre com uma conta de email.');
  }
  const profileRef = doc(database, 'users', user.uid);
  const bootstrapRef = doc(database, 'system', 'bootstrap');
  const save = () => runTransaction(database, async (transaction) => {
    const profile = await transaction.get(profileRef);
    if (profile.exists()) return;
    const bootstrap = await transaction.get(bootstrapRef);
    transaction.set(profileRef, {
      nome,
      email: user.email,
      role: bootstrap.exists() ? 'user' : 'admin',
      createdAt: serverTimestamp(),
    });
    if (!bootstrap.exists()) {
      transaction.set(bootstrapRef, { uid: user.uid, createdAt: serverTimestamp() });
    }
  });
  try {
    await save();
  } catch (error) {
    // Competing first signups may be rejected by rules before the SDK retries.
    if (!(error instanceof FirebaseError) || error.code !== 'permission-denied' || !(await getDocFromServer(bootstrapRef)).exists()) throw error;
    await save();
  }
}
