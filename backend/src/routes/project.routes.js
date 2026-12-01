import { Router } from 'express';
import { Project, Task } from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ah, HttpError, idParam, ok, oneOf, pick, required } from '../utils/http.js';
import { logActivity } from '../services/activity.service.js';
import { projectCompletion, projectReport } from '../services/analytics.service.js';
import { PRIORITIES } from '../models/index.js';

const r = Router();
r.use(authenticate);
r.param('id', idParam);
const FIELDS = ['title', 'description', 'objectives', 'expectedOutcomes', 'department', 'priority', 'deadline'];
const withCompletion = async (projects) => {
  const comp = await projectCompletion(projects.map((p) => p._id));
  return projects.map((p) => ({ ...p, ...(comp.get(String(p._id)) || { completion: 0, tasks: 0, done: 0 }) }));
};

r.get('/', ah(async (req, res) => {
  const u = req.user, base = { organizationId: req.orgId };
  let q;
  if (u.role === 'admin') q = base;
  else if (u.role === 'manager') q = { ...base, $or: [{ status: 'Available', managerId: null }, { managerId: u._id }] };
  else q = { ...base, _id: { $in: await Task.find({ ...base, assigneeId: u._id }).distinct('projectId') } };
  const list = await Project.find(q).populate('managerId', 'name').sort('-createdAt').lean();
  res.json(ok(await withCompletion(list)));
}));

r.post('/', requireRole('admin'), ah(async (req, res) => {
  required({ title: req.body.title });
  if (req.body.priority) oneOf(req.body.priority, PRIORITIES, 'priority');
  const p = await Project.create({ ...pick(req.body, FIELDS), organizationId: req.orgId, createdBy: req.user._id, status: 'Draft' });
  await logActivity(req.user, 'project.created', p.title);
  res.status(201).json(ok(p));
}));

r.patch('/:id', requireRole('admin'), ah(async (req, res) => {
  const p = await Project.findOne({ _id: req.params.id, organizationId: req.orgId });
  if (!p) throw new HttpError(404, 'Project not found');
  if (req.body.priority) oneOf(req.body.priority, PRIORITIES, 'priority');
  Object.assign(p, pick(req.body, FIELDS));
  await p.save();
  await logActivity(req.user, 'project.updated', p.title);
  res.json(ok(p));
}));

r.post('/:id/publish', requireRole('admin'), ah(async (req, res) => {
  const p = await Project.findOneAndUpdate({ _id: req.params.id, organizationId: req.orgId, status: 'Draft' }, { status: 'Available' }, { new: true });
  if (!p) throw new HttpError(409, 'Only draft projects can be published to the manager pool');
  await logActivity(req.user, 'project.published', p.title);
  res.json(ok(p));
}));

r.post('/:id/archive', requireRole('admin'), ah(async (req, res) => {
  const p = await Project.findOneAndUpdate({ _id: req.params.id, organizationId: req.orgId }, { status: 'Archived' }, { new: true });
  if (!p) throw new HttpError(404, 'Project not found');
  await logActivity(req.user, 'project.archived', p.title);
  res.json(ok(p));
}));

// Atomic claim: only one manager can win an Available project.
r.post('/:id/take', requireRole('manager'), ah(async (req, res) => {
  const p = await Project.findOneAndUpdate({ _id: req.params.id, organizationId: req.orgId, status: 'Available', managerId: null }, { managerId: req.user._id, status: 'In Progress' }, { new: true });
  if (!p) throw new HttpError(409, 'This project is no longer available');
  await logActivity(req.user, 'project.taken', p.title);
  res.json(ok(p));
}));

r.patch('/:id/status', requireRole('manager'), ah(async (req, res) => {
  oneOf(req.body.status, ['In Progress', 'On Hold', 'Completed'], 'status');
  const p = await Project.findOneAndUpdate({ _id: req.params.id, organizationId: req.orgId, managerId: req.user._id, status: { $ne: 'Archived' } }, { status: req.body.status }, { new: true });
  if (!p) throw new HttpError(404, 'Project not found or not yours');
  await logActivity(req.user, 'project.status', `${p.title}: ${p.status}`);
  res.json(ok(p));
}));
r.get('/:id/report', requireRole('admin', 'manager'), ah(async (req, res) => {
  const q = { _id: req.params.id, organizationId: req.orgId };
  if (req.user.role === 'manager') q.managerId = req.user._id;
  const p = await Project.findOne(q);
  if (!p) throw new HttpError(404, 'Project not found');
  res.json(ok(await projectReport(p)));
}));
export default r;
