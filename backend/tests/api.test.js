// Integration tests: run only when TEST_MONGODB_URI is set (use a throwaway database, it is dropped at the end).
// Fixtures are created through the public API inside this test only; they are never part of the application.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import mongoose from 'mongoose';

const URI = process.env.TEST_MONGODB_URI;
const skip = !URI && 'Set TEST_MONGODB_URI to run API integration tests';
let base, server, aiStub, app;
const T = {}; // tokens + ids

async function call(method, path, token, body) {
  const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, data: json.data, error: json.error?.message, code: json.error?.code };
}
async function join(adminToken, email, role, name) {
  const inv = await call('POST', '/api/auth/invitations', adminToken, { email, role });
  assert.equal(inv.status, 201);
  const token = inv.data.inviteUrl.split('/').pop();
  const acc = await call('POST', '/api/auth/accept-invitation', null, { token, name, password: 'password123' });
  assert.equal(acc.status, 201);
  return { token: acc.data.token, id: acc.data.user.id };
}

before(async () => {
  if (skip) return;
  process.env.MONGODB_URI = URI; process.env.JWT_SECRET = 'integration-test-secret-integration'; process.env.AUTH_RATE_LIMIT = '1000';
  delete process.env.OPENAI_API_KEY;
  app = (await import('../src/app.js')).default;
  server = app.listen(0); base = `http://127.0.0.1:${server.address().port}`;
  aiStub = http.createServer((req, res) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => { const m = JSON.parse(b).messages; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ choices: [{ message: { content: 'STUB::' + m[0].content } }] })); }); }).listen(0);
});
after(async () => { if (skip) return; server.close(); aiStub.close(); await mongoose.connection.dropDatabase().catch(() => {}); await mongoose.disconnect(); });

test('health and empty-database registration', { skip }, async () => {
  assert.equal((await call('GET', '/api/health')).status, 200);
  const a = await call('POST', '/api/auth/register-organization', null, { organizationName: 'Org A', name: 'Ada Admin', email: 'a@a.test', password: 'password123' });
  assert.equal(a.status, 201); T.admin = a.data.token;
  const b = await call('POST', '/api/auth/register-organization', null, { organizationName: 'Org B', name: 'Bob Admin', email: 'b@b.test', password: 'password123' });
  T.adminB = b.data.token;
  assert.equal((await call('POST', '/api/auth/register-organization', null, { organizationName: 'X', name: 'Y', email: 'a@a.test', password: 'password123' })).status, 409);
  assert.equal((await call('POST', '/api/auth/register-organization', null, { organizationName: 'X', name: 'Y', email: 'c@c.test', password: 'short' })).status, 400);
  assert.equal((await call('POST', '/api/auth/login', null, { email: 'a@a.test', password: 'wrong-password' })).status, 401);
  assert.equal((await call('POST', '/api/auth/login', null, { email: 'a@a.test', password: 'password123' })).status, 200);
  for (const p of ['projects', 'tasks', 'departments']) assert.equal((await call('GET', '/api/' + p, T.admin)).data.length, 0, `${p} starts empty`);
  assert.equal((await call('GET', '/api/users', T.admin)).data.length, 1, 'only the registering admin exists');
});

test('invitations create users and cannot be reused', { skip }, async () => {
  Object.assign(T, { m1: await join(T.admin, 'm1@a.test', 'manager', 'Mia Manager'), m2: await join(T.admin, 'm2@a.test', 'manager', 'Max Manager'), e1: await join(T.admin, 'e1@a.test', 'employee', 'Eve Employee'), e2: await join(T.admin, 'e2@a.test', 'employee', 'Eli Employee') });
  const inv = await call('POST', '/api/auth/invitations', T.admin, { email: 'x@a.test', role: 'employee' });
  const token = inv.data.inviteUrl.split('/').pop();
  assert.equal((await call('POST', '/api/auth/accept-invitation', null, { token, name: 'X', password: 'password123' })).status, 201);
  assert.equal((await call('POST', '/api/auth/accept-invitation', null, { token, name: 'X', password: 'password123' })).status, 404);
  assert.equal((await call('POST', '/api/auth/invitations', T.m1.token, { email: 'z@a.test', role: 'employee' })).status, 403, 'manager cannot invite');
});

test('project ownership: draft hidden, publish, single winner on take', { skip }, async () => {
  assert.equal((await call('POST', '/api/projects', T.m1.token, { title: 'Nope' })).status, 403);
  const p = await call('POST', '/api/projects', T.admin, { title: 'Website', priority: 'High', deadline: '2030-01-01' });
  T.proj = p.data._id;
  assert.equal((await call('GET', '/api/projects', T.m1.token)).data.length, 0, 'drafts hidden from managers');
  assert.equal((await call('POST', `/api/projects/${T.proj}/take`, T.m1.token)).status, 409, 'cannot take a draft');
  assert.equal((await call('POST', `/api/projects/${T.proj}/publish`, T.admin)).status, 200);
  const [x, y] = await Promise.all([call('POST', `/api/projects/${T.proj}/take`, T.m1.token), call('POST', `/api/projects/${T.proj}/take`, T.m2.token)]);
  assert.deepEqual([x.status, y.status].sort(), [200, 409], 'exactly one manager wins');
  T.owner = x.status === 200 ? T.m1 : T.m2; T.other = x.status === 200 ? T.m2 : T.m1;
  assert.equal((await call('GET', '/api/projects', T.other.token)).data.length, 0, 'losing manager does not see it');
  assert.equal((await call('PATCH', `/api/projects/${T.proj}/status`, T.other.token, { status: 'Completed' })).status, 404);
  assert.equal((await call('GET', '/api/projects', T.e1.token)).data.length, 0, 'employees see only projects they have tasks in');
});

test('tasks: permissions, consistency, date validation', { skip }, async () => {
  const bad = await call('POST', '/api/tasks', T.other.token, { projectId: T.proj, assigneeId: T.e1.id, title: 'Hack' });
  assert.equal(bad.status, 403);
  assert.equal((await call('POST', '/api/tasks', T.owner.token, { projectId: T.proj, assigneeId: T.admin ? T.m1.id : '', title: 'Bad assignee' })).status, 400, 'assignee must be an employee');
  assert.equal((await call('POST', '/api/tasks', T.owner.token, { projectId: T.proj, assigneeId: T.e1.id, title: 'T', startDate: '2030-02-01', dueDate: '2030-01-01' })).status, 400);
  const t1 = await call('POST', '/api/tasks', T.owner.token, { projectId: T.proj, assigneeId: T.e1.id, title: 'Overdue task', dueDate: '2020-01-01', priority: 'High' });
  assert.equal(t1.status, 201); T.t1 = t1.data._id;
  const t2 = await call('POST', '/api/tasks', T.owner.token, { projectId: T.proj, assigneeId: T.e2.id, title: 'Eli private task' });
  T.t2 = t2.data._id;
  assert.equal((await call('GET', '/api/tasks', T.e1.token)).data.length, 1, 'employee sees only own tasks');
  assert.equal((await call('PATCH', `/api/tasks/${T.t2}`, T.e1.token, { status: 'Completed' })).status, 404, 'cannot touch a colleague task');
  assert.equal((await call('PATCH', `/api/tasks/${T.t1}`, T.other.token, { title: 'x' })).status, 403);
  const u = await call('PATCH', `/api/tasks/${T.t1}`, T.e1.token, { completion: 40, title: 'renamed?', assigneeId: T.e2.id });
  assert.equal(u.data.status, 'In Progress'); assert.equal(u.data.title, 'Overdue task', 'employee cannot edit title'); assert.equal(u.data.assigneeId, T.e1.id, 'employee cannot reassign');
  const d = await call('PATCH', `/api/tasks/${T.t1}`, T.e1.token, { status: 'Completed' });
  assert.equal(d.data.completion, 100); assert.ok(d.data.completedAt);
  const r = await call('PATCH', `/api/tasks/${T.t1}`, T.e1.token, { status: 'Blocked', blockers: 'waiting', completion: 60 });
  assert.equal(r.data.completedAt, null); assert.equal(r.data.status, 'Blocked');
  assert.equal((await call('PATCH', `/api/tasks/${T.t1}`, T.admin, { status: 'Completed' })).status, 403, 'admin is read-only on tasks');
  const list = (await call('GET', '/api/projects', T.admin)).data[0];
  assert.equal(list.tasks, 2); assert.equal(list.completion, 30, 'project completion = average of real task completion');
});

test('milestones and project report', { skip }, async () => {
  assert.equal((await call('POST', '/api/milestones', T.other.token, { projectId: T.proj, title: 'x' })).status, 403);
  const m = await call('POST', '/api/milestones', T.owner.token, { projectId: T.proj, title: 'Design done', dueDate: '2020-01-01' });
  assert.equal(m.status, 201);
  assert.equal((await call('GET', `/api/milestones?projectId=${T.proj}`, T.other.token)).status, 404);
  assert.equal((await call('GET', `/api/milestones?projectId=${T.proj}`, T.e1.token)).data.length, 1);
  assert.equal((await call('GET', `/api/milestones?projectId=${T.proj}`, T.adminB)).status, 404, 'other org cannot read');
  const rep = await call('GET', `/api/projects/${T.proj}/report`, T.owner.token);
  assert.equal(rep.data.tasks.total, 2); assert.equal(rep.data.milestones.late, 1); assert.equal(rep.data.tasks.blocked.length, 1);
  assert.equal((await call('GET', `/api/projects/${T.proj}/report`, T.other.token)).status, 404);
  assert.equal((await call('GET', `/api/projects/${T.proj}/report`, T.e1.token)).status, 403);
});

test('privacy: portfolio and goals scope', { skip }, async () => {
  assert.equal((await call('POST', '/api/goals', T.e1.token, { title: 'Learn SQL', skill: 'SQL', progress: 20 })).status, 201);
  assert.equal((await call('POST', '/api/portfolio', T.e1.token, { type: 'challenge', content: 'Private struggle' })).status, 201);
  assert.equal((await call('POST', '/api/portfolio', T.e1.token, { type: 'progress', content: 'x', projectId: new mongoose.Types.ObjectId().toString() })).status, 400, 'foreign project rejected');
  assert.equal((await call('GET', `/api/goals?userId=${T.e1.id}`, T.e2.token)).status, 403, 'employee cannot read colleague');
  assert.equal((await call('GET', `/api/portfolio?userId=${T.e1.id}`, T.e2.token)).status, 403);
  assert.equal((await call('GET', `/api/portfolio?userId=${T.e1.id}`, T.other.token)).status, 403, 'unrelated manager blocked');
  assert.equal((await call('GET', `/api/portfolio?userId=${T.e1.id}`, T.adminB)).status, 403, 'other org blocked');
  assert.equal((await call('GET', `/api/portfolio?userId=${T.e1.id}`, T.owner.token)).data.length, 1);
  assert.equal((await call('GET', `/api/analytics/employee/${T.e1.id}`, T.owner.token)).data.openTasks.length, 1);
  assert.equal((await call('GET', `/api/analytics/employee/${T.e1.id}`, T.other.token)).status, 403);
  assert.equal((await call('POST', '/api/goals', T.owner.token, { title: 'x' })).status, 403, 'managers do not write employee goals');
});

test('feedback is private until the manager shares it', { skip }, async () => {
  assert.equal((await call('POST', '/api/feedback', T.other.token, { employeeId: T.e1.id, content: 'x' })).status, 403);
  const f = await call('POST', '/api/feedback', T.owner.token, { employeeId: T.e1.id, content: 'Good work' });
  assert.equal(f.status, 201);
  assert.equal((await call('GET', '/api/feedback', T.e1.token)).data.length, 0, 'draft invisible to employee');
  assert.equal((await call('PATCH', `/api/feedback/${f.data._id}`, T.e1.token, { status: 'shared' })).status, 403, 'employee cannot publish');
  assert.equal((await call('PATCH', `/api/feedback/${f.data._id}`, T.owner.token, { status: 'shared' })).status, 200);
  assert.equal((await call('GET', '/api/feedback', T.e1.token)).data.length, 1);
  assert.equal((await call('GET', '/api/feedback', T.e2.token)).data.length, 0);
});

test('dashboards use real numbers and are tenant-isolated', { skip }, async () => {
  const a = (await call('GET', '/api/analytics/overview', T.admin)).data;
  assert.deepEqual(a.users, { admin: 1, manager: 2, employee: 3 });
  assert.equal(a.tasks.total, 2); assert.equal(a.tasks.overdue, 1); assert.equal(a.trend.length, 8);
  const mgr = (await call('GET', '/api/analytics/overview', T.owner.token)).data;
  assert.equal(mgr.team.length, 2); assert.equal(mgr.projects.length, 1);
  assert.equal((await call('GET', '/api/analytics/overview', T.other.token)).data.projects.length, 0);
  const emp = (await call('GET', '/api/analytics/overview', T.e2.token)).data;
  assert.equal(emp.openTasks.length, 1); assert.ok(!JSON.stringify(emp).includes('Overdue task'), 'no colleague data in employee context');
  const b = (await call('GET', '/api/analytics/overview', T.adminB)).data;
  assert.deepEqual(b.users, { admin: 1, manager: 0, employee: 0 }); assert.equal(b.projects.total, 0);
  assert.equal((await call('GET', '/api/users', T.adminB)).data.length, 1);
  assert.equal((await call('PATCH', `/api/users/${T.e1.id}`, T.adminB, { active: false })).status, 404, 'cannot manage another org user');
});

test('departments, role guards, password reset', { skip }, async () => {
  assert.equal((await call('POST', '/api/departments', T.owner.token, { name: 'Ops' })).status, 403);
  assert.equal((await call('POST', '/api/departments', T.admin, { name: 'Ops' })).status, 201);
  assert.equal((await call('POST', '/api/departments', T.admin, { name: 'Ops' })).status, 409);
  assert.equal((await call('GET', '/api/departments', T.adminB)).data.length, 0);
  assert.equal((await call('PATCH', `/api/users/${T.owner.id}`, T.admin, { role: 'employee' })).status, 409, 'manager owning a project cannot be demoted');
  assert.equal((await call('PATCH', `/api/users/${T.other.id}`, T.admin, { active: false })).status, 200);
  assert.equal((await call('GET', '/api/auth/me', T.other.token)).status, 401, 'deactivated user token rejected');
  const link = await call('POST', `/api/users/${T.e2.id}/reset-link`, T.admin);
  const token = link.data.resetUrl.split('/').pop();
  assert.equal((await call('POST', `/api/users/${T.e2.id}/reset-link`, T.m1.token)).status, 403);
  assert.equal((await call('POST', '/api/auth/reset-password', null, { token, password: 'newpassword1' })).status, 200);
  assert.equal((await call('POST', '/api/auth/login', null, { email: 'e2@a.test', password: 'newpassword1' })).status, 200);
  assert.equal((await call('POST', '/api/auth/reset-password', null, { token, password: 'again-again1' })).status, 404, 'reset link single use');
  assert.equal((await call('GET', '/api/projects')).status, 401);
});

test('AI: unavailable without key; scoped context with key; drafts stay private', { skip }, async () => {
  assert.equal((await call('GET', '/api/ai/status', T.e1.token)).data.enabled, false);
  const no = await call('POST', '/api/ai/chat', T.e1.token, { message: 'hi' });
  assert.equal(no.status, 503); assert.equal(no.code, 'AI_UNAVAILABLE');
  process.env.OPENAI_API_KEY = 'stub-key'; process.env.OPENAI_BASE_URL = `http://127.0.0.1:${aiStub.address().port}`;
  const r = await call('POST', '/api/ai/chat', T.e1.token, { message: 'Analyse my workload' });
  assert.equal(r.status, 200);
  assert.ok(r.data.reply.includes('Overdue task') && !r.data.reply.includes('Eli private task'), 'employee prompt holds only own data');
  assert.equal((await call('GET', '/api/ai/history', T.e1.token)).data.length, 2);
  assert.equal((await call('GET', '/api/ai/history', T.e2.token)).data.length, 0, 'history is per user');
  assert.equal((await call('POST', '/api/ai/chat', T.e1.token, { message: 'x'.repeat(2001) })).status, 400);
  const draft = await call('POST', '/api/ai/review-draft', T.owner.token, { employeeId: T.e1.id });
  assert.equal(draft.status, 201); assert.equal(draft.data.status, 'draft'); assert.equal(draft.data.aiDraft, true);
  assert.equal((await call('POST', '/api/ai/review-draft', T.e1.token, { employeeId: T.e1.id })).status, 403, 'employees cannot request reviews');
  const m3 = await join(T.admin, 'm3@a.test', 'manager', 'Mo Manager');
  assert.equal((await call('POST', '/api/ai/review-draft', m3.token, { employeeId: T.e1.id })).status, 403, 'manager outside the team cannot draft reviews');
  const rep = await call('POST', '/api/ai/project-report', T.admin, { projectId: T.proj });
  assert.equal(rep.status, 200); assert.ok(rep.data.summary.startsWith('STUB::'));
  assert.equal((await call('GET', '/api/feedback', T.e1.token)).data.some((f) => f.aiDraft), false, 'AI draft not visible to employee');
  delete process.env.OPENAI_API_KEY; delete process.env.OPENAI_BASE_URL;
});
