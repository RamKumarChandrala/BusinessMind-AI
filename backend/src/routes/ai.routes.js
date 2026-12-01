import { Router } from 'express';
import { aiConfig } from '../config/ai.config.js';
import { AIConversation, Feedback } from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ah, HttpError, ok, required, validId } from '../utils/http.js';
import { buildContext, employeeContext, projectReport } from '../services/analytics.service.js';
import { authorizedEmployee } from '../services/scope.service.js';
import { Project } from '../models/index.js';
import { chatCompletion, systemPrompt } from '../services/ai.service.js';

const r = Router();
r.use(authenticate);
r.get('/status', (req, res) => res.json(ok({ enabled: aiConfig.enabled })));
r.get('/history', ah(async (req, res) => {
  const c = await AIConversation.findOne({ organizationId: req.orgId, userId: req.user._id }).lean();
  res.json(ok(c?.messages || []));
}));
r.delete('/history', ah(async (req, res) => { await AIConversation.deleteOne({ organizationId: req.orgId, userId: req.user._id }); res.json(ok({ cleared: true })); }));

r.post('/chat', ah(async (req, res) => {
  const message = String(req.body.message || '').trim();
  required({ message });
  if (message.length > 2000) throw new HttpError(400, 'Message is too long (max 2000 characters)');
  const convo = (await AIConversation.findOne({ organizationId: req.orgId, userId: req.user._id })) || new AIConversation({ organizationId: req.orgId, userId: req.user._id, messages: [] });
  const context = await buildContext(req.user); // always rebuilt server-side from the caller's authorized scope
  const history = convo.messages.slice(-10).map((m) => ({ role: m.role, content: m.content }));
  const reply = await chatCompletion([{ role: 'system', content: systemPrompt(req.user.role, context) }, ...history, { role: 'user', content: message }]);
  convo.messages.push({ role: 'user', content: message }, { role: 'assistant', content: reply });
  convo.messages = convo.messages.slice(-40);
  await convo.save();
  res.json(ok({ reply }));
}));

// Manager: AI drafts a review from documented evidence. Saved as a private draft; the manager must edit and share it.
r.post('/review-draft', requireRole('manager'), ah(async (req, res) => {
  const { employeeId } = req.body;
  if (!validId(employeeId)) throw new HttpError(400, 'Invalid employeeId');
  const emp = await authorizedEmployee(req.user, employeeId);
  if (!emp) throw new HttpError(403, 'This employee is outside your team');
  const context = await employeeContext(req.orgId, emp._id, { includeFeedback: false });
  const text = await chatCompletion([
    { role: 'system', content: systemPrompt('manager', context) },
    { role: 'user', content: `Draft a performance review for ${emp.name} for their manager to edit. Use sections: Contributions, Strengths (only what the records show), Areas to improve, Goal and skill progress, Suggested next steps. Cite the records you rely on. Do not make any employment decision or recommendation.` },
  ]);
  const f = await Feedback.create({ organizationId: req.orgId, employeeId: emp._id, managerId: req.user._id, content: text, aiDraft: true, status: 'draft' });
  res.status(201).json(ok(f));
}));
// Admin/owning manager: AI narrative of the computed project report (numbers come from the database).
r.post('/project-report', requireRole('admin', 'manager'), ah(async (req, res) => {
  if (!validId(req.body.projectId)) throw new HttpError(400, 'Invalid projectId');
  const q = { _id: req.body.projectId, organizationId: req.orgId };
  if (req.user.role === 'manager') q.managerId = req.user._id;
  const p = await Project.findOne(q);
  if (!p) throw new HttpError(404, 'Project not found');
  const report = await projectReport(p);
  const text = await chatCompletion([{ role: 'system', content: systemPrompt(req.user.role, report) }, { role: 'user', content: 'Write a short project status report: overall status, risks and blockers, workload balance, and recommended next steps. Use only the numbers in the context.' }]);
  res.json(ok({ report, summary: text }));
}));
export default r;
