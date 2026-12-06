import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { collection, limit, onSnapshot, orderBy, query, type Timestamp } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { ref, uploadBytes } from 'firebase/storage';
import { Link } from 'react-router-dom';
import { Eye, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { db, functions, storage } from '../services/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useExpenses } from '../hooks/useExpenses';
import { currency, dateBR, friendlyError } from '../utils/formatters';
import type { Profile, Role } from '../types';
import { Button, Empty, Field, Input, Modal, Select } from '../components/ui';

type UserRow = Profile & { id: string };
type Log = { id: string; adminId: string; acao: string; entidadeId: string; timestamp: Timestamp };
const manage = httpsCallable(functions, 'manageUser');
export function Admin() {
  const { user } = useAuth();
  const { items: expenses, error: expenseError } = useExpenses(user?.uid, true);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [deleting, setDeleting] = useState<UserRow | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('user');
  const [busy, setBusy] = useState(false);
  const [photoTarget, setPhotoTarget] = useState<UserRow | null>(null);
  useEffect(() => {
    const unUsers = onSnapshot(collection(db, 'users'), (snap) => setUsers(snap.docs.map((x) => ({ id: x.id, ...x.data() } as UserRow))), (e) => setError(e.message));
    const unLogs = onSnapshot(query(collection(db, 'logs'), orderBy('timestamp', 'desc'), limit(30)), (snap) => setLogs(snap.docs.map((x) => ({ id: x.id, ...x.data() } as Log))), (e) => setError(e.message));
    return () => { unUsers(); unLogs(); };
  }, []);
  function showForm(row?: UserRow) {
    setEditing(row || null); setName(row?.nome || ''); setEmail(row?.email || ''); setPassword(''); setRole(row?.role || 'user'); setOpen(true);
  }
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      await manage(editing ? { action: 'update', uid: editing.id, nome: name.trim(), role } : { action: 'create', nome: name.trim(), email: email.trim(), password, role });
      toast.success(editing ? 'Usuário atualizado.' : 'Usuário criado.'); setOpen(false);
    } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); }
  }
  async function remove() {
    if (!deleting) return;
    setBusy(true);
    try { await manage({ action: 'delete', uid: deleting.id }); toast.success('Usuário e gastos excluídos.'); setDeleting(null); }
    catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); }
  }
  async function uploadPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !photoTarget) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      toast.error('Escolha uma imagem JPEG, PNG ou WebP de até 5 MB.'); return;
    }
    setBusy(true);
    const fotoPath = `users/${photoTarget.id}/profile/avatar`;
    try {
      await uploadBytes(ref(storage, fotoPath), file, { contentType: file.type });
      await manage({ action: 'photo', uid: photoTarget.id, fotoPath });
      toast.success('Foto atualizada.'); setPhotoTarget(null);
    } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); }
  }
  return <><div className="page-heading"><div><div className="breadcrumb">CONTA <span>/</span> ADMINISTRAÇÃO</div><h1>Painel administrativo</h1><p>Gerencie usuários e acompanhe suas atividades.</p></div><Button onClick={() => showForm()}><Plus size={18} /> Novo usuário</Button></div>
    {(error || expenseError) && <div className="error-box mb-5">{error || expenseError}</div>}
    <section className="panel"><div className="list-toolbar"><div><h2>Usuários</h2><p>{users.length} contas cadastradas</p></div></div>{users.length ? <div className="table-scroll"><table><thead><tr><th>USUÁRIO</th><th>PERFIL</th><th>CADASTRO</th><th>TOTAL COMPRADO</th><th>AÇÕES</th></tr></thead><tbody>{users.map((row) => <tr key={row.id}><td><strong>{row.nome}{row.disabled ? ' (desativado)' : ''}</strong><small>{row.email}</small></td><td><span className="category-badge">{row.role === 'admin' ? 'Admin' : 'Usuário'}</span></td><td>{row.createdAt ? dateBR(row.createdAt.toDate()) : '—'}</td><td>{currency(expenses.filter((x) => x.userId === row.id).reduce((sum, x) => sum + (x.tipoLancamento === 'pagamento' ? 0 : x.tipoLancamento === 'estorno' ? -x.valorTotal : x.valorTotal), 0))}</td><td><div className="flex gap-1"><Link className="icon-button" aria-label={`Ver dashboard de ${row.nome}`} to={`/?uid=${encodeURIComponent(row.id)}`}><Eye size={16} /></Link><button className="icon-button" aria-label={`Adicionar foto de ${row.nome}`} onClick={() => setPhotoTarget(row)}><ImagePlus size={16} /></button><button className="icon-button" aria-label={`Editar ${row.nome}`} disabled={row.id === user?.uid} onClick={() => showForm(row)}><Pencil size={16} /></button><button className="icon-button" aria-label={`Excluir ${row.nome}`} disabled={row.id === user?.uid} onClick={() => setDeleting(row)}><Trash2 size={16} /></button></div></td></tr>)}</tbody></table></div> : <Empty title="Nenhum usuário" text="As contas cadastradas aparecerão aqui." />}</section>
    <section className="panel mt-5"><div className="list-toolbar"><div><h2>Atividades administrativas</h2><p>Registro das ações realizadas</p></div></div>{logs.length ? <div className="table-scroll"><table><thead><tr><th>DATA</th><th>AÇÃO</th><th>ADMINISTRADOR</th><th>USUÁRIO</th></tr></thead><tbody>{logs.slice(0, 30).map((log) => <tr key={log.id}><td>{log.timestamp ? dateBR(log.timestamp.toDate()) : '—'}</td><td>{log.acao}</td><td>{users.find((u) => u.id === log.adminId)?.nome || log.adminId}</td><td>{users.find((u) => u.id === log.entidadeId)?.nome || log.entidadeId}</td></tr>)}</tbody></table></div> : <Empty title="Nenhuma atividade registrada" text="As ações administrativas aparecerão aqui." />}</section>
    <Modal open={open} onOpenChange={setOpen} title={editing ? 'Editar usuário' : 'Criar usuário'} description="Defina os dados e o perfil de acesso."><form onSubmit={submit} className="space-y-4"><Field label="Nome"><Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} /></Field>{!editing && <><Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field><Field label="Senha inicial"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required /></Field></>}<Field label="Perfil"><Select value={role} onChange={(e) => setRole(e.target.value as Role)}><option value="user">Usuário</option><option value="admin">Administrador</option></Select></Field><div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button><Button disabled={busy}>{busy ? 'Salvando...' : 'Salvar usuário'}</Button></div></form></Modal>
    <Modal open={!!deleting} onOpenChange={(value) => { if (!value) setDeleting(null); }} title="Excluir usuário?" description={`A conta de ${deleting?.nome || ''} e todos os seus gastos serão excluídos permanentemente.`}><div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setDeleting(null)}>Cancelar</Button><Button variant="danger" disabled={busy} onClick={remove}>{busy ? 'Excluindo...' : 'Excluir usuário'}</Button></div></Modal>
    <Modal open={!!photoTarget} onOpenChange={(value) => { if (!value) setPhotoTarget(null); }} title="Atualizar foto" description={`Selecione uma foto para ${photoTarget?.nome || ''}. JPEG, PNG ou WebP de até 5 MB.`}><Field label={busy ? 'Enviando foto...' : 'Arquivo de imagem'}><Input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={uploadPhoto} /></Field></Modal>
  </>;
}
