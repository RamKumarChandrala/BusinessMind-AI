import { createContext, useContext, useEffect, useState } from 'react';
import { api, tokenStore } from '../services/api';
const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(!!tokenStore.get());
  useEffect(() => {
    if (!tokenStore.get()) return;
    api.get('/auth/me').then((d) => { setUser(d.user); setOrg(d.organization); }).catch(() => tokenStore.clear()).finally(() => setLoading(false));
  }, []);
  useEffect(() => { const h = () => { setUser(null); setOrg(null); }; window.addEventListener('bm:unauthorized', h); return () => window.removeEventListener('bm:unauthorized', h); }, []);
  const finish = async (d) => { tokenStore.set(d.token); setUser(d.user); try { setOrg((await api.get('/auth/me')).organization); } catch { /* ignore */ } };
  const value = {
    user, org, loading, setUser,
    login: async (email, password) => finish(await api.post('/auth/login', { email, password })),
    registerOrg: async (b) => finish(await api.post('/auth/register-organization', b)),
    acceptInvite: async (b) => finish(await api.post('/auth/accept-invitation', b)),
    logout: () => { tokenStore.clear(); setUser(null); setOrg(null); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
