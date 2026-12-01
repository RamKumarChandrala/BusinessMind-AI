import mongoose from 'mongoose';
export class HttpError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
export const ok = (data) => ({ success: true, data });
export const required = (obj) => {
  const missing = Object.entries(obj).filter(([, v]) => v === undefined || v === null || String(v).trim() === '').map(([k]) => k);
  if (missing.length) throw new HttpError(400, `Missing required field(s): ${missing.join(', ')}`);
};
export const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || ''));
export const oneOf = (v, list, name) => { if (!list.includes(v)) throw new HttpError(400, `${name} must be one of: ${list.join(', ')}`); };
export const validId = (id) => mongoose.isValidObjectId(id);
export const idParam = (req, res, next, id) => (validId(id) ? next() : next(new HttpError(400, 'Invalid id')));
export const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));
