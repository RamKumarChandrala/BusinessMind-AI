import { Router } from 'express';
import { Entry, Feedback, Goal, Task, ENTRY_TYPES } from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ah, HttpError, idParam, ok, oneOf, pick, required } from '../utils/http.js';
import { authorizedEmployee } from '../services/scope.service.js';
import { logActivity } from '../services/activity.service.js';

// Resolves whose records are being read: own by default, or an employee the viewer is authorized to see.
async function targetUser(req) {
  const id = req.query.userId || req.user._id;
  if (String(id) === String(req.user._id) && req.user.role === 'employee') return req.user._id;
  if (!req.query.userId) throw new HttpError(400, 'userId is required');
  const emp = await authorizedEmployee(req.user, id);
  if (!emp) throw new HttpError(403, 'You are not authorized to view this employee');
  return emp._id;
}
function crud(Model, fields, validate) {
  const r = Router();
  r.use(authenticate);
  r.param('id', idParam);
  r.get('/', ah(async (req, res) => res.json(ok(await Model.find({ organizationId: req.orgId, userId: await targetUser(req) }).sort('-createdAt').lean()))));
  r.post('/', requireRole('employee'), ah(async (req, res) => {
    await validate(req.body, req);
    const doc = await Model.create({ ...pick(req.body, fields), organizationId: req.orgId, userId: req.user._id });
    await logActivity(req.user, `${Model.modelName.toLowerCase()}.created`, '');
    res.status(201).json(ok(doc));
  }));
  r.patch('/:id', requireRole('employee'), ah(async (req, res) => {
    const doc = await Model.findOne({ _id: req.params.id, organizationId: req.orgId, userId: req.user._id });
    if (!doc) throw new HttpError(404, 'Record not found');
    Object.assign(doc, pick(req.body, fields));
    await doc.save();
    res.json(ok(doc));
  }));
  r.delete('/:id', requireRole('employee'), ah(async (req, res) => {
    await Model.deleteOne({ _id: req.params.id, organizationId: req.orgId, userId: req.user._id });
    res.json(ok({ deleted: true }));
  }));
  return r;
}
export const portfolioRouter = crud(Entry, ['type', 'content', 'projectId'], async (b, req) => {
  required({ type: b.type, content: b.content }); oneOf(b.type, ENTRY_TYPES, 'type');
  if (b.projectId && !(await Task.exists({ organizationId: req.orgId, projectId: b.projectId, assigneeId: req.user._id }))) throw new HttpError(400, 'You can only link entries to projects you have tasks in');
});
export const goalsRouter = crud(Goal, ['title', 'description', 'skill', 'targetDate', 'progress'], (b) => required({ title: b.title }));

// ---- Feedback & performance reviews (drafts are private to the manager until shared) ----
export const feedbackRouter = (() => {
  const r = Router();
  r.use(authenticate);
  r.param('id', idParam);
  r.get('/', ah(async (req, res) => {
    const q = { organizationId: req.orgId };
    if (req.user.role === 'employee') Object.assign(q, { employeeId: req.user._id, status: 'shared' });
    else if (req.user.role === 'manager') q.managerId = req.user._id;
    if (req.query.employeeId && req.user.role !== 'employee') q.employeeId = req.query.employeeId;
    res.json(ok(await Feedback.find(q).populate('employeeId', 'name').sort('-createdAt').lean()));
  }));
  r.post('/', requireRole('manager'), ah(async (req, res) => {
    const { employeeId, content } = req.body;
    required({ employeeId, content });
    if (!(await authorizedEmployee(req.user, employeeId))) throw new HttpError(403, 'This employee is outside your team');
    const f = await Feedback.create({ organizationId: req.orgId, employeeId, managerId: req.user._id, content, status: 'draft' });
    res.status(201).json(ok(f));
  }));
  r.patch('/:id', requireRole('manager'), ah(async (req, res) => {
    const f = await Feedback.findOne({ _id: req.params.id, organizationId: req.orgId, managerId: req.user._id });
    if (!f) throw new HttpError(404, 'Feedback not found');
    if (req.body.content) f.content = req.body.content;
    if (req.body.status === 'shared' && f.status !== 'shared') { f.status = 'shared'; f.sharedAt = new Date(); await logActivity(req.user, 'feedback.shared', ''); } // manager approval = explicit share
    await f.save();
    res.json(ok(f));
  }));
  r.delete('/:id', requireRole('manager'), ah(async (req, res) => {
    await Feedback.deleteOne({ _id: req.params.id, organizationId: req.orgId, managerId: req.user._id, status: 'draft' });
    res.json(ok({ deleted: true }));
  }));
  return r;
})();
