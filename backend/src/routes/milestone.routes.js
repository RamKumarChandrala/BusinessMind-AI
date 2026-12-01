import { Router } from 'express';
import { Milestone, Project } from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ah, HttpError, idParam, ok, pick, required, validId } from '../utils/http.js';
import { viewableProject } from '../services/scope.service.js';
import { logActivity } from '../services/activity.service.js';
const r = Router();
r.use(authenticate);
r.param('id', idParam);
const ownProject = (req, projectId) => Project.findOne({ _id: projectId, organizationId: req.orgId, managerId: req.user._id });
r.get('/', ah(async (req, res) => {
  if (!validId(req.query.projectId)) throw new HttpError(400, 'projectId is required');
  if (!(await viewableProject(req.user, req.query.projectId))) throw new HttpError(404, 'Project not found');
  res.json(ok(await Milestone.find({ organizationId: req.orgId, projectId: req.query.projectId }).sort('dueDate').lean()));
}));
r.post('/', requireRole('manager'), ah(async (req, res) => {
  required({ projectId: req.body.projectId, title: req.body.title });
  if (!validId(req.body.projectId) || !(await ownProject(req, req.body.projectId))) throw new HttpError(403, 'You can only add milestones to your own projects');
  const m = await Milestone.create({ ...pick(req.body, ['projectId', 'title', 'dueDate']), organizationId: req.orgId });
  await logActivity(req.user, 'milestone.created', m.title);
  res.status(201).json(ok(m));
}));
r.patch('/:id', requireRole('manager'), ah(async (req, res) => {
  const m = await Milestone.findOne({ _id: req.params.id, organizationId: req.orgId });
  if (!m || !(await ownProject(req, m.projectId))) throw new HttpError(404, 'Milestone not found');
  Object.assign(m, pick(req.body, ['title', 'dueDate', 'status']));
  m.completedAt = m.status === 'Done' ? m.completedAt || new Date() : null;
  await m.save();
  res.json(ok(m));
}));
r.delete('/:id', requireRole('manager'), ah(async (req, res) => {
  const m = await Milestone.findOne({ _id: req.params.id, organizationId: req.orgId });
  if (!m || !(await ownProject(req, m.projectId))) throw new HttpError(404, 'Milestone not found');
  await m.deleteOne();
  res.json(ok({ deleted: true }));
}));
export default r;
