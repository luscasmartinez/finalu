import { useState, type FormEvent } from 'react';
import { signOut, type User } from 'firebase/auth';
import { toast } from 'sonner';
import { auth } from '../services/firebase';
import { createProfile } from '../services/profiles';
import { friendlyError } from '../utils/formatters';
import { Button, Field, Input } from './ui';

export function CompleteProfile({ user, error }: { user: User; error: string | null }) {
  const [name, setName] = useState(user.displayName || '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(error || '');
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await createProfile(user, name);
      toast.success('Perfil concluído.');
      window.location.reload();
    } catch (err) {
      setMessage(`Não foi possível concluir o perfil: ${friendlyError(err)} Confirme se o Firestore foi criado e se as regras foram publicadas.`);
    } finally { setBusy(false); }
  }
  async function logout() {
    try { await signOut(auth); } catch (err) { setMessage(friendlyError(err)); }
  }
  return <div className="center-screen"><div className="panel w-full max-w-md p-6 text-left">
    <h1 className="text-xl font-bold text-ink">Concluir cadastro</h1>
    <p className="mt-2 text-sm text-muted">Sua conta de email existe. Conclua o perfil para acessar o FinControl.</p>
    {message && <div className="error-box mt-4" role="alert">{message}</div>}
    <form className="mt-5 space-y-4" onSubmit={submit}>
      <Field label="Nome completo"><Input value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} /></Field>
      <div className="flex flex-wrap gap-2"><Button disabled={busy}>{busy ? 'Salvando...' : 'Concluir perfil'}</Button><Button type="button" variant="secondary" onClick={logout}>Sair</Button></div>
    </form>
  </div></div>;
}
