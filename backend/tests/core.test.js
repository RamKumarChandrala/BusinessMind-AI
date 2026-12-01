import { test } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';
const { signToken, verifyToken, requireRole } = await import('../src/middleware/auth.js');
const { validateConfig } = await import('../src/config/index.js');
const { chatCompletion } = await import('../src/services/ai.service.js');
const { errorHandler } = await import('../src/middleware/error.js');

test('password hashing verifies and rejects', async () => {
  const h = await bcrypt.hash('correct-horse', 4);
  assert.ok(await bcrypt.compare('correct-horse', h)); assert.ok(!(await bcrypt.compare('wrong', h)));
});
test('JWT round-trip and tamper rejection', () => {
  const t = signToken({ _id: 'abc', role: 'manager' });
  assert.equal(verifyToken(t).sub, 'abc');
  assert.throws(() => verifyToken(t.slice(0, -2) + 'xx'));
});
test('role middleware allows and blocks', () => {
  let err; const run = (role) => { err = undefined; requireRole('admin')({ user: { role } }, {}, (e) => { err = e; }); return err; };
  assert.equal(run('admin'), undefined); assert.equal(run('employee').status, 403);
});
test('config validation names missing variables', () => {
  const saved = process.env.MONGODB_URI; delete process.env.MONGODB_URI;
  assert.throws(() => validateConfig(), /MONGODB_URI/); if (saved) process.env.MONGODB_URI = saved;
});
test('AI reports unavailable without a key (no fake responses)', async () => {
  delete process.env.OPENAI_API_KEY;
  await assert.rejects(() => chatCompletion([]), (e) => e.status === 503 && e.code === 'AI_UNAVAILABLE');
});
test('error handler formats responses', () => {
  let out; const res = { status(s) { out = { s }; return this; }, json(b) { out.b = b; } };
  errorHandler({ status: 403, message: 'no' }, {}, res, () => {});
  assert.equal(out.s, 403); assert.equal(out.b.success, false);
});
