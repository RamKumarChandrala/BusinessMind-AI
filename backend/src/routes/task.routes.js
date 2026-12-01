import { Router } from 'express';
import { Project, Task, User, PRIORITIES, TASK_STATUSES } from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ah, HttpError, idParam, ok, oneOf, pick, required, validId } from '../utils/http.js';
import { logActivity } from '../services/activity.service.js';
import { managerProjectIds } from '../services/scope.service.js';

const r = Router();
r.use(authenticate);
r.param('id', idParam);
const MANAGER_FIELDS = ['title', 'description', 'assigneeId', 'priority', 'startDate', 'dueDate', 'status', 'completion', 'notes', 'blockers'];
const EMPLOYEE_FIELDS = ['status', 'completion', 'notes', 'blockers'];

// Keeps status, completion and completedAt consistent.
function checkDates(t) {
  if (t.startDate && t.dueDate && new Date(t.dueDate) < new Date(t.startDate)) throw new HttpError(400, 'Due date cannot be before the start date');
}
function normalize(t) {
  if (t.completion !== undefined) t.completion = Math.max(0, Math.min(100, Number(t.completion) || 0));
  if (t.status === 'Completed') { t.completion = 100; t.completedAt = t.completedAt || new Date(); }
  else { t.completedAt = null; if (t.completion === 100) { t.status = 'Completed'; t.completedAt = new Date(); } else if (t.status === 'Not Started' && t.completion > 0) t.status = 'In Progress'; }
}

r.get('/', ah(async (req, res) => {
  const q = { organizationId: req.orgId };
  if (req.user.role === 'employee') q.assigneeId = req.user._id;
  if (req.user.role === 'manager') q.projectId = { $in: await managerProjectIds(req.user) };
  if (req.query.projectId) { if (!validId(req.query.projectId)) throw new HttpError(400, 'Invalid projectId'); q.projectId = q.projectId ? { $in: (q.projectId.$in || []).filter((i) => String(i) === req.query.projectId) } : req.query.projectId; }
  res.json(ok(await Task.find(q).populate('assigneeId', 'name').populate('projectId', 'title').sort('dueDate').lean()));
}));

r.post('/', requireRole('manager'), ah(async (req, res) => {
  const { projectId, assigneeId, title } = req.body;
  required({ projectId, assigneeId, title });
  if (!validId(projectId) || !validId(assigneeId)) throw new HttpError(400, 'Invalid project or assignee');
  const project = await Project.findOne({ _id: projectId, organizationId: req.orgId, managerId: req.user._id, status: { $in: ['In Progress', 'On Hold'] } });
  if (!project) throw new HttpError(403, 'You can only add tasks to your own active projects');
  if (!(await User.exists({ _id: assigneeId, organizationId: req.orgId, role: 'employee', active: true }))) throw new HttpError(400, 'Assignee must be an active employee in your organization');
  if (req.body.priority) oneOf(req.body.priority, PRIORITIES, 'priority');
  const t = new Task({ ...pick(req.body, MANAGER_FIELDS), organizationId: req.orgId, projectId, assigneeId, createdBy: req.user._id });
  normalize(t); checkDates(t);
  await t.save();
  await logActivity(req.user, 'task.created', t.title);
  res.status(201).json(ok(t));
}));

r.patch('/:id', requireRole('manager', 'employee'), ah(async (req, res) => {
  const t = await Task.findOne({ _id: req.params.id, organizationId: req.orgId });
  if (!t) throw new HttpError(404, 'Task not found');
  let fields;
  if (req.user.role === 'employee') { if (String(t.assigneeId) !== String(req.user._id)) throw new HttpError(404, 'Task not found'); fields = EMPLOYEE_FIELDS; }
  else {
    if (!(await Project.exists({ _id: t.projectId, managerId: req.user._id }))) throw new HttpError(403, 'This task is outside your projects');
    fields = MANAGER_FIELDS;
    if (req.body.assigneeId && !(await User.exists({ _id: req.body.assigneeId, organizationId: req.orgId, role: 'employee', active: true }))) throw new HttpError(400, 'Invalid assignee');
  }
  const data = pick(req.body, fields);
  if (data.status) oneOf(data.status, TASK_STATUSES, 'status');
  if (data.priority) oneOf(data.priority, PRIORITIES, 'priority');
  Object.assign(t, data);
  normalize(t); checkDates(t);
  await t.save();
  await logActivity(req.user, 'task.updated', `${t.title}: ${t.status} ${t.completion}%`);
  res.json(ok(t));
}));

r.delete('/:id', requireRole('manager'), ah(async (req, res) => {
  const t = await Task.findOne({ _id: req.params.id, organizationId: req.orgId });
  if (!t || !(await Project.exists({ _id: t.projectId, managerId: req.user._id }))) throw new HttpError(404, 'Task not found');
  await t.deleteOne();
  await logActivity(req.user, 'task.deleted', t.title);
  res.json(ok({ deleted: true }));
}));
export default r;
