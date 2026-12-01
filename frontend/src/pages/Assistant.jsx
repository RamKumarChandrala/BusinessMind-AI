import { useEffect, useRef, useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Btn, Card, Empty, Notice, Spinner, inputCls, useLoad } from '../components/ui';

const PROMPTS = {
  employee: ['Analyse my current workload.', 'What should I prioritize today?', 'Which tasks need attention?', 'How am I progressing towards my goals?', 'What skills should I improve?', 'Help me organize my work.', 'Explain my recent feedback.'],
  manager: ['Summarize my team workload.', 'Which tasks or projects are at risk?', 'Where are the bottlenecks?', 'How is my team progressing on goals?'],
  admin: ['Summarize company performance.', 'Which projects are delayed and why might that be?', 'How balanced is manager workload?', 'Suggest operational improvements.'],
};
export default function Assistant() {
  const { user } = useAuth();
  const status = useLoad(() => api.get('/ai/status'));
  const hist = useLoad(() => api.get('/ai/history'));
  const [msgs, setMsgs] = useState([]); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const end = useRef(null);
  useEffect(() => { if (hist.data) setMsgs(hist.data); }, [hist.data]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs]);
  const send = async (m) => {
    const message = (m ?? text).trim(); if (!message || busy) return;
    setError(''); setText(''); setBusy(true); setMsgs((x) => [...x, { role: 'user', content: message }]);
    try { const d = await api.post('/ai/chat', { message }); setMsgs((x) => [...x, { role: 'assistant', content: d.reply }]); }
    catch (e) { setError(e.message); setMsgs((x) => x.slice(0, -1)); } finally { setBusy(false); }
  };
  if (status.loading) return <Spinner />;
  return <>
    <div className="flex items-center justify-between"><h1 className="text-xl font-semibold">{user.role === 'employee' ? 'My AI assistant' : 'BusinessMind AI'}</h1>
      {msgs.length > 0 && <Btn variant="secondary" onClick={async () => { await api.del('/ai/history'); setMsgs([]); }}><Trash2 size={14} />Clear conversation</Btn>}</div>
    {status.data && !status.data.enabled && <Card><Empty>Connect the AI service to enable AI assistance. Add OPENAI_API_KEY to backend/.env and restart the backend.</Empty></Card>}
    <Card>
      <div className="mb-4 flex flex-wrap gap-2">{PROMPTS[user.role].map((p) => <button key={p} disabled={busy || !status.data?.enabled} onClick={() => send(p)} className="rounded-full border border-slate-300 px-3 py-1 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50">{p}</button>)}</div>
      <div className="max-h-[50vh] min-h-32 space-y-3 overflow-y-auto" aria-live="polite">
        {!msgs.length && <Empty>Ask a question. Answers use only the records you are authorized to see.</Empty>}
        {msgs.map((m, i) => <div key={i} className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm ${m.role === 'user' ? 'ml-auto bg-teal-700 text-white' : 'bg-slate-100'}`}>{m.content}</div>)}
        {busy && <div className="text-sm text-slate-400">Thinking…</div>}<div ref={end} /></div>
      <div className="mt-4"><Notice error={error} /></div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}><input aria-label="Message" className={inputCls + ' mt-0'} placeholder="Ask BusinessMind AI…" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} disabled={!status.data?.enabled} /><Btn disabled={busy || !status.data?.enabled}><Send size={14} />Send</Btn></form>
      <p className="mt-2 text-xs text-slate-400">AI advises only. It never changes assignments, deadlines or statuses, and never makes employment decisions.</p>
    </Card></>;
}
