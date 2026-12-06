import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';

initializeApp();
const db = getFirestore();
const auth = getAuth();

async function requireAdmin(request) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Faça login novamente.');
  const profile = await db.collection('users').doc(request.auth.uid).get();
  const data = profile.data();
  if (!profile.exists || data?.disabled === true || (data?.role !== 'admin' && (request.auth.token.admin !== true || data?.adminClaimRevoked === true))) {
    throw new HttpsError('permission-denied', 'Acesso restrito a administradores.');
  }
}

async function log(adminId, acao, entidadeId) {
  await db.collection('logs').add({ adminId, acao, entidade: 'user', entidadeId, timestamp: FieldValue.serverTimestamp() });
}

export const manageUser = onCall(async (request) => {
  await requireAdmin(request);
  const { action, uid, nome, email, password, role, fotoPath } = request.data ?? {};
  if (!['create', 'update', 'delete', 'photo'].includes(action)) throw new HttpsError('invalid-argument', 'Ação inválida.');
  if (action !== 'create' && (typeof uid !== 'string' || !uid)) throw new HttpsError('invalid-argument', 'Usuário inválido.');
  if (['update', 'delete'].includes(action) && uid === request.auth.uid) throw new HttpsError('failed-precondition', 'Você não pode alterar ou excluir sua própria conta pelo painel.');
  if (['create', 'update'].includes(action) && (typeof nome !== 'string' || !nome.trim() || nome.trim().length > 100 || !['admin', 'user'].includes(role))) {
    throw new HttpsError('invalid-argument', 'Nome ou perfil inválido.');
  }
  if (action === 'create') {
    if (typeof email !== 'string' || typeof password !== 'string' || password.length < 6) {
      throw new HttpsError('invalid-argument', 'Informe email e senha com pelo menos 6 caracteres.');
    }
    const user = await auth.createUser({ email: email.trim(), password, displayName: nome.trim() });
    try {
      await db.collection('users').doc(user.uid).set({
        nome: nome.trim(), email: user.email, role, createdAt: FieldValue.serverTimestamp(),
      });
    } catch (error) {
      await auth.deleteUser(user.uid);
      throw error;
    }
    await log(request.auth.uid, 'criou usuário', user.uid);
    return { uid: user.uid };
  }
  const ref = db.collection('users').doc(uid);
  const profile = await ref.get();
  if (!profile.exists) throw new HttpsError('not-found', 'Usuário não encontrado.');
  if (action === 'photo') {
    if (fotoPath !== `users/${uid}/profile/avatar`) throw new HttpsError('invalid-argument', 'Caminho de foto inválido.');
    await ref.update({ fotoPath });
    await log(request.auth.uid, 'atualizou foto', uid);
    return { uid };
  }
  if (action === 'update') {
    await auth.updateUser(uid, { displayName: nome.trim() });
    // Revoke claim-based access when an administrator is demoted.
    if (role === 'user') {
      await ref.update({ nome: nome.trim(), role, adminClaimRevoked: true });
      const user = await auth.getUser(uid);
      if (user.customClaims?.admin) {
        const claims = { ...user.customClaims };
        delete claims.admin;
        await auth.setCustomUserClaims(uid, claims);
        await auth.revokeRefreshTokens(uid);
      }
    } else await ref.update({ nome: nome.trim(), role, adminClaimRevoked: false });
    await log(request.auth.uid, 'atualizou usuário', uid);
    return { uid };
  }
  // Disable first so that the account cannot add records while deletion is in progress.
  const disable = db.batch();
  disable.set(db.collection('deletedUsers').doc(uid), { timestamp: FieldValue.serverTimestamp() });
  disable.update(ref, { disabled: true });
  await disable.commit();
  try {
    await auth.updateUser(uid, { disabled: true });
    await auth.revokeRefreshTokens(uid);
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
  }
  let expenses = await db.collection('gastos').where('userId', '==', uid).limit(400).get();
  while (!expenses.empty) {
    const batch = db.batch();
    expenses.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    expenses = await db.collection('gastos').where('userId', '==', uid).limit(400).get();
  }
  for (const subcollection of ['salarios', 'settings']) {
    let documents = await ref.collection(subcollection).limit(400).get();
    while (!documents.empty) {
      const batch = db.batch();
      documents.docs.forEach((item) => batch.delete(item.ref));
      await batch.commit();
      documents = await ref.collection(subcollection).limit(400).get();
    }
  }
  try { await auth.deleteUser(uid); } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
  }
  await ref.delete();
  await log(request.auth.uid, 'excluiu usuário', uid);
  return { uid };
});
