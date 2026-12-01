import { Activity } from '../models/index.js';
export const logActivity = (user, action, detail = '') =>
  Activity.create({ organizationId: user.organizationId, userId: user._id, action, detail }).catch((e) => console.error('activity log failed', e.message));
