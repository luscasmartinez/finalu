import { Navigate, Route, Routes } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { lazy, Suspense } from 'react';
import { useAuth } from './contexts/AuthContext';
import { auth } from './services/firebase';
import { Layout } from './components/Layout';
import { CompleteProfile } from './components/CompleteProfile';
import { Button } from './components/ui';
import { AuthPage } from './pages/AuthPages';
const Dashboard = lazy(() => import('./pages/Dashboard').then((module) => ({ default: module.Dashboard })));
const Expenses = lazy(() => import('./pages/Expenses').then((module) => ({ default: module.Expenses })));
const ImportPage = lazy(() => import('./pages/Import').then((module) => ({ default: module.ImportPage })));
const Savings = lazy(() => import('./pages/Savings').then((module) => ({ default: module.Savings })));
const SalaryPage = lazy(() => import('./pages/Salary').then((module) => ({ default: module.SalaryPage })));
const ProfilePage = lazy(() => import('./pages/Profile').then((module) => ({ default: module.ProfilePage })));
const Admin = lazy(() => import('./pages/Admin').then((module) => ({ default: module.Admin })));

function Protected() {
  const { user, profile, loading, error } = useAuth();
  if (loading) return <div className="center-screen">Carregando sua conta...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!profile) return <CompleteProfile user={user} error={error} />;
  if (profile.disabled) return <div className="center-screen"><div><p>Esta conta está desativada.</p><Button className="mt-4" onClick={() => void signOut(auth)}>Sair da conta</Button></div></div>;
  return <Layout />;
}
function AdminRoute() {
  const { admin } = useAuth();
  return admin ? <Admin /> : <Navigate to="/" replace />;
}
export default function App() {
  return <Suspense fallback={<div className="center-screen">Carregando...</div>}><Routes><Route path="/login" element={<AuthPage mode="login" />} /><Route path="/cadastro" element={<AuthPage mode="register" />} /><Route path="/recuperar" element={<AuthPage mode="reset" />} /><Route element={<Protected />}><Route index element={<Dashboard />} /><Route path="/gastos" element={<Expenses />} /><Route path="/salario" element={<SalaryPage />} /><Route path="/importar" element={<ImportPage />} /><Route path="/economia" element={<Savings />} /><Route path="/perfil" element={<ProfilePage />} /><Route path="/admin" element={<AdminRoute />} /></Route><Route path="*" element={<Navigate to="/" replace />} /></Routes></Suspense>;
}
