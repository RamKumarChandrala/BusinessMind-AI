import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Sparkles } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Badge, Btn, Card, Empty, Notice, Progress, Spinner, Stat, fmtDate, useLoad } from '../components/ui';

const chartData = (obj) => Object.entries(obj).map(([name, value]) => ({ name, value }));
function StatusChart({ data }) {
  const rows = chartData(data);
  if (!rows.some((r) => r.value > 0)) return <Empty>No data to chart yet.</Empty>;
  return <div className="h-56"><ResponsiveContainer><BarChart data={rows}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Bar dataKey="value" fill="#0e7c86" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div>;
}
const ProjectProgress = ({ list }) => !list.length ? <Empty>No projects have been created.</Empty> : (
  <ul className="space-y-3">{list.map((p) => <li key={p.id}><div className="mb-1 flex justify-between text-sm"><span>{p.title} <Badge>{p.status}</Badge></span><span className="text-slate-500">{p.completion}% · {p.done}/{p.tasks} tasks</span></div><Progress value={p.completion} /></li>)}</ul>
);
const Delayed = ({ list }) => !list.length ? <Empty>No delayed projects.</Empty> : <ul className="space-y-2 text-sm">{list.map((p) => <li key={p.id} className="flex justify-between"><span>{p.title}</span><span className="text-red-700">due {fmtDate(p.deadline)}</span></li>)}</ul>;

function Trend({ data }) {
  if (!data.some((w) => w.completed > 0)) return <Empty>No tasks have been completed in the last 8 weeks.</Empty>;
  return <div className="h-48"><ResponsiveContainer><BarChart data={data}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="week" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Bar dataKey="completed" name="Tasks completed" fill="#0e7c86" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div>;
}
function Insights() {
  const [state, setState] = useState({ text: '', error: '', busy: false });
  const go = async () => {
    setState({ text: '', error: '', busy: true });
    try { const d = await api.post('/ai/chat', { message: 'Give me 3-5 concise insights and recommended actions based on my current data. Point out risks first.' }); setState({ text: d.reply, error: '', busy: false }); }
    catch (e) { setState({ text: '', error: e.message, busy: false }); }
  };
  return <Card title="AI insights" action={<Btn variant="secondary" onClick={go} disabled={state.busy}><Sparkles size={14} />{state.busy ? 'Analysing…' : 'Generate insights'}</Btn>}>
    {state.error ? <Notice error={state.error} /> : state.text ? <p className="whitespace-pre-wrap text-sm leading-relaxed">{state.text}</p> : <Empty>Generate insights grounded in your current records.</Empty>}</Card>;
}

function Admin({ d }) {
  return <>
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Stat label="Users" value={d.users.admin + d.users.manager + d.users.employee} hint={`${d.users.manager} managers · ${d.users.employee} employees`} />
      <Stat label="Projects" value={d.projects.total} /><Stat label="Tasks" value={d.tasks.total} hint={`${d.tasks.byStatus.Completed} completed`} /><Stat label="Overdue tasks" value={d.tasks.overdue} />
    </div>
    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Projects by status"><StatusChart data={d.projects.byStatus} /></Card>
      <Card title="Tasks by status"><StatusChart data={d.tasks.byStatus} /></Card>
      <Card title="Project completion"><ProjectProgress list={d.projects.list} /></Card>
      <Card title="Delayed projects"><Delayed list={d.projects.delayed} /></Card>
      <Card title="Tasks completed per week"><Trend data={d.trend} /></Card>
      <Card title="Manager workload">{!d.managerWorkload.length ? <Empty>No managers have been added.</Empty> : <table className="w-full text-sm"><thead className="text-left text-slate-500"><tr><th>Manager</th><th>Active projects</th><th>Open tasks</th></tr></thead><tbody>{d.managerWorkload.map((m) => <tr key={m.id} className="border-t"><td className="py-2">{m.name}</td><td>{m.activeProjects}</td><td>{m.openTasks}</td></tr>)}</tbody></table>}</Card>
      <Card title="Employee development">{d.development.goals + d.development.portfolioEntries === 0 ? <Empty>No performance information is available yet.</Empty> : <p className="text-sm">{d.development.goals} goals · average progress {d.development.avgGoalProgress}% · {d.development.portfolioEntries} portfolio entries</p>}</Card>
    </div>
    <Insights />
    <Card title="Recent activity">{!d.recentActivity.length ? <Empty>No activity yet.</Empty> : <ul className="space-y-1 text-sm">{d.recentActivity.map((a, i) => <li key={i} className="flex justify-between gap-4"><span>{a.user || 'Someone'} · {a.action}{a.detail ? ` — ${a.detail}` : ''}</span><span className="shrink-0 text-slate-400">{fmtDate(a.at)}</span></li>)}</ul>}</Card>
  </>;
}
function Manager({ d }) {
  return <>
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="My projects" value={d.projects.length} /><Stat label="Tasks" value={d.tasks.total} hint={`${d.tasks.byStatus.Completed} completed`} /><Stat label="Overdue" value={d.tasks.overdue} /><Stat label="Blocked" value={d.tasks.blocked} /></div>
    <div className="grid gap-6 lg:grid-cols-2"><Card title="Project progress"><ProjectProgress list={d.projects} /></Card><Card title="Delayed projects"><Delayed list={d.delayed} /></Card><Card title="Tasks completed per week"><Trend data={d.trend} /></Card></div>
    <Card title="Team workload">{!d.team.length ? <Empty>No tasks are currently assigned.</Empty> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-500"><tr><th>Employee</th><th>Open</th><th>Overdue</th><th>Blocked</th><th>Completed</th><th>Avg. completion</th><th>Goal progress</th></tr></thead><tbody>{d.team.map((m) => <tr key={m.id} className="border-t"><td className="py-2">{m.name}</td><td>{m.open}</td><td>{m.overdue}</td><td>{m.blocked}</td><td>{m.completed}</td><td>{m.avgCompletion}%</td><td>{m.goalProgress ?? '—'}{m.goalProgress != null && '%'}</td></tr>)}</tbody></table></div>}</Card>
    <Insights />
  </>;
}
const TaskList = ({ list, empty }) => !list.length ? <Empty>{empty}</Empty> : <ul className="space-y-2 text-sm">{list.map((t) => <li key={t.id} className="flex justify-between gap-3"><span>{t.title} <span className="text-slate-400">· {t.project}</span></span><span className="shrink-0 text-slate-500">{fmtDate(t.dueDate)}</span></li>)}</ul>;
function Employee({ d }) {
  const open = d.openTasks.length;
  return <>
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="Open tasks" value={open} /><Stat label="Overdue" value={d.tasks.overdue.length} /><Stat label="Due in 3 days" value={d.tasks.dueSoon.length} /><Stat label="Blocked" value={d.tasks.blocked.length} /></div>
    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Overdue"><TaskList list={d.tasks.overdue} empty="Nothing is overdue." /></Card>
      <Card title="Due soon"><TaskList list={d.tasks.dueSoon} empty="No tasks are due in the next 3 days." /></Card>
      <Card title="Goals">{!d.goals.length ? <Empty>You have not set any goals yet. Add one in My workspace.</Empty> : <ul className="space-y-3 text-sm">{d.goals.map((g) => <li key={g.id}><div className="mb-1 flex justify-between"><span>{g.title}</span><span className="text-slate-500">{g.progress}%</span></div><Progress value={g.progress} /></li>)}</ul>}</Card>
      <Card title="Latest feedback">{!d.feedback.length ? <Empty>No feedback has been shared with you yet.</Empty> : <p className="whitespace-pre-wrap text-sm">{d.feedback[0].content}</p>}</Card>
    </div>
    <Insights />
  </>;
}
export default function Dashboard() {
  const { user } = useAuth();
  const { data, error, loading } = useLoad(() => api.get('/analytics/overview'));
  return <><h1 className="text-xl font-semibold">Welcome, {user.name}</h1>{loading ? <Spinner /> : error ? <Notice error={error} /> : data.role === 'admin' ? <Admin d={data} /> : data.role === 'manager' ? <Manager d={data} /> : <Employee d={data} />}</>;
}
