import { useState, type FormEvent } from 'react';
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowUpRight, ChartNoAxesCombined, CircleCheck } from 'lucide-react';
import { toast } from 'sonner';
import { auth, configured } from '../services/firebase';
import { createProfile } from '../services/profiles';
import { useAuth } from '../contexts/AuthContext';
import { friendlyError } from '../utils/formatters';
import { Button, Field, Input } from '../components/ui';

export function AuthPage({ mode }: { mode: 'login' | 'register' | 'reset' }) {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  if (user && profile) return <Navigate to="/" replace />;
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        toast.success('Se o email estiver cadastrado, enviaremos as instruções de recuperação.');
      } else if (mode === 'register') {
        if (!name.trim()) throw new Error('Informe seu nome.');
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        try { await updateProfile(credential.user, { displayName: name.trim() }); }
        catch (error) { toast.error(`Não foi possível salvar o nome no Authentication: ${friendlyError(error)}`); }
        try {
          await createProfile(credential.user, name);
        } catch (error) {
          throw new Error(`Sua conta foi criada no Authentication, mas o perfil no Firestore não foi concluído: ${friendlyError(error)} Verifique se o Firestore está criado e se as regras foram publicadas; depois entre para concluir o perfil.`);
        }
        toast.success('Conta criada com sucesso!');
        navigate('/');
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        navigate('/');
      }
    } catch (error) { const message = friendlyError(error); setFormError(message); toast.error(message, { duration: 10000 }); }
    finally { setBusy(false); }
  }
  return <div className="auth-page">
    <div className="auth-left">
      <Link to="/login" className="brand"><span className="brand-mark"><ChartNoAxesCombined size={21} /></span> fincontrol<span className="brand-dot">.</span></Link>
      <div className="auth-copy"><span className="eyebrow light">SUA VIDA FINANCEIRA, MAIS LEVE</span><h1>Mais clareza para o seu dinheiro<span>.</span></h1><p>Organize seus gastos, acompanhe seus hábitos e faça escolhas melhores para o seu futuro.</p>
        <div className="auth-features"><div><CircleCheck size={18} /> Tudo em um só lugar</div><div><CircleCheck size={18} /> Insights para economizar</div><div><CircleCheck size={18} /> Seus dados protegidos</div></div>
      </div>
      <div className="auth-bottom">© {new Date().getFullYear()} FinControl <span>Feito para seus planos.</span></div>
    </div>
    <div className="auth-right"><div className="auth-form">
      <div className="mobile-brand"><ChartNoAxesCombined size={20} /> fincontrol.</div>
      <span className="eyebrow">BEM-VINDO AO FINCONTROL</span>
      <h2>{mode === 'login' ? 'Bom ter você de volta!' : mode === 'register' ? 'Comece sua jornada' : 'Recuperar senha'}</h2>
      <p className="text-muted text-sm leading-6">{mode === 'login' ? 'Entre na sua conta para cuidar das suas finanças.' : mode === 'register' ? 'Crie sua conta e dê o primeiro passo para uma vida financeira mais organizada.' : 'Informe seu email para receber as instruções de recuperação.'}</p>
      {!configured && <div className="notice mt-5">Configure as variáveis de ambiente do Firebase antes de usar a aplicação.</div>}
      {formError && <div className="error-box mt-5" role="alert">{formError}</div>}
      {user && !profile && <div className="notice mt-5">Sua conta está conectada, mas o perfil precisa ser concluído. <Link className="text-link" to="/">Concluir perfil</Link></div>}
      <form onSubmit={submit} className="mt-8 space-y-4">
        {mode === 'register' && <Field label="Nome completo"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Como podemos chamar você?" required maxLength={100} /></Field>}
        <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" autoComplete="email" required /></Field>
        {mode !== 'reset' && <Field label="Senha"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required /></Field>}
        {mode === 'login' && <div className="text-right"><Link className="text-link text-sm" to="/recuperar">Esqueceu sua senha?</Link></div>}
        <Button className="w-full !mt-6" disabled={busy || !configured}>{busy ? 'Aguarde...' : mode === 'login' ? 'Entrar na minha conta' : mode === 'register' ? 'Criar minha conta' : 'Enviar instruções'} <ArrowUpRight size={17} /></Button>
      </form>
      <p className="mt-7 text-center text-sm text-muted">{mode === 'login' ? <>Ainda não tem uma conta? <Link className="text-link" to="/cadastro">Criar conta</Link></> : <>Já tem uma conta? <Link className="text-link" to="/login">Fazer login</Link></>}</p>
    </div></div>
  </div>;
}
