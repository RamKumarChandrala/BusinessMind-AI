import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Invitation, Organization, PasswordReset, User } from '../models/index.js';
import { authConfig } from '../config/auth.config.js';
import { config } from '../config/index.js';
import { authenticate, requireRole, signToken } from '../middleware/auth.js';
import { ah, HttpError, isEmail, ok, oneOf, required } from '../utils/http.js';
import { logActivity } from '../services/activity.service.js';

const r = Router();
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, department: u.department, organizationId: u.organizationId });
const hash = (pw) => { if (String(pw).length < authConfig.minPasswordLength) throw new HttpError(400, `Password must be at least ${authConfig.minPasswordLength} characters`); return bcrypt.hash(pw, authConfig.saltRounds); };

r.post('/register-organization', ah(async (req, res) => {
  const { organizationName, name, email, password } = req.body;
  required({ organizationName, name, email, password });
  if (!isEmail(email)) throw new HttpError(400, 'Enter a valid email address');
  if (await User.exists({ email: email.toLowerCase() })) throw new HttpError(409, 'An account with this email already exists');
  const passwordHash = await hash(password);
  const org = await Organization.create({ name: organizationName });
  const user = await User.create({ organizationId: org._id, name, email, passwordHash, role: 'admin' });
  await logActivity(user, 'organization.created', org.name);
  res.status(201).json(ok({ token: signToken(user), user: publicUser(user), organization: { id: org._id, name: org.name } }));
}));

r.post('/login', ah(async (req, res) => {
  const { email, password } = req.body;
  required({ email, password });
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+passwordHash');
  if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(401, 'Incorrect email or password');
  res.json(ok({ token: signToken(user), user: publicUser(user) }));
}));

r.get('/me', authenticate, ah(async (req, res) => {
  const org = await Organization.findById(req.orgId).lean();
  res.json(ok({ user: publicUser(req.user), organization: { id: org._id, name: org.name } }));
}));

r.patch('/me', authenticate, ah(async (req, res) => {
  const { name, password, currentPassword } = req.body;
  if (name) req.user.name = name;
  if (password) {
    const u = await User.findById(req.user._id).select('+passwordHash');
    if (!currentPassword || !(await bcrypt.compare(currentPassword, u.passwordHash))) throw new HttpError(400, 'Current password is incorrect');
    req.user.passwordHash = await hash(password);
  }
  await req.user.save();
  res.json(ok({ user: publicUser(req.user) }));
}));

// ---- Invitations ----
r.post('/invitations', authenticate, requireRole('admin'), ah(async (req, res) => {
  const { email, role, department = '' } = req.body;
  required({ email, role });
  if (!isEmail(email)) throw new HttpError(400, 'Enter a valid email address');
  oneOf(role, ['manager', 'employee'], 'role');
  if (await User.exists({ email: email.toLowerCase() })) throw new HttpError(409, 'A user with this email already exists');
  const token = crypto.randomBytes(24).toString('hex');
  const inv = await Invitation.create({ organizationId: req.orgId, email, role, department, token, invitedBy: req.user._id, expiresAt: new Date(Date.now() + authConfig.invitationDays * 864e5) });
  await logActivity(req.user, 'user.invited', `${email} as ${role}`);
  res.status(201).json(ok({ invitation: inv, inviteUrl: `${config.clientUrl}/accept-invite/${token}` }));
}));
r.get('/invitations', authenticate, requireRole('admin'), ah(async (req, res) => {
  const list = await Invitation.find({ organizationId: req.orgId, acceptedAt: null }).sort('-createdAt').lean();
  res.json(ok(list.map((i) => ({ ...i, inviteUrl: `${config.clientUrl}/accept-invite/${i.token}`, expired: i.expiresAt < new Date() }))));
}));
r.delete('/invitations/:id', authenticate, requireRole('admin'), ah(async (req, res) => {
  await Invitation.deleteOne({ _id: req.params.id, organizationId: req.orgId, acceptedAt: null });
  res.json(ok({ deleted: true }));
}));
r.get('/invitations/token/:token', ah(async (req, res) => {
  const inv = await Invitation.findOne({ token: req.params.token, acceptedAt: null, expiresAt: { $gt: new Date() } }).lean();
  if (!inv) throw new HttpError(404, 'This invitation is invalid or has expired');
  const org = await Organization.findById(inv.organizationId).lean();
  res.json(ok({ email: inv.email, role: inv.role, organization: org.name }));
}));
r.post('/accept-invitation', ah(async (req, res) => {
  const { token, name, password } = req.body;
  required({ token, name, password });
  const inv = await Invitation.findOne({ token, acceptedAt: null, expiresAt: { $gt: new Date() } });
  if (!inv) throw new HttpError(404, 'This invitation is invalid or has expired');
  if (await User.exists({ email: inv.email })) throw new HttpError(409, 'A user with this email already exists');
  const user = await User.create({ organizationId: inv.organizationId, name, email: inv.email, passwordHash: await hash(password), role: inv.role, department: inv.department });
  inv.acceptedAt = new Date(); await inv.save();
  await logActivity(user, 'user.joined', inv.role);
  res.status(201).json(ok({ token: signToken(user), user: publicUser(user) }));
}));
r.get('/reset-password/:token', ah(async (req, res) => {
  const pr = await PasswordReset.findOne({ token: req.params.token, expiresAt: { $gt: new Date() } }).populate('userId', 'email');
  if (!pr) throw new HttpError(404, 'This reset link is invalid or has expired');
  res.json(ok({ email: pr.userId.email }));
}));
r.post('/reset-password', ah(async (req, res) => {
  const { token, password } = req.body;
  required({ token, password });
  const pr = await PasswordReset.findOne({ token, expiresAt: { $gt: new Date() } });
  if (!pr) throw new HttpError(404, 'This reset link is invalid or has expired');
  const user = await User.findById(pr.userId);
  user.passwordHash = await hash(password);
  await user.save(); await pr.deleteOne();
  await logActivity(user, 'user.password_reset', '');
  res.json(ok({ reset: true }));
}));
export default r;
