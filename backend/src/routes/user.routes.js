import { Router } from 'express';
import crypto from 'crypto';
import { PasswordReset, Project, User } from '../models/index.js';
import { config } from '../config/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ah, HttpError, idParam, ok, oneOf, pick } from '../utils/http.js';
import { logActivity } from '../services/activity.service.js';

const r = Router();
r.use(authenticate);
r.param('id', idParam);
// Admin: everyone in the organization. Manager: employee names only (needed to assign tasks).
r.get('/', requireRole('admin', 'manager'), ah(async (req, res) => {
  const q = { organizationId: req.orgId };
  if (req.user.role === 'manager') Object.assign(q, { role: 'employee', active: true });
  res.json(ok(await User.find(q).select(req.user.role === 'admin' ? 'name email role department active createdAt' : 'name department').sort('name').lean()));
}));
r.patch('/:id', requireRole('admin'), ah(async (req, res) => {
  const u = await User.findOne({ _id: req.params.id, organizationId: req.orgId });
  if (!u) throw new HttpError(404, 'User not found');
  if (String(u._id) === String(req.user._id)) throw new HttpError(400, 'You cannot change your own role or status here');
  if (req.body.role) oneOf(req.body.role, ['manager', 'employee'], 'role');
  const leavingManager = u.role === 'manager' && (req.body.role === 'employee' || req.body.active === false);
  if (leavingManager && (await Project.exists({ organizationId: req.orgId, managerId: u._id, status: { $in: ['In Progress', 'On Hold'] } })))
    throw new HttpError(409, 'This manager still owns active projects. Complete or archive them first.');
  Object.assign(u, pick(req.body, ['role', 'department', 'active']));
  await u.save();
  await logActivity(req.user, 'user.updated', u.email);
  res.json(ok(u));
}));
// Admin-issued password reset (no email service: the admin shares the link).
r.post('/:id/reset-link', requireRole('admin'), ah(async (req, res) => {
  const u = await User.findOne({ _id: req.params.id, organizationId: req.orgId });
  if (!u) throw new HttpError(404, 'User not found');
  await PasswordReset.deleteMany({ userId: u._id });
  const token = crypto.randomBytes(24).toString('hex');
  await PasswordReset.create({ userId: u._id, token, expiresAt: new Date(Date.now() + 864e5) });
  await logActivity(req.user, 'user.reset_link', u.email);
  res.status(201).json(ok({ resetUrl: `${config.clientUrl}/reset-password/${token}`, expiresInHours: 24 }));
}));
export default r;
