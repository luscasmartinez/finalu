import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, configured } from '../services/firebase';
import type { Profile } from '../types';

interface AuthState { user: User | null; profile: Profile | null; admin: boolean; loading: boolean; error: string | null }
const Context = createContext<AuthState>({ user: null, profile: null, admin: false, loading: true, error: null });
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, profile: null, admin: false, loading: configured, error: configured ? null : 'Configure as variáveis de ambiente do Firebase para começar.' });
  useEffect(() => {
    if (!configured) return;
    let unsubscribeProfile: (() => void) | undefined;
    let generation = 0;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const current = ++generation;
      unsubscribeProfile?.();
      if (!user) { setState({ user: null, profile: null, admin: false, loading: false, error: null }); return; }
      try {
        const token = await user.getIdTokenResult();
        if (current !== generation) return;
        unsubscribeProfile = onSnapshot(doc(db, 'users', user.uid), (snapshot) => {
          const profile = snapshot.exists() ? snapshot.data() as Profile : null;
          setState({ user, profile, admin: profile?.disabled !== true && (profile?.role === 'admin' || (token.claims.admin === true && !profile?.adminClaimRevoked)), loading: false, error: profile ? null : 'Perfil ainda não concluído.' });
        }, (error) => setState({ user, profile: null, admin: false, loading: false, error: error.message }));
      } catch (error) {
        if (current !== generation) return;
        setState({ user, profile: null, admin: false, loading: false, error: error instanceof Error ? error.message : 'Erro ao carregar sessão.' });
      }
    });
    return () => { generation++; unsubscribeProfile?.(); unsubscribe(); };
  }, []);
  return <Context.Provider value={state}>{children}</Context.Provider>;
}
export const useAuth = () => useContext(Context);
