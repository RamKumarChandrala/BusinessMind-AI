import { useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import DeptSelect from '../components/DeptSelect';
import { Milestones, Report } from '../components/ProjectExtras';
import { Badge, Btn, Card, Empty, Field, Notice, Progress, Spinner, fmtDate, inputCls, toInput, useAction, useLoad } from '../components/ui';

const EMPTY = { title: '', description: '', objectives: '', expectedOutcomes: '', department: '', priority: 'Medium', deadline: '' };
function ProjectForm({ initial, onSaved, onCancel }) {
  const [f, setF] = useState({ ...EMPTY, ...initial, deadline: toInput(initial?.deadline) });
  const [msg, run] = useAction(onSaved);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = (e) => { e.preventDefault(); const body = { ...f, deadline: f.deadline || null }; run(() => (initial?._id ? api.patch(`/projects/${initial._id}`, body) : api.post('/projects', body)), 'Project saved'); };
  return <Card title={initial?._id ? 'Edit project' : 'New project'}><form onSubmit={submit} className="grid gap-3 md:grid-cols-2"><div className="md:col-span-2"><Notice {...msg} /></div>
    <Field label="Title"><input className={inputCls} required value={f.title} onChange={set('title')} /></Field>
    <Field label="Department"><DeptSelect value={f.department} onChange={(v) => setF({ ...f, department: v })} /></Field>
    <Field label="Description"><textarea className={inputCls} rows={2} value={f.description} onChange={set('description')} /></Field>
    <Field label="Objectives"><textarea className={inputCls} rows={2} value={f.objectives} onChange={set('objectives')} /></Field>
    <Field label="Expected outcomes"><textarea className={inputCls} rows={2} value={f.expectedOutcomes} onChange={set('expectedOutcomes')} /></Field>
    <div className="grid grid-cols-2 gap-3"><Field label="Priority"><select className={inputCls} value={f.priority} onChange={set('priority')}>{['Low', 'Medium', 'High', 'Critical'].map((p) => <option key={p}>{p}</option>)}</select></Field>
      <Field label="Deadline"><input type="date" className={inputCls} value={f.deadline} onChange={set('deadline')} /></Field></div>
    <div className="flex gap-2 md:col-span-2"><Btn>Save project</Btn><Btn type="button" variant="secondary" onClick={onCancel}>Cancel</Btn></div></form></Card>;
}

export default function Projects() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useLoad(() => api.get('/projects'));
  const [form, setForm] = useState(null);
  const [panel, setPanel] = useState({}); // projectId -> 'milestones' | 'report'
  const [msg, run] = useAction(reload);
  const isAdmin = user.role === 'admin', isManager = user.role === 'manager';
  const mine = (p) => p.managerId?._id === user.id;
  return <>
    <div className="flex items-center justify-between"><h1 className="text-xl font-semibold">Projects</h1>
      {isAdmin && <Btn onClick={() => setForm({})}><Plus size={14} />New project</Btn>}</div>
    <Notice {...msg} />
    {form && <ProjectForm initial={form} onCancel={() => setForm(null)} onSaved={() => { setForm(null); reload(); }} />}
    {loading ? <Spinner /> : error ? <Notice error={error} /> : !data.length ? (
      <Card><Empty>{isAdmin ? 'No projects have been created. Create one, then publish it to the manager pool.' : isManager ? 'No projects are available to take right now.' : 'You have no assigned project yet. Tasks assigned to you will show their project here.'}</Empty></Card>
    ) : <div className="grid gap-4 lg:grid-cols-2">{data.map((p) => (
      <Card key={p._id} title={<span className="flex items-center gap-2">{p.title}<Badge>{p.status}</Badge></span>}>
        <p className="text-sm text-slate-600">{p.description || 'No description.'}</p>
        {p.objectives && <p className="mt-2 text-sm"><b>Objectives:</b> {p.objectives}</p>}
        <dl className="mt-3 grid grid-cols-2 gap-1 text-sm text-slate-600"><dt>Priority</dt><dd><Badge>{p.priority}</Badge></dd><dt>Deadline</dt><dd>{fmtDate(p.deadline)}</dd><dt>Department</dt><dd>{p.department || '—'}</dd><dt>Manager</dt><dd>{p.managerId?.name || 'Unassigned'}</dd></dl>
        <div className="mt-3"><div className="mb-1 text-xs text-slate-500">{p.completion}% complete · {p.done}/{p.tasks} tasks</div><Progress value={p.completion} /></div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {isAdmin && p.status !== 'Archived' && <Btn variant="secondary" onClick={() => setForm(p)}>Edit</Btn>}
          {isAdmin && p.status === 'Draft' && <Btn onClick={() => run(() => api.post(`/projects/${p._id}/publish`), 'Published to the manager pool')}>Publish</Btn>}
          {isAdmin && p.status !== 'Archived' && <Btn variant="danger" onClick={() => window.confirm(`Archive "${p.title}"?`) && run(() => api.post(`/projects/${p._id}/archive`), 'Project archived')}>Archive</Btn>}
          {isManager && p.status === 'Available' && <Btn onClick={() => window.confirm(`Take responsibility for "${p.title}"?`) && run(() => api.post(`/projects/${p._id}/take`), 'You now own this project')}>Take project</Btn>}
          {isManager && mine(p) && p.status !== 'Archived' && <select aria-label="Project status" className="rounded-md border border-slate-300 px-2 py-2 text-sm" value={p.status} onChange={(e) => run(() => api.patch(`/projects/${p._id}/status`, { status: e.target.value }), 'Status updated')}>{['In Progress', 'On Hold', 'Completed'].map((s) => <option key={s}>{s}</option>)}</select>}
        </div>
        <div className="mt-3 flex gap-2 border-t pt-3">
          <Btn variant="secondary" onClick={() => setPanel({ ...panel, [p._id]: panel[p._id] === 'milestones' ? null : 'milestones' })}>Milestones</Btn>
          {(isAdmin || (isManager && mine(p))) && <Btn variant="secondary" onClick={() => setPanel({ ...panel, [p._id]: panel[p._id] === 'report' ? null : 'report' })}>Report</Btn>}</div>
        {panel[p._id] === 'milestones' && <div className="mt-3"><Milestones project={p} canEdit={isManager && mine(p) && ['In Progress', 'On Hold'].includes(p.status)} /></div>}
        {panel[p._id] === 'report' && <div className="mt-3"><Report project={p} /></div>}</Card>))}</div>}
  </>;
}
