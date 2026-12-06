import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { ChartNoAxesCombined, LayoutDashboard, ReceiptText, Upload, Lightbulb, UsersRound, Settings, LogOut, ChevronRight, CircleDollarSign } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { auth } from '../services/firebase';
import { friendlyError } from '../utils/formatters';

export function Layout() {
  const { profile, admin } = useAuth();
  const navigate = useNavigate();
  const links = [
    { to: '/', label: 'Visão geral', short: 'Início', icon: LayoutDashboard },
    { to: '/gastos', label: 'Meus gastos', short: 'Gastos', icon: ReceiptText },
    { to: '/salario', label: 'Salário e planejamento', short: 'Salário', icon: CircleDollarSign },
    { to: '/importar', label: 'Importar planilha', short: 'Importar', icon: Upload },
    { to: '/economia', label: 'Análise de economia', short: 'Economia', icon: Lightbulb },
    ...(admin ? [{ to: '/admin', label: 'Administração', short: 'Admin', icon: UsersRound }] : []),
  ];
  async function logout() {
    try { await signOut(auth); navigate('/login'); } catch (error) { toast.error(friendlyError(error)); }
  }
  return <div className="app-shell">
    <aside className="sidebar">
      <NavLink to="/" className="brand"><span className="brand-mark"><ChartNoAxesCombined size={20} /></span> fincontrol<span className="brand-dot">.</span></NavLink>
      <div className="sidebar-label">MENU PRINCIPAL</div>
      <nav className="nav-links" aria-label="Menu principal">{links.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Icon size={19} /><span>{label}</span><ChevronRight className="nav-arrow" size={15} /></NavLink>)}</nav>
      <div className="sidebar-bottom">
        <div className="sidebar-note"><div className="note-icon"><Lightbulb size={17} /></div><strong>Um passo de cada vez.</strong><p>Pequenas escolhas hoje, grandes conquistas amanhã.</p></div>
        <NavLink to="/perfil" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Settings size={19} /> <span>Meu perfil</span></NavLink>
        <button className="nav-link w-full" onClick={logout}><LogOut size={19} /> <span>Sair da conta</span></button>
        <div className="sidebar-user"><div className="avatar">{profile?.nome?.charAt(0).toUpperCase() || 'U'}</div><div className="min-w-0"><strong>{profile?.nome}</strong><span>{profile?.email}</span></div></div>
      </div>
    </aside>
    <div className="main-wrap"><header className="topbar"><span>Seu espaço financeiro <span className="topbar-separator">/</span> <strong>FinControl</strong></span><div className="topbar-user"><span className="online-dot" /> {profile?.nome?.split(' ')[0]}</div></header><main className="main-content"><Outlet /></main></div>
    <nav className="mobile-nav" aria-label="Navegação móvel">{links.slice(0, 5).map(({ to, short, icon: Icon }) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => isActive ? 'active' : ''}><Icon size={20} /><span>{short}</span></NavLink>)}<NavLink to={admin ? '/admin' : '/perfil'}><span>{admin ? <UsersRound size={20} /> : <Settings size={20} />}</span><span>{admin ? 'Admin' : 'Perfil'}</span></NavLink></nav>
  </div>;
}
