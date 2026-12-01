import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { appConfig } from '../config/app.config';
import { api } from '../services/api';
import { Btn, Field, Notice, inputCls } from '../components/ui';

function Shell({ title, children, footer }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-semibold text-slate-900">{appConfig.name}</h1>
        <p className="mb-6 text-sm text-slate-500">{appConfig.motto}</p>
        <div className="rounded-lg border border-slate-200 bg-white p-6"><h2 className="mb-4 text-lg font-semibold">{title}</h2>{children}</div>
        <p className="mt-4 text-center text-sm text-slate-500">{footer}</p>
      </div>
    </div>
  );
}
function useForm(initial, submit) {
  const [v, setV] = useState(initial); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const onSubmit = async (e) => { e.preventDefault(); setError(''); setBusy(true); try { await submit(v); } catch (err) { setError(err.message); } finally { setBusy(false); } };
  return { v, set, error, busy, onSubmit };
}
const Input = ({ label, ...p }) => <Field label={label}><input className={inputCls} required {...p} /></Field>;

export function Login() {
  const { user, login } = useAuth();
  const f = useForm({ email: '', password: '' }, (v) => login(v.email, v.password));
  if (user) return <Navigate to="/" replace />;
  return (
    <Shell title="Sign in" footer={<>New organization? <Link className="text-teal-700 underline" to="/register">Create your workspace</Link></>}>
      <form onSubmit={f.onSubmit} className="space-y-3"><Notice error={f.error} />
        <Input label="Email" type="email" autoComplete="email" value={f.v.email} onChange={f.set('email')} />
        <Input label="Password" type="password" autoComplete="current-password" value={f.v.password} onChange={f.set('password')} />
        <Btn disabled={f.busy} className="w-full">Sign in</Btn>
        <p className="text-xs text-slate-500">Forgot your password? Ask your administrator for a reset link.</p></form>
    </Shell>
  );
}
export function RegisterOrg() {
  const { user, registerOrg } = useAuth();
  const f = useForm({ organizationName: '', name: '', email: '', password: '' }, (v) => registerOrg(v));
  if (user) return <Navigate to="/" replace />;
  return (
    <Shell title="Create your organization" footer={<>Already registered? <Link className="text-teal-700 underline" to="/login">Sign in</Link></>}>
      <form onSubmit={f.onSubmit} className="space-y-3"><Notice error={f.error} />
        <Input label="Organization name" value={f.v.organizationName} onChange={f.set('organizationName')} />
        <Input label="Your name (Administrator / CEO)" value={f.v.name} onChange={f.set('name')} />
        <Input label="Email" type="email" value={f.v.email} onChange={f.set('email')} />
        <Input label="Password (min. 8 characters)" type="password" minLength={8} value={f.v.password} onChange={f.set('password')} />
        <Btn disabled={f.busy} className="w-full">Create organization</Btn></form>
    </Shell>
  );
}
export function ResetPassword() {
  const { token } = useParams(); const nav = useNavigate();
  const [info, setInfo] = useState(null); const [loadErr, setLoadErr] = useState('');
  useEffect(() => { api.get(`/auth/reset-password/${token}`).then(setInfo).catch((e) => setLoadErr(e.message)); }, [token]);
  const f = useForm({ password: '' }, async (v) => { await api.post('/auth/reset-password', { token, password: v.password }); nav('/login'); });
  return (
    <Shell title="Reset your password" footer={<Link className="text-teal-700 underline" to="/login">Back to sign in</Link>}>
      {loadErr ? <Notice error={loadErr} /> : !info ? <p className="text-sm text-slate-500">Checking link…</p> : (
        <form onSubmit={f.onSubmit} className="space-y-3"><p className="text-sm text-slate-600">New password for {info.email}.</p><Notice error={f.error} />
          <Input label="New password (min. 8 characters)" type="password" minLength={8} value={f.v.password} onChange={f.set('password')} />
          <Btn disabled={f.busy} className="w-full">Set password</Btn></form>)}
    </Shell>
  );
}
export function AcceptInvite() {
  const { token } = useParams(); const nav = useNavigate(); const { acceptInvite } = useAuth();
  const [info, setInfo] = useState(null); const [loadErr, setLoadErr] = useState('');
  useEffect(() => { api.get(`/auth/invitations/token/${token}`).then(setInfo).catch((e) => setLoadErr(e.message)); }, [token]);
  const f = useForm({ name: '', password: '' }, async (v) => { await acceptInvite({ token, ...v }); nav('/'); });
  return (
    <Shell title="Join your team" footer={<Link className="text-teal-700 underline" to="/login">Back to sign in</Link>}>
      {loadErr ? <Notice error={loadErr} /> : !info ? <p className="text-sm text-slate-500">Checking invitation…</p> : (
        <form onSubmit={f.onSubmit} className="space-y-3"><p className="text-sm text-slate-600">Join <b>{info.organization}</b> as {info.role} ({info.email}).</p><Notice error={f.error} />
          <Input label="Your name" value={f.v.name} onChange={f.set('name')} />
          <Input label="Choose a password (min. 8 characters)" type="password" minLength={8} value={f.v.password} onChange={f.set('password')} />
          <Btn disabled={f.busy} className="w-full">Create account</Btn></form>)}
    </Shell>
  );
}
