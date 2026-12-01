import { useState } from 'react';
import { api } from '../services/api';
import { Badge, Btn, Card, Empty, Field, Notice, Progress, Spinner, fmtDate, inputCls, toInput, useAction, useLoad } from '../components/ui';

function Goals() {
  const { data, loading, reload } = useLoad(() => api.get('/goals'));
  const [f, setF] = useState({ title: '', skill: '', targetDate: '' });
  const [msg, run] = useAction(reload);
  return <Card title="My goals and skills"><Notice {...msg} />
    <form className="my-3 grid gap-3 md:grid-cols-4" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post('/goals', { ...f, targetDate: f.targetDate || undefined }); setF({ title: '', skill: '', targetDate: '' }); }, 'Goal added'); }}>
      <Field label="Goal"><input required className={inputCls} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      <Field label="Skill (optional)"><input className={inputCls} value={f.skill} onChange={(e) => setF({ ...f, skill: e.target.value })} /></Field>
      <Field label="Target date"><input type="date" className={inputCls} value={f.targetDate} onChange={(e) => setF({ ...f, targetDate: e.target.value })} /></Field><div className="self-end"><Btn>Add goal</Btn></div></form>
    {loading ? <Spinner /> : !data?.length ? <Empty>You have not set any goals yet.</Empty> : <ul className="space-y-4">{data.map((g) => <li key={g._id}><div className="flex justify-between text-sm"><span>{g.title} {g.skill && <Badge>{g.skill}</Badge>}</span><span className="text-slate-500">target {fmtDate(g.targetDate)}</span></div>
      <div className="flex items-center gap-3"><input aria-label={`Progress for ${g.title}`} type="range" min="0" max="100" step="5" className="flex-1" defaultValue={g.progress} onMouseUp={(e) => run(() => api.patch(`/goals/${g._id}`, { progress: Number(e.target.value) }), 'Progress saved')} onKeyUp={(e) => run(() => api.patch(`/goals/${g._id}`, { progress: Number(e.target.value) }), 'Progress saved')} /><span className="w-10 text-sm">{g.progress}%</span>
        <Btn variant="danger" onClick={() => window.confirm('Delete this goal?') && run(() => api.del(`/goals/${g._id}`), 'Goal deleted')}>Delete</Btn></div></li>)}</ul>}</Card>;
}
function Portfolio() {
  const { data, loading, reload } = useLoad(() => api.get('/portfolio'));
  const [f, setF] = useState({ type: 'progress', content: '' });
  const [msg, run] = useAction(reload);
  return <Card title="My work portfolio"><Notice {...msg} />
    <form className="my-3 grid gap-3 md:grid-cols-4" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post('/portfolio', f); setF({ ...f, content: '' }); }, 'Entry added'); }}>
      <Field label="Type"><select className={inputCls} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{['progress', 'accomplishment', 'challenge', 'skill', 'reflection'].map((t) => <option key={t}>{t}</option>)}</select></Field>
      <div className="md:col-span-2"><Field label="What happened?"><textarea required rows={2} className={inputCls} value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} /></Field></div><div className="self-end"><Btn>Add entry</Btn></div></form>
    {loading ? <Spinner /> : !data?.length ? <Empty>Your work history is empty. Record progress, accomplishments, challenges, skills or reflections.</Empty> : <ul className="space-y-3 text-sm">{data.map((e) => <li key={e._id} className="flex justify-between gap-3 border-t pt-3"><div><Badge>{e.type}</Badge> <span className="text-slate-400">{fmtDate(e.createdAt)}</span><p className="mt-1 whitespace-pre-wrap">{e.content}</p></div><Btn variant="danger" onClick={() => window.confirm('Delete this entry?') && run(() => api.del(`/portfolio/${e._id}`), 'Entry deleted')}>Delete</Btn></li>)}</ul>}</Card>;
}
function Feedback() {
  const { data, loading } = useLoad(() => api.get('/feedback'));
  return <Card title="Feedback from my manager">{loading ? <Spinner /> : !data?.length ? <Empty>No feedback has been shared with you yet.</Empty> : <ul className="space-y-3">{data.map((f) => <li key={f._id} className="rounded border p-3 text-sm"><div className="mb-1 text-xs text-slate-400">{fmtDate(f.sharedAt || f.createdAt)}</div><p className="whitespace-pre-wrap">{f.content}</p></li>)}</ul>}</Card>;
}
export default function Workspace() { return <><h1 className="text-xl font-semibold">My workspace</h1><Goals /><Portfolio /><Feedback /></>; }
