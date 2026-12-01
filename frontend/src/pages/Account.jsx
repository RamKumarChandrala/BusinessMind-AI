import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Btn, Card, Field, Notice, inputCls, useAction } from '../components/ui';
export default function Account() {
  const { user, setUser } = useAuth();
  const [f, setF] = useState({ name: user.name, currentPassword: '', password: '' });
  const [msg, run] = useAction();
  const save = (e) => { e.preventDefault(); run(async () => { const body = { name: f.name }; if (f.password) Object.assign(body, { password: f.password, currentPassword: f.currentPassword }); const d = await api.patch('/auth/me', body); setUser(d.user); setF({ ...f, currentPassword: '', password: '' }); }, 'Account updated'); };
  return (
    <Card title="Account settings"><form onSubmit={save} className="max-w-md space-y-3"><Notice {...msg} />
      <p className="text-sm text-slate-500">{user.email}</p>
      <Field label="Name"><input className={inputCls} required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Current password (only to change it)"><input className={inputCls} type="password" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} /></Field>
      <Field label="New password"><input className={inputCls} type="password" minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      <Btn>Save changes</Btn></form></Card>
  );
}
