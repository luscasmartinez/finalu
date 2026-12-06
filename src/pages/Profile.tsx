import { useEffect, useState, type FormEvent } from 'react';
import { updateProfile } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { getBlob, ref } from 'firebase/storage';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { db, storage } from '../services/firebase';
import { friendlyError } from '../utils/formatters';
import { Button, Field, Input } from '../components/ui';

export function ProfilePage() {
  const { user, profile, admin } = useAuth();
  const [name, setName] = useState(profile?.nome || '');
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState('');
  useEffect(() => {
    if (!profile?.fotoPath) return;
    let active = true;
    let url = '';
    getBlob(ref(storage, profile.fotoPath)).then((blob) => {
      if (active) { url = URL.createObjectURL(blob); setPhoto(url); }
    }).catch((error: unknown) => toast.error(`Não foi possível carregar a foto: ${friendlyError(error)}`));
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [profile?.fotoPath]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!user || !name.trim()) { toast.error('Informe seu nome.'); return; }
    setBusy(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), { nome: name.trim() });
      await updateProfile(user, { displayName: name.trim() });
      toast.success('Perfil atualizado.');
    } catch (error) { toast.error(friendlyError(error)); } finally { setBusy(false); }
  }
  return <><div className="page-heading"><div><div className="breadcrumb">CONTA <span>/</span> MEU PERFIL</div><h1>Meu perfil</h1><p>Suas informações em um só lugar.</p></div></div><section className="panel max-w-2xl p-6"><div className="profile-header">{photo || profile?.fotoUrl ? <img className="profile-avatar" src={photo || profile?.fotoUrl} alt="Foto do perfil" /> : <div className="profile-avatar">{profile?.nome.charAt(0).toUpperCase()}</div>}<div><h2>{profile?.nome}</h2><p className="text-sm text-muted">{admin ? 'Administrador' : 'Conta pessoal'}</p></div></div><form className="mt-6 space-y-4" onSubmit={submit}><Field label="Nome completo"><Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} /></Field><Field label="Email"><Input value={profile?.email || ''} disabled /></Field><Field label="Perfil de acesso"><Input value={admin ? 'Administrador' : 'Usuário'} disabled /></Field><p className="text-xs text-muted">Fotos são gerenciadas por administradores conforme as regras de armazenamento.</p><Button disabled={busy}>{busy ? 'Salvando...' : 'Salvar alterações'}</Button></form></section></>;
}
