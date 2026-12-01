import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { api } from '../services/api';
import { Badge, Btn, Empty, Notice, Progress, Spinner, fmtDate, inputCls, useAction, useLoad } from './ui';

export function Milestones({ project, canEdit }) {
  const { data, loading, reload } = useLoad(() => api.get(`/milestones?projectId=${project._id}`), [project._id]);
  const [f, setF] = useState({ title: '', dueDate: '' });
  const [msg, run] = useAction(reload);
  return <div className="space-y-2 text-sm"><Notice {...msg} />
    {loading ? <Spinner /> : !data?.length ? <Empty>No milestones have been added.</Empty> : <ul className="space-y-1">{data.map((m) => <li key={m._id} className="flex items-center justify-between gap-2"><label className="flex items-center gap-2"><input type="checkbox" disabled={!canEdit} checked={m.status === 'Done'} onChange={(e) => run(() => api.patch(`/milestones/${m._id}`, { status: e.target.checked ? 'Done' : 'Pending' }), 'Milestone updated')} /><span className={m.status === 'Done' ? 'line-through text-slate-400' : ''}>{m.title}</span></label>
      <span className="flex items-center gap-2 text-slate-500">{m.status !== 'Done' && m.dueDate && new Date(m.dueDate) < new Date() && <Badge>Blocked</Badge>}{fmtDate(m.dueDate)}{canEdit && <Btn variant="danger" onClick={() => window.confirm('Delete this milestone?') && run(() => api.del(`/milestones/${m._id}`), 'Milestone deleted')}>Delete</Btn>}</span></li>)}</ul>}
    {canEdit && <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post('/milestones', { projectId: project._id, ...f, dueDate: f.dueDate || undefined }); setF({ title: '', dueDate: '' }); }, 'Milestone added'); }}>
      <input aria-label="Milestone title" required placeholder="New milestone" className={inputCls + ' mt-0 flex-1'} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <input aria-label="Milestone due date" type="date" className={inputCls + ' mt-0 w-40'} value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /><Btn>Add</Btn></form>}</div>;
}

export function Report({ project }) {
  const { data, loading, error } = useLoad(() => api.get(`/projects/${project._id}/report`), [project._id]);
  const [ai, setAi] = useState({ text: '', error: '', busy: false });
  const summarize = async () => { setAi({ text: '', error: '', busy: true }); try { const d = await api.post('/ai/project-report', { projectId: project._id }); setAi({ text: d.summary, error: '', busy: false }); } catch (e) { setAi({ text: '', error: e.message, busy: false }); } };
  if (loading) return <Spinner />; if (error) return <Notice error={error} />;
  const r = data;
  return <div className="space-y-3 text-sm">
    <div><div className="mb-1 text-slate-600">Overall completion {r.completion}% · {r.tasks.total} tasks · milestones {r.milestones.done}/{r.milestones.total}{r.milestones.late > 0 && ` (${r.milestones.late} late)`}</div><Progress value={r.completion} /></div>
    <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">{Object.entries(r.tasks.byStatus).map(([k, v]) => <div key={k} className="rounded bg-slate-50 p-2"><div className="text-lg font-semibold">{v}</div><div className="text-xs text-slate-500">{k}</div></div>)}</div>
    <div><b>Overdue</b>{!r.tasks.overdue.length ? <span className="ml-2 text-slate-500">none</span> : <ul className="list-disc pl-5">{r.tasks.overdue.map((t, i) => <li key={i}>{t.title} · {t.assignee} · due {fmtDate(t.dueDate)}</li>)}</ul>}</div>
    <div><b>Blocked</b>{!r.tasks.blocked.length ? <span className="ml-2 text-slate-500">none</span> : <ul className="list-disc pl-5">{r.tasks.blocked.map((t, i) => <li key={i}>{t.title} · {t.assignee}{t.blockers && ` — ${t.blockers}`}</li>)}</ul>}</div>
    {r.perAssignee.length > 0 && <table className="w-full"><thead className="text-left text-slate-500"><tr><th>Team member</th><th>Tasks</th><th>Done</th><th>Overdue</th></tr></thead><tbody>{r.perAssignee.map((a) => <tr key={a.name} className="border-t"><td className="py-1">{a.name}</td><td>{a.total}</td><td>{a.done}</td><td>{a.overdue}</td></tr>)}</tbody></table>}
    <Btn variant="secondary" onClick={summarize} disabled={ai.busy}><Sparkles size={14} />{ai.busy ? 'Writing…' : 'AI summary'}</Btn>
    {ai.error && <Notice error={ai.error} />}{ai.text && <p className="whitespace-pre-wrap rounded bg-slate-50 p-3">{ai.text}</p>}</div>;
}
