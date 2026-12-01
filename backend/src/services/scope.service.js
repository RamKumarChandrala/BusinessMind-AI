import { Project, Task, User } from '../models/index.js';
export const managerProjectIds = (user) => Project.find({ organizationId: user.organizationId, managerId: user._id }).distinct('_id');
// Returns the employee if `user` is allowed to see their private records, otherwise null.
export async function authorizedEmployee(user, employeeId) {
  const emp = await User.findOne({ _id: employeeId, organizationId: user.organizationId, role: 'employee' });
  if (!emp) return null;
  if (user.role === 'admin') return emp;
  if (user.role === 'employee') return String(user._id) === String(employeeId) ? emp : null;
  const ids = await managerProjectIds(user);
  const has = await Task.exists({ organizationId: user.organizationId, assigneeId: employeeId, projectId: { $in: ids } });
  return has ? emp : null;
}

// Returns the project if `user` may view it, otherwise null.
export async function viewableProject(user, projectId) {
  const base = { _id: projectId, organizationId: user.organizationId };
  if (user.role === 'admin') return Project.findOne(base);
  if (user.role === 'manager') return Project.findOne({ ...base, $or: [{ managerId: user._id }, { status: 'Available', managerId: null }] });
  const has = await Task.exists({ organizationId: user.organizationId, projectId, assigneeId: user._id });
  return has ? Project.findOne(base) : null;
}
