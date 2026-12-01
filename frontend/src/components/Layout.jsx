import { NavLink, Outlet } from 'react-router-dom';
import { Bot, FolderKanban, LayoutDashboard, ListChecks, LogOut, Settings, Users, Briefcase } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { appConfig } from '../config/app.config';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'manager', 'employee'], end: true },
  { to: '/projects', label: 'Projects', icon: FolderKanban, roles: ['admin', 'manager', 'employee'] },
  { to: '/tasks', label: 'Tasks', icon: ListChecks, roles: ['admin', 'manager', 'employee'] },
  { to: '/team', label: 'People', icon: Users, roles: ['admin', 'manager'] },
  { to: '/workspace', label: 'My workspace', icon: Briefcase, roles: ['employee'] },
  { to: '/assistant', label: 'AI assistant', icon: Bot, roles: ['admin', 'manager', 'employee'] },
  { to: '/account', label: 'Account', icon: Settings, roles: ['admin', 'manager', 'employee'] },
];
const ROLE = { admin: 'Administrator', manager: 'Manager', employee: 'Employee' };

export default function Layout() {
  const { user, org, logout } = useAuth();
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="bg-ink text-slate-200 md:w-60 md:shrink-0">
        <div className="px-4 py-4"><div className="font-semibold text-white">{appConfig.name}</div><div className="text-xs text-slate-400">{org?.name}</div></div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:pb-0" aria-label="Main">
          {NAV.filter((n) => n.roles.includes(user.role)).map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-sm ${isActive ? 'bg-white/15 text-white' : 'hover:bg-white/10'}`}><Icon size={16} />{label}</NavLink>
          ))}
        </nav>
        <div className="hidden px-4 py-4 text-sm md:mt-8 md:block"><div className="text-white">{user.name}</div><div className="text-xs text-slate-400">{ROLE[user.role]}</div>
          <button onClick={logout} className="mt-3 flex items-center gap-2 text-slate-300 hover:text-white"><LogOut size={14} />Sign out</button></div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8"><div className="mx-auto max-w-6xl space-y-6"><Outlet /></div>
        <button onClick={logout} className="mt-6 flex items-center gap-2 text-sm text-slate-500 md:hidden"><LogOut size={14} />Sign out</button></main>
    </div>
  );
}
