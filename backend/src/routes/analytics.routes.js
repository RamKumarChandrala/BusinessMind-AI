import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ah, HttpError, idParam, ok } from '../utils/http.js';
import { buildContext, employeeContext } from '../services/analytics.service.js';
import { authorizedEmployee } from '../services/scope.service.js';
const r = Router();
r.use(authenticate);
r.param('id', idParam);
r.get('/overview', ah(async (req, res) => res.json(ok(await buildContext(req.user)))));
// Manager/admin: one employee's work analysis, only within the caller's authorized scope.
r.get('/employee/:id', requireRole('admin', 'manager'), ah(async (req, res) => {
  const emp = await authorizedEmployee(req.user, req.params.id);
  if (!emp) throw new HttpError(403, 'This employee is outside your team');
  res.json(ok({ name: emp.name, ...(await employeeContext(req.orgId, emp._id)) }));
}));
export default r;
