import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initializeTestEnvironment, assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { createProfile } from '../src/services/profiles';

let env: RulesTestEnvironment;
const userDb = (uid: string) => env.authenticatedContext(uid, { email: `${uid}@example.test` }).firestore();
const profile = (uid: string, role: string) => ({ nome: uid, email: `${uid}@example.test`, role, createdAt: serverTimestamp() });
const marker = (uid: string) => ({ uid, createdAt: serverTimestamp() });
const signup = (uid: string) => createProfile({ uid, email: `${uid}@example.test` }, uid, userDb(uid));

beforeAll(async () => {
  const rules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
  env = await initializeTestEnvironment({ projectId: 'demo-fincontrol', firestore: { rules } });
});
beforeEach(async () => { await env.clearFirestore(); });
afterAll(async () => { await env.cleanup(); });

describe('primeiro administrador', () => {
  it('cria apenas o primeiro perfil como admin e impede promoções', async () => {
    await assertSucceeds(signup('alice'));
    await assertSucceeds(signup('bob'));
    expect((await getDoc(doc(userDb('alice'), 'users', 'alice'))).data()?.role).toBe('admin');
    expect((await getDoc(doc(userDb('bob'), 'users', 'bob'))).data()?.role).toBe('user');
    await assertFails(updateDoc(doc(userDb('bob'), 'users', 'bob'), { role: 'admin' }));
    await assertFails(setDoc(doc(userDb('bob'), 'system', 'bootstrap'), marker('bob')));
    await assertFails(setDoc(doc(userDb('eve'), 'users', 'eve'), profile('eve', 'admin')));
  });

  describe('privacidade e validação do planejamento', () => {
    beforeEach(async () => {
      await env.withSecurityRulesDisabled(async (context) => {
        const database = context.firestore();
        await Promise.all(['alice', 'bob', 'admin'].map((uid) => setDoc(doc(database, 'users', uid), {
          ...profile(uid, uid === 'admin' ? 'admin' : 'user'),
        })));
      });
    });
    it('permite acesso apenas ao titular ou administrador', async () => {
      const alice = userDb('alice');
      const salary = doc(alice, 'users', 'alice', 'salarios', '2025-01');
      const settings = doc(alice, 'users', 'alice', 'settings', 'financeiro');
      await assertSucceeds(setDoc(salary, { valorCentavos: 100000, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
      await assertSucceeds(setDoc(settings, { limiteDespesas: 80, limiteCategoria: 30, updatedAt: serverTimestamp() }));
      await assertSucceeds(updateDoc(salary, { valorCentavos: 110000, updatedAt: serverTimestamp() }));
      await assertFails(getDoc(doc(userDb('bob'), 'users', 'alice', 'salarios', '2025-01')));
      await assertFails(getDoc(doc(userDb('bob'), 'users', 'alice', 'settings', 'financeiro')));
      await assertFails(updateDoc(doc(userDb('bob'), 'users', 'alice', 'salarios', '2025-01'), { valorCentavos: 1, updatedAt: serverTimestamp() }));
      await assertFails(deleteDoc(doc(userDb('bob'), 'users', 'alice', 'salarios', '2025-01')));
      await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'users', 'alice', 'salarios', '2025-01')));
      await assertSucceeds(getDoc(doc(userDb('admin'), 'users', 'alice', 'salarios', '2025-01')));
      await assertSucceeds(updateDoc(doc(userDb('admin'), 'users', 'alice', 'salarios', '2025-01'), { valorCentavos: 120000, updatedAt: serverTimestamp() }));
      await assertSucceeds(deleteDoc(salary));
    });
    it('rejeita salário ou limites inválidos e escritas em usuário desativado', async () => {
      const alice = userDb('alice');
      const newSalary = (month: string, value: number) => setDoc(doc(alice, 'users', 'alice', 'salarios', month), { valorCentavos: value, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      await assertFails(newSalary('2025-13', 100000));
      await assertFails(newSalary('2025-01', 0));
      await assertFails(newSalary('2025-02', 100.5));
      await assertFails(setDoc(doc(alice, 'users', 'alice', 'settings', 'financeiro'), { limiteDespesas: 101, limiteCategoria: 30, updatedAt: serverTimestamp() }));
      await env.withSecurityRulesDisabled(async (context) => {
        await updateDoc(doc(context.firestore(), 'users', 'alice'), { disabled: true });
      });
      await assertFails(setDoc(doc(userDb('admin'), 'users', 'alice', 'salarios', '2025-03'), { valorCentavos: 100, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
    });
    it('valida metadados Nubank e impede acesso de outro usuário', async () => {
      const alice = userDb('alice');
      const gasto = { userId: 'alice', data: new Date('2025-01-10T12:00:00Z'), nomeLoja: 'Loja',
        valorTotal: 60, parcelas: 3, valorParcela: 20, categoria: 'Outros', descricao: '',
        origem: 'nubank', parcelaReferencia: 2, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
      await assertSucceeds(setDoc(doc(alice, 'gastos', 'parcela'), gasto));
      await assertFails(getDoc(doc(userDb('bob'), 'gastos', 'parcela')));
      await assertFails(setDoc(doc(alice, 'gastos', 'invalid'), { ...gasto, parcelaReferencia: 4 }));
      await assertFails(setDoc(doc(alice, 'gastos', 'invalid2'), { ...gasto, tipoLancamento: 'estorno' }));
      const negativo = { ...gasto, parcelas: 1, valorTotal: 20, valorParcela: 20, tipoLancamento: 'estorno' };
      const { parcelaReferencia: _reference, ...semParcela } = negativo;
      await assertSucceeds(setDoc(doc(alice, 'gastos', 'estorno'), semParcela));
      await assertSucceeds(updateDoc(doc(alice, 'gastos', 'estorno'), { tipoLancamento: 'pagamento', updatedAt: serverTimestamp() }));
      await assertFails(updateDoc(doc(alice, 'gastos', 'estorno'), { tipoLancamento: 'outro', updatedAt: serverTimestamp() }));
    });
    it('permite um lote de importação Nubank sem abrir acesso a outro usuário', async () => {
      const alice = userDb('alice');
      const batch = writeBatch(alice);
      for (let i = 0; i < 6; i++) {
        batch.set(doc(alice, 'gastos', `importado-${i}`), {
          userId: 'alice', data: new Date('2025-01-10T12:00:00Z'), nomeLoja: 'Loja',
          valorTotal: 2996.04, parcelas: 12, valorParcela: 2996.04 / 12,
          categoria: 'Outros', descricao: '', origem: 'nubank', parcelaReferencia: 1,
          createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        });
      }
      await assertSucceeds(batch.commit());
      await assertFails(getDoc(doc(userDb('bob'), 'gastos', 'importado-0')));
    });
    it('aceita valores inteiros com parcelas fracionárias sem aceitar médias incorretas', async () => {
      const alice = userDb('alice');
      const gasto = { userId: 'alice', data: new Date('2025-01-10T12:00:00Z'), nomeLoja: 'Loja',
        valorTotal: 100, parcelas: 3, valorParcela: 100 / 3, categoria: 'Outros', descricao: '',
        origem: 'nubank', parcelaReferencia: 1, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
      await assertSucceeds(setDoc(doc(alice, 'gastos', 'fracionario'), gasto));
      await assertFails(setDoc(doc(alice, 'gastos', 'media-incorreta'), { ...gasto, valorParcela: 33 }));
      await assertSucceeds(setDoc(doc(alice, 'gastos', 'nubank-inteiro'), { ...gasto, parcelas: 8, valorParcela: 12.5 }));
      await assertSucceeds(setDoc(doc(alice, 'gastos', 'centavos'), { ...gasto, valorTotal: 0.57, parcelas: 57, valorParcela: 0.57 / 57 }));
      await assertFails(setDoc(doc(alice, 'gastos', 'abaixo-minimo'), { ...gasto, valorTotal: 0.56, parcelas: 57, valorParcela: 0.56 / 57 }));
    });
    it('permite data futura apenas em parcela de referência Nubank válida', async () => {
      const alice = userDb('alice');
      const gasto = { userId: 'alice', data: new Date(Date.now() + 60 * 86400000), nomeLoja: 'Loja',
        valorTotal: 100, parcelas: 4, valorParcela: 25, categoria: 'Outros', descricao: '',
        origem: 'nubank', parcelaReferencia: 2, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
      await assertSucceeds(setDoc(doc(alice, 'gastos', 'futuro'), gasto));
      await assertSucceeds(updateDoc(doc(alice, 'gastos', 'futuro'), { nomeLoja: 'Loja atualizada', updatedAt: serverTimestamp() }));
      const { parcelaReferencia: _reference, origem: _origin, ...manual } = gasto;
      await assertFails(setDoc(doc(alice, 'gastos', 'manual-futuro'), manual));
      await assertFails(setDoc(doc(alice, 'gastos', 'nubank-sem-parcela'), { ...manual, origem: 'nubank' }));
      await assertFails(setDoc(doc(alice, 'gastos', 'parcela-invalida'), { ...gasto, parcelaReferencia: 5 }));
    });
  });
  it('impede criar um marcador isolado ou em nome de outro usuário', async () => {
    const database = userDb('mallory');
    await assertFails(setDoc(doc(database, 'system', 'bootstrap'), marker('mallory')));
    const batch = writeBatch(database);
    batch.set(doc(database, 'system', 'bootstrap'), marker('someone-else'));
    batch.set(doc(database, 'users', 'mallory'), profile('mallory', 'admin'));
    await assertFails(batch.commit());
  });
  it('resolve cadastros simultâneos e permite repetir a conclusão do perfil', async () => {
    await Promise.all([assertSucceeds(signup('first')), assertSucceeds(signup('second'))]);
    const roles = await Promise.all(['first', 'second'].map(async (uid) => (await getDoc(doc(userDb(uid), 'users', uid))).data()?.role));
    expect(roles.sort()).toEqual(['admin', 'user']);
    const firstRole = (await getDoc(doc(userDb('first'), 'users', 'first'))).data()?.role;
    await assertSucceeds(signup('first'));
    expect((await getDoc(doc(userDb('first'), 'users', 'first'))).data()?.role).toBe(firstRole);
  });
});
