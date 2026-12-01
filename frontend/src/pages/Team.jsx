import { useState } from 'react';
import { Copy, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import DeptSelect from '../components/DeptSelect';
import { Badge, Btn, Card, Empty, Field, Notice, Progress, Spinner, fmtDate, inputCls, useAction, useLoad } from '../components/ui';

function Departments() {
  const { data, reload } = useLoad(() => api.get('/departments'));
  const [name, setName] = useState('');
  const [msg, run] = useAction(reload);
  return <Card title="Departments"><Notice {...msg} />
    <form className="my-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post('/departments', { name }); setName(''); }, 'Department added'); }}><input aria-label="Department name" required className={inputCls + ' mt-0'} placeholder="e.g. Operations" value={name} onChange={(e) => setName(e.target.value)} /><Btn>Add</Btn></form>
    {!data?.length ? <Empty>No departments have been defined.</Empty> : <ul className="flex flex-wrap gap-2">{data.map((d) => <li key={d._id} className="flex items-center gap-2 rounded-full border px-3 py-1 text-sm">{d.name}<button aria-label={`Remove ${d.name}`} className="text-red-700" onClick={() => window.confirm(`Remove ${d.name}? Existing records keep the name.`) && run(() => api.del(`/departments/${d._id}`), 'Department removed')}>×</button></li>)}</ul>}</Card>;
}
function AdminPeople() {
  const users = useLoad(() => api.get('/users'));
  const invites = useLoad(() => api.get('/auth/invitations'));
  const [f, setF] = useState({ email: '', role: 'employee', department: '' });
  const [link, setLink] = useState('');
  const [reset, setReset] = useState('');
  const [msg, run] = useAction(() => { users.reload(); invites.reload(); });
  const invite = (e) => { e.preventDefault(); run(async () => { const d = await api.post('/auth/invitations', f); setLink(d.inviteUrl); setF({ email: '', role: 'employee', department: '' }); }, 'Invitation created. Share the link below with the person.'); };
  return <>
    <Card title="Invite a user"><form onSubmit={invite} className="grid gap-3 md:grid-cols-4"><div className="md:col-span-4"><Notice {...msg} /></div>
      <Field label="Email"><input type="email" required className={inputCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      <Field label="Role"><select className={inputCls} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="employee">Employee</option><option value="manager">Manager</option></select></Field>
      <Field label="Department"><DeptSelect value={f.department} onChange={(v) => setF({ ...f, department: v })} /></Field>
      <div className="self-end"><Btn>Create invitation</Btn></div>
      {link && <div className="flex items-center gap-2 rounded bg-slate-50 p-2 text-sm md:col-span-4"><code className="min-w-0 flex-1 break-all">{link}</code><Btn type="button" variant="secondary" onClick={() => navigator.clipboard?.writeText(link)}><Copy size={14} />Copy</Btn></div>}</form>
      <p className="mt-2 text-xs text-slate-500">Email delivery is not built in: copy the link and send it yourself.</p></Card>
    <Card title="Pending invitations">{!invites.data?.length ? <Empty>No pending invitations.</Empty> : <ul className="space-y-2 text-sm">{invites.data.map((i) => <li key={i._id} className="flex items-center justify-between gap-2"><span>{i.email} · {i.role} {i.expired && <span className="text-red-700">(expired)</span>}</span><span className="flex gap-2"><Btn variant="secondary" onClick={() => navigator.clipboard?.writeText(i.inviteUrl)}>Copy link</Btn><Btn variant="danger" onClick={() => window.confirm('Revoke this invitation?') && run(() => api.del(`/auth/invitations/${i._id}`), 'Invitation revoked')}>Revoke</Btn></span></li>)}</ul>}</Card>
    <Departments />
    <Card title="People">{reset && <div className="mb-3 flex items-center gap-2 rounded bg-amber-50 p-2 text-sm"><span>Reset link (24h, single use):</span><code className="min-w-0 flex-1 break-all">{reset}</code><Btn type="button" variant="secondary" onClick={() => navigator.clipboard?.writeText(reset)}>Copy</Btn></div>}{users.loading ? <Spinner /> : users.error ? <Notice error={users.error} /> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-500"><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th /></tr></thead><tbody>{users.data.map((u) => <tr key={u._id} className="border-t"><td className="py-2">{u.name}</td><td>{u.email}</td>
      <td>{u.role === 'admin' ? 'Administrator' : <select aria-label={`Role for ${u.name}`} className="rounded border px-1 py-1" value={u.role} onChange={(e) => run(() => api.patch(`/users/${u._id}`, { role: e.target.value }), 'Role updated')}><option value="manager">Manager</option><option value="employee">Employee</option></select>}</td>
      <td>{u.active ? 'Active' : 'Deactivated'}</td><td>{u.role !== 'admin' && <Btn variant="secondary" onClick={() => run(async () => setReset((await api.post(`/users/${u._id}/reset-link`)).resetUrl), 'Reset link created')}>Reset link</Btn>}{' '}{u.role !== 'admin' && <Btn variant="secondary" onClick={() => window.confirm(`${u.active ? 'Deactivate' : 'Reactivate'} ${u.name}?`) && run(() => api.patch(`/users/${u._id}`, { active: !u.active }), 'User updated')}>{u.active ? 'Deactivate' : 'Reactivate'}</Btn>}</td></tr>)}</tbody></table></div>}</Card>
  </>;
}

function Analysis({ userId }) {
  const { data, error } = useLoad(() => api.get(`/analytics/employee/${userId}`), [userId]);
  if (error || !data) return null;
  const s = data.tasks.byStatus;
  return <p className="mb-3 rounded bg-slate-50 p-2 text-sm">Tasks: {data.tasks.total} total · {s['In Progress']} in progress · {s.Blocked} blocked · {s.Completed} completed · {data.tasks.overdue.length} overdue · {data.goals.length} goals</p>;
}
function Portfolio({ userId }) {
  const goals = useLoad(() => api.get(`/goals?userId=${userId}`), [userId]);
  const entries = useLoad(() => api.get(`/portfolio?userId=${userId}`), [userId]);
  if (goals.error) return <Notice error={`${goals.error}. Portfolios are visible once the employee has a task in one of your projects.`} />;
  return <div><Analysis userId={userId} /><div className="grid gap-4 md:grid-cols-2 text-sm">
    <div><h3 className="mb-2 font-medium">Goals</h3>{!goals.data?.length ? <Empty>No goals recorded.</Empty> : goals.data.map((g) => <div key={g._id} className="mb-2"><div className="flex justify-between"><span>{g.title}</span><span>{g.progress}%</span></div><Progress value={g.progress} /></div>)}</div>
    <div><h3 className="mb-2 font-medium">Work history</h3>{!entries.data?.length ? <Empty>No portfolio entries.</Empty> : <ul className="space-y-2">{entries.data.map((e) => <li key={e._id}><Badge>{e.type}</Badge> <span className="text-slate-400">{fmtDate(e.createdAt)}</span><p>{e.content}</p></li>)}</ul>}</div></div></div>;
}

function FeedbackItem({ f, onChange }) {
  const [text, setText] = useState(f.content);
  const [msg, run] = useAction(onChange);
  const shared = f.status === 'shared';
  return <li className="rounded border border-slate-200 p-3"><div className="mb-2 flex flex-wrap items-center gap-2 text-sm"><b>{f.employeeId?.name}</b><Badge>{shared ? 'Shared' : 'Draft'}</Badge>{f.aiDraft && <span className="text-xs text-slate-500">AI-assisted draft — review before sharing</span>}</div>
    <Notice {...msg} />
    <textarea aria-label="Feedback text" className={inputCls} rows={shared ? 3 : 8} disabled={shared} value={text} onChange={(e) => setText(e.target.value)} />
    {!shared && <div className="mt-2 flex gap-2"><Btn variant="secondary" onClick={() => run(() => api.patch(`/feedback/${f._id}`, { content: text }), 'Draft saved')}>Save draft</Btn>
      <Btn onClick={() => window.confirm(`Share this with ${f.employeeId?.name}? They will be able to read it.`) && run(() => api.patch(`/feedback/${f._id}`, { content: text, status: 'shared' }), 'Shared with employee')}>Approve and share</Btn>
      <Btn variant="danger" onClick={() => window.confirm('Delete this draft?') && run(() => api.del(`/feedback/${f._id}`), 'Draft deleted')}>Delete</Btn></div>}</li>;
}

function ManagerPeople() {
  const emps = useLoad(() => api.get('/users'));
  const fb = useLoad(() => api.get('/feedback'));
  const [open, setOpen] = useState(null);
  const [msg, run] = useAction(fb.reload);
  return <>
    <Notice {...msg} />
    <Card title="Employees">{emps.loading ? <Spinner /> : emps.error ? <Notice error={emps.error} /> : !emps.data.length ? <Empty>No employees have been added.</Empty> : <ul className="divide-y">{emps.data.map((u) => <li key={u._id} className="py-3"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{u.name}</span>
      <span className="flex gap-2"><Btn variant="secondary" onClick={() => setOpen(open === u._id ? null : u._id)}>{open === u._id ? 'Hide portfolio' : 'View portfolio'}</Btn>
        <Btn variant="secondary" onClick={() => run(() => api.post('/feedback', { employeeId: u._id, content: 'Write your feedback here…' }), 'Draft created below')}>Write feedback</Btn>
        <Btn onClick={() => run(() => api.post('/ai/review-draft', { employeeId: u._id }), 'AI draft created below. Review and edit it before sharing.')}><Sparkles size={14} />AI review draft</Btn></span></div>
      {open === u._id && <div className="mt-3"><Portfolio userId={u._id} /></div>}</li>)}</ul>}
      <p className="mt-3 text-xs text-slate-500">Feedback, reviews and portfolios are available for employees who have a task in one of your projects.</p></Card>
    <Card title="Feedback and performance reviews">{fb.loading ? <Spinner /> : !fb.data?.length ? <Empty>No feedback has been written yet.</Empty> : <ul className="space-y-3">{fb.data.map((f) => <FeedbackItem key={f._id + f.status} f={f} onChange={fb.reload} />)}</ul>}</Card>
  </>;
}
export default function Team() {
  const { user } = useAuth();
  return <><h1 className="text-xl font-semibold">People</h1>{user.role === 'admin' ? <AdminPeople /> : <ManagerPeople />}</>;
}
