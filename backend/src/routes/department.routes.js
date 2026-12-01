import { Router } from 'express';
import { Department } from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ah, HttpError, idParam, ok, required } from '../utils/http.js';
import { logActivity } from '../services/activity.service.js';
const r = Router();
r.use(authenticate);
r.param('id', idParam);
r.get('/', ah(async (req, res) => res.json(ok(await Department.find({ organizationId: req.orgId }).sort('name').lean()))));
r.post('/', requireRole('admin'), ah(async (req, res) => {
  required({ name: req.body.name });
  const d = await Department.create({ organizationId: req.orgId, name: req.body.name });
  await logActivity(req.user, 'department.created', d.name);
  res.status(201).json(ok(d));
}));
r.patch('/:id', requireRole('admin'), ah(async (req, res) => {
  required({ name: req.body.name });
  const d = await Department.findOneAndUpdate({ _id: req.params.id, organizationId: req.orgId }, { name: req.body.name }, { new: true });
  if (!d) throw new HttpError(404, 'Department not found');
  res.json(ok(d));
}));
r.delete('/:id', requireRole('admin'), ah(async (req, res) => {
  await Department.deleteOne({ _id: req.params.id, organizationId: req.orgId });
  res.json(ok({ deleted: true }));
}));
export default r;
