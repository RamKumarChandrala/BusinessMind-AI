import jwt from 'jsonwebtoken';
import { authConfig } from '../config/auth.config.js';
import { User } from '../models/index.js';
import { ah, HttpError } from '../utils/http.js';

export const signToken = (user) => jwt.sign({ sub: String(user._id), role: user.role }, authConfig.jwtSecret, { expiresIn: authConfig.expiresIn });
export const verifyToken = (token) => jwt.verify(token, authConfig.jwtSecret);

export const authenticate = ah(async (req, res, next) => {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) throw new HttpError(401, 'Authentication required');
  let payload;
  try { payload = verifyToken(token); } catch { throw new HttpError(401, 'Your session is invalid or has expired. Please sign in again.'); }
  const user = await User.findById(payload.sub);
  if (!user || !user.active) throw new HttpError(401, 'This account is no longer active');
  req.user = user;
  req.orgId = user.organizationId;
  next();
});
export const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role) ? next() : next(new HttpError(403, 'You do not have permission to do this'));
