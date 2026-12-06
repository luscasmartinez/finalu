import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const [uid, mode = 'role'] = process.argv.slice(2);
if (!uid || !['role', 'claim'].includes(mode)) {
  console.error('Uso: npm run admin -- <UID> <role|claim>');
  process.exit(1);
}
initializeApp({ credential: applicationDefault() });
const user = await getAuth().getUser(uid);
const db = getFirestore();
const ref = db.collection('users').doc(uid);
const profile = await ref.get();
if (!profile.exists) throw new Error('Perfil Firestore não encontrado. Cadastre o usuário primeiro.');
// An existing installation must claim the bootstrap marker before new signups.
await db.runTransaction(async (transaction) => {
  const marker = db.collection('system').doc('bootstrap');
  if (!(await transaction.get(marker)).exists) {
    transaction.set(marker, { uid, createdAt: FieldValue.serverTimestamp() });
  }
});
if (mode === 'claim') {
  await ref.update({ adminClaimRevoked: false });
  await getAuth().setCustomUserClaims(uid, { ...user.customClaims, admin: true });
} else {
  await ref.update({ role: 'admin' });
}
console.log(`Administrador configurado por ${mode}. Faça login novamente para atualizar a sessão.`);
