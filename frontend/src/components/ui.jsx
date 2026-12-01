import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

export const inputCls = 'mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600';
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const toInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export const Card = ({ title, action, children, className = '' }) => (
  <section className={`rounded-lg border border-slate-200 bg-white ${className}`}>
    {(title || action) && <header className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3"><h2 className="font-semibold text-slate-800">{title}</h2>{action}</header>}
    <div className="p-4">{children}</div>
  </section>
);
export const Empty = ({ children }) => <p className="py-6 text-center text-sm text-slate-500">{children}</p>;
export const Spinner = () => <div className="flex justify-center py-10 text-teal-700"><Loader2 className="animate-spin" aria-label="Loading" /></div>;
export const Notice = ({ error, success }) => (error || success) ? <div role={error ? 'alert' : 'status'} className={`rounded-md border px-3 py-2 text-sm ${error ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{error || success}</div> : null;
export const Btn = ({ variant = 'primary', className = '', ...p }) => (
  <button {...p} className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-1 ${variant === 'primary' ? 'bg-teal-700 text-white hover:bg-teal-800' : variant === 'danger' ? 'border border-red-300 text-red-700 hover:bg-red-50' : 'border border-slate-300 text-slate-700 hover:bg-slate-50'} ${className}`} />
);
export const Field = ({ label, children }) => <label className="block text-sm"><span className="text-slate-600">{label}</span>{children}</label>;
const tone = { Blocked: 'bg-red-100 text-red-800', Completed: 'bg-emerald-100 text-emerald-800', 'In Progress': 'bg-sky-100 text-sky-800', Available: 'bg-teal-100 text-teal-800', 'On Hold': 'bg-amber-100 text-amber-800', Critical: 'bg-red-100 text-red-800', High: 'bg-amber-100 text-amber-800' };
export const Badge = ({ children }) => <span className={`rounded px-2 py-0.5 text-xs font-medium ${tone[children] || 'bg-slate-100 text-slate-700'}`}>{children}</span>;
export const Progress = ({ value = 0 }) => <div className="h-2 w-full rounded bg-slate-100" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}><div className="h-2 rounded bg-teal-600" style={{ width: `${value}%` }} /></div>;
export const Stat = ({ label, value, hint }) => <div className="rounded-lg border border-slate-200 bg-white p-4"><div className="text-2xl font-semibold text-slate-900">{value}</div><div className="text-sm text-slate-600">{label}</div>{hint && <div className="mt-1 text-xs text-slate-400">{hint}</div>}</div>;

export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(() => { setState((s) => ({ ...s, loading: true })); return fn().then((data) => setState({ data, error: '', loading: false })).catch((e) => setState({ data: null, error: e.message, loading: false })); }, deps);
  useEffect(() => { run(); }, [run]);
  return { ...state, reload: run };
}
// Runs an async action and exposes error/success messages.
export function useAction(onDone) {
  const [msg, setMsg] = useState({ error: '', success: '' });
  const run = async (fn, success = 'Saved') => { setMsg({ error: '', success: '' }); try { const r = await fn(); setMsg({ error: '', success }); onDone && onDone(); return r; } catch (e) { setMsg({ error: e.message, success: '' }); } };
  return [msg, run];
}
