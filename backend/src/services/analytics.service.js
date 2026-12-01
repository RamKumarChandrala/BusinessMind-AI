import { Activity, Entry, Feedback, Goal, Milestone, Project, Task, User } from '../models/index.js';
import { managerProjectIds } from './scope.service.js';

const DAY = 864e5;
const countBy = (arr, key, keys) => Object.fromEntries(keys.map((k) => [k, arr.filter((x) => x[key] === k).length]));
const avg = (nums) => (nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : 0);
const isOverdue = (t, now) => t.status !== 'Completed' && t.dueDate && new Date(t.dueDate) < now;
const taskView = (t, now) => ({ id: t._id, title: t.title, project: t.projectId?.title, dueDate: t.dueDate, priority: t.priority, status: t.status, completion: t.completion, blockers: t.blockers || undefined, overdue: !!isOverdue(t, now) });
const STATUSES = ['Not Started', 'In Progress', 'Blocked', 'Completed'];
const PSTATUSES = ['Draft', 'Available', 'In Progress', 'On Hold', 'Completed', 'Archived'];

// Tasks completed in each of the last `weeks` weeks (oldest first).
export function weeklyCompleted(tasks, weeks = 8) {
  const end = Date.now(), out = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const from = end - (i + 1) * 7 * DAY, to = end - i * 7 * DAY;
    out.push({ week: new Date(to).toISOString().slice(5, 10), completed: tasks.filter((t) => t.completedAt && +new Date(t.completedAt) > from && +new Date(t.completedAt) <= to).length });
  }
  return out;
}
export async function projectReport(project) {
  const now = new Date();
  const [tasks, milestones] = await Promise.all([Task.find({ projectId: project._id }).populate('assigneeId', 'name').lean(), Milestone.find({ projectId: project._id }).lean()]);
  const open = tasks.filter((t) => t.status !== 'Completed');
  const names = [...new Set(tasks.map((t) => t.assigneeId?.name).filter(Boolean))];
  return {
    project: { id: project._id, title: project.title, status: project.status, deadline: project.deadline, priority: project.priority },
    completion: avg(tasks.map((t) => t.completion)),
    tasks: { total: tasks.length, byStatus: countBy(tasks, 'status', STATUSES), overdue: open.filter((t) => isOverdue(t, now)).map((t) => ({ title: t.title, assignee: t.assigneeId?.name, dueDate: t.dueDate })), blocked: open.filter((t) => t.status === 'Blocked').map((t) => ({ title: t.title, assignee: t.assigneeId?.name, blockers: t.blockers })) },
    perAssignee: names.map((n) => { const mine = tasks.filter((t) => t.assigneeId?.name === n); return { name: n, total: mine.length, done: mine.filter((t) => t.status === 'Completed').length, overdue: mine.filter((t) => isOverdue(t, now)).length }; }),
    milestones: { total: milestones.length, done: milestones.filter((m) => m.status === 'Done').length, late: milestones.filter((m) => m.status !== 'Done' && m.dueDate && new Date(m.dueDate) < now).length },
  };
}
export async function projectCompletion(projectIds) {
  const tasks = await Task.find({ projectId: { $in: projectIds } }).select('projectId completion status').lean();
  const by = new Map();
  for (const t of tasks) { const k = String(t.projectId); if (!by.has(k)) by.set(k, []); by.get(k).push(t); }
  return new Map([...by].map(([k, list]) => [k, { completion: avg(list.map((t) => t.completion)), tasks: list.length, done: list.filter((t) => t.status === 'Completed').length }]));
}

export async function employeeContext(orgId, userId, { includeFeedback = true } = {}) {
  const now = new Date();
  const [tasks, goals, entries, feedback] = await Promise.all([
    Task.find({ organizationId: orgId, assigneeId: userId }).populate('projectId', 'title').lean(),
    Goal.find({ organizationId: orgId, userId }).lean(),
    Entry.find({ organizationId: orgId, userId }).sort('-createdAt').limit(15).lean(),
    includeFeedback ? Feedback.find({ organizationId: orgId, employeeId: userId, status: 'shared' }).sort('-createdAt').limit(5).lean() : [],
  ]);
  const open = tasks.filter((t) => t.status !== 'Completed');
  const soon = new Date(now.getTime() + 3 * DAY);
  return {
    role: 'employee',
    tasks: { total: tasks.length, byStatus: countBy(tasks, 'status', STATUSES), overdue: open.filter((t) => isOverdue(t, now)).map((t) => taskView(t, now)), dueSoon: open.filter((t) => t.dueDate && new Date(t.dueDate) >= now && new Date(t.dueDate) <= soon).map((t) => taskView(t, now)), blocked: open.filter((t) => t.status === 'Blocked').map((t) => taskView(t, now)) },
    openTasks: open.map((t) => taskView(t, now)),
    goals: goals.map((g) => ({ id: g._id, title: g.title, skill: g.skill, progress: g.progress, targetDate: g.targetDate })),
    recentEntries: entries.map((e) => ({ type: e.type, content: e.content, at: e.createdAt })),
    feedback: feedback.map((f) => ({ content: f.content, at: f.sharedAt || f.createdAt })),
  };
}

export async function managerContext(user) {
  const now = new Date();
  const projects = await Project.find({ organizationId: user.organizationId, managerId: user._id }).lean();
  const ids = projects.map((p) => p._id);
  const [tasks, comp] = await Promise.all([Task.find({ organizationId: user.organizationId, projectId: { $in: ids } }).lean(), projectCompletion(ids)]);
  const empIds = [...new Set(tasks.map((t) => String(t.assigneeId)))];
  const emps = await User.find({ _id: { $in: empIds }, organizationId: user.organizationId }).select('name').lean();
  const goals = await Goal.find({ organizationId: user.organizationId, userId: { $in: empIds } }).lean();
  const team = emps.map((e) => {
    const mine = tasks.filter((t) => String(t.assigneeId) === String(e._id));
    const open = mine.filter((t) => t.status !== 'Completed');
    const g = goals.filter((x) => String(x.userId) === String(e._id));
    return { id: e._id, name: e.name, open: open.length, overdue: open.filter((t) => isOverdue(t, now)).length, blocked: open.filter((t) => t.status === 'Blocked').length, completed: mine.length - open.length, avgCompletion: avg(mine.map((t) => t.completion)), goalProgress: g.length ? avg(g.map((x) => x.progress)) : null };
  });
  return {
    role: 'manager',
    projects: projects.map((p) => ({ id: p._id, title: p.title, status: p.status, deadline: p.deadline, ...(comp.get(String(p._id)) || { completion: 0, tasks: 0, done: 0 }) })),
    tasks: { total: tasks.length, byStatus: countBy(tasks, 'status', STATUSES), overdue: tasks.filter((t) => isOverdue(t, now)).length, blocked: tasks.filter((t) => t.status === 'Blocked').length },
    team,
    delayed: projects.filter((p) => p.deadline && new Date(p.deadline) < now && p.status !== 'Completed').map((p) => ({ id: p._id, title: p.title, deadline: p.deadline })),
    trend: weeklyCompleted(tasks),
  };
}

export async function adminContext(user) {
  const org = user.organizationId, now = new Date();
  const [users, projects, tasks, goals, entries, activity] = await Promise.all([
    User.find({ organizationId: org, active: true }).select('name role').lean(),
    Project.find({ organizationId: org }).lean(),
    Task.find({ organizationId: org }).lean(),
    Goal.find({ organizationId: org }).lean(),
    Entry.countDocuments({ organizationId: org }),
    Activity.find({ organizationId: org }).sort('-createdAt').limit(10).populate('userId', 'name').lean(),
  ]);
  const comp = await projectCompletion(projects.map((p) => p._id));
  const live = projects.filter((p) => p.status !== 'Archived');
  return {
    role: 'admin',
    users: { admin: users.filter((u) => u.role === 'admin').length, manager: users.filter((u) => u.role === 'manager').length, employee: users.filter((u) => u.role === 'employee').length },
    projects: { total: projects.length, byStatus: countBy(projects, 'status', PSTATUSES), list: live.map((p) => ({ id: p._id, title: p.title, status: p.status, deadline: p.deadline, ...(comp.get(String(p._id)) || { completion: 0, tasks: 0, done: 0 }) })), delayed: live.filter((p) => p.deadline && new Date(p.deadline) < now && p.status !== 'Completed').map((p) => ({ id: p._id, title: p.title, deadline: p.deadline })) },
    tasks: { total: tasks.length, byStatus: countBy(tasks, 'status', STATUSES), overdue: tasks.filter((t) => isOverdue(t, now)).length },
    trend: weeklyCompleted(tasks),
    managerWorkload: users.filter((u) => u.role === 'manager').map((m) => { const mp = projects.filter((p) => String(p.managerId) === String(m._id) && ['In Progress', 'On Hold'].includes(p.status)); const ids = mp.map((p) => String(p._id)); return { id: m._id, name: m.name, activeProjects: mp.length, openTasks: tasks.filter((t) => ids.includes(String(t.projectId)) && t.status !== 'Completed').length }; }),
    development: { goals: goals.length, avgGoalProgress: avg(goals.map((g) => g.progress)), portfolioEntries: entries },
    recentActivity: activity.map((a) => ({ action: a.action, detail: a.detail, user: a.userId?.name, at: a.createdAt })),
  };
}

export const buildContext = (user) => (user.role === 'admin' ? adminContext(user) : user.role === 'manager' ? managerContext(user) : employeeContext(user.organizationId, user._id));
