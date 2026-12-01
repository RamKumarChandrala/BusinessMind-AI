import { api } from '../services/api';
import { inputCls, useLoad } from './ui';
// Dropdown of the organization's departments; falls back to free text when none have been defined yet.
export default function DeptSelect({ value, onChange }) {
  const { data } = useLoad(() => api.get('/departments'));
  if (!data?.length) return <input className={inputCls} value={value} onChange={(e) => onChange(e.target.value)} placeholder="Optional" />;
  return <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}><option value="">None</option>{data.map((d) => <option key={d._id}>{d.name}</option>)}{value && !data.some((d) => d.name === value) && <option>{value}</option>}</select>;
}
