import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Badge, Btn, Card, Empty, Field, Notice, Progress, Spinner, fmtDate, inputCls, toInput, useAction, useLoad } from '../components/ui';

function TaskRow({ t, role, onChange }) {
  const [f, setF] = useState({ status: t.status, completion: t.completion, notes: t.notes, blockers: t.blockers });
  useEffect(() => setF({ status: t.status, completion: t.completion, notes: t.notes, blockers: t.blockers }), [t]);
  const [msg, run] = useAction(onChange);
  const editable = role !== 'admin';
  const overdue = t.status !== 'Completed' && t.dueDate && new Date(t.dueDate) < new Date();
  return <Card title={<span className="flex flex-wrap items-center gap-2">{t.title}<Badge>{t.status}</Badge><Badge>{t.priority}</Badge>{overdue && <span className="text-xs text-red-700">Overdue</span>}</span>}>
    <p className="text-sm text-slate-500">{t.projectId?.title} · {t.assigneeId?.name} · due {fmtDate(t.dueDate)}</p>
    {t.description && <p className="mt-2 text-sm">{t.description}</p>}
    <div className="mt-2"><Progress value={t.completion} /></div>
    {editable ? <div className="mt-3 grid gap-3 md:grid-cols-2"><Notice {...msg} />
      <Field label="Status"><select className={inputCls} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{['Not Started', 'In Progress', 'Blocked', 'Completed'].map((s) => <option key={s}>{s}</option>)}</select></Field>
      <Field label={`Completion: ${f.completion}%`}><input type="range" className="mt-3 w-full" min="0" max="100" step="5" value={f.completion} onChange={(e) => setF({ ...f, completion: Number(e.target.value) })} /></Field>
      <Field label="Progress notes"><textarea className={inputCls} rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      <Field label="Blockers"><textarea className={inputCls} rows={2} value={f.blockers} onChange={(e) => setF({ ...f, blockers: e.target.value })} /></Field>
      <div className="flex gap-2"><Btn onClick={() => run(() => api.patch(`/tasks/${t._id}`, f), 'Task updated')}>Save</Btn>
        {role === 'manager' && <Btn variant="danger" onClick={() => window.confirm(`Delete "${t.title}"?`) && run(() => api.del(`/tasks/${t._id}`), 'Task deleted')}>Delete</Btn>}</div></div>
      : <p className="mt-2 text-sm text-slate-600">{t.notes && `Notes: ${t.notes}`} {t.blockers && `Blockers: ${t.blockers}`}</p>}
  </Card>;
}

function NewTask({ projects, onCreated }) {
  const { data: people } = useLoad(() => api.get('/users'));
  const blank = { projectId: projects[0]._id, assigneeId: '', title: '', description: '', priority: 'Medium', startDate: '', dueDate: '' };
  const [f, setF] = useState(blank);
  const [msg, run] = useAction(onCreated);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = (e) => { e.preventDefault(); run(async () => { await api.post('/tasks', { ...f, startDate: f.startDate || undefined, dueDate: f.dueDate || undefined }); setF(blank); }, 'Task created'); };
  return <Card title="Assign a task"><form onSubmit={submit} className="grid gap-3 md:grid-cols-3"><div className="md:col-span-3"><Notice {...msg} /></div>
    <Field label="Project"><select className={inputCls} value={f.projectId} onChange={set('projectId')}>{projects.map((p) => <option key={p._id} value={p._id}>{p.title}</option>)}</select></Field>
    <Field label="Assign to"><select className={inputCls} required value={f.assigneeId} onChange={set('assigneeId')}><option value="">Select employee…</option>{(people || []).map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}</select></Field>
    <Field label="Title"><input className={inputCls} required value={f.title} onChange={set('title')} /></Field>
    <Field label="Description"><input className={inputCls} value={f.description} onChange={set('description')} /></Field>
    <Field label="Priority"><select className={inputCls} value={f.priority} onChange={set('priority')}>{['Low', 'Medium', 'High', 'Critical'].map((p) => <option key={p}>{p}</option>)}</select></Field>
    <div className="grid grid-cols-2 gap-2"><Field label="Start"><input type="date" className={inputCls} value={f.startDate} onChange={set('startDate')} /></Field><Field label="Due"><input type="date" className={inputCls} value={f.dueDate} onChange={set('dueDate')} /></Field></div>
    <div><Btn>Create task</Btn></div>
    {people && !people.length && <p className="text-sm text-slate-500 md:col-span-3">No employees have been added yet. Ask your administrator to invite employees.</p>}</form></Card>;
}

export default function Tasks() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useLoad(() => api.get('/tasks'));
  const { data: projects } = useLoad(() => (user.role === 'manager' ? api.get('/projects') : Promise.resolve([])), [user.role]);
  const active = (projects || []).filter((p) => p.managerId?._id === user.id && ['In Progress', 'On Hold'].includes(p.status));
  const [filter, setFilter] = useState('All');
  const shown = (data || []).filter((t) => filter === 'All' || t.status === filter);
  return <>
    <div className="flex items-center justify-between"><h1 className="text-xl font-semibold">Tasks</h1>
      <select aria-label="Filter by status" className="rounded-md border border-slate-300 px-2 py-2 text-sm" value={filter} onChange={(e) => setFilter(e.target.value)}>{['All', 'Not Started', 'In Progress', 'Blocked', 'Completed'].map((s) => <option key={s}>{s}</option>)}</select></div>
    {user.role === 'manager' && (active.length ? <NewTask projects={active} onCreated={reload} /> : <Card><Empty>Take a project from the Projects page to start assigning tasks.</Empty></Card>)}
    {loading ? <Spinner /> : error ? <Notice error={error} /> : !shown.length ? <Card><Empty>{user.role === 'employee' ? 'No tasks are currently assigned to you.' : 'No tasks match.'}</Empty></Card> : <div className="space-y-4">{shown.map((t) => <TaskRow key={t._id} t={t} role={user.role} onChange={reload} />)}</div>}
  </>;
}
