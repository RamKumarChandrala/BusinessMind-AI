import mongoose from 'mongoose';
const { Schema } = mongoose;
const ref = (m, extra = {}) => ({ type: Schema.Types.ObjectId, ref: m, ...extra });
const def = (name, schema) => mongoose.models[name] || mongoose.model(name, new Schema(schema, { timestamps: true }));

export const ROLES = ['admin', 'manager', 'employee'];
export const PROJECT_STATUSES = ['Draft', 'Available', 'In Progress', 'On Hold', 'Completed', 'Archived'];
export const TASK_STATUSES = ['Not Started', 'In Progress', 'Blocked', 'Completed'];
export const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
export const ENTRY_TYPES = ['progress', 'accomplishment', 'challenge', 'skill', 'reflection'];

export const Organization = def('Organization', { name: { type: String, required: true, trim: true, maxlength: 120 } });
export const User = def('User', {
  organizationId: ref('Organization', { required: true, index: true }),
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ROLES, required: true },
  department: { type: String, trim: true, default: '' },
  active: { type: Boolean, default: true },
});
export const Invitation = def('Invitation', {
  organizationId: ref('Organization', { required: true, index: true }),
  email: { type: String, required: true, lowercase: true, trim: true },
  role: { type: String, enum: ['manager', 'employee'], required: true },
  department: { type: String, default: '' },
  token: { type: String, required: true, unique: true },
  invitedBy: ref('User', { required: true }),
  expiresAt: { type: Date, required: true },
  acceptedAt: Date,
});
export const Project = def('Project', {
  organizationId: ref('Organization', { required: true, index: true }),
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, default: '' },
  objectives: { type: String, default: '' },
  expectedOutcomes: { type: String, default: '' },
  department: { type: String, default: '' },
  priority: { type: String, enum: PRIORITIES, default: 'Medium' },
  deadline: Date,
  status: { type: String, enum: PROJECT_STATUSES, default: 'Draft', index: true },
  managerId: ref('User', { default: null, index: true }),
  createdBy: ref('User'),
});
export const Task = def('Task', {
  organizationId: ref('Organization', { required: true, index: true }),
  projectId: ref('Project', { required: true, index: true }),
  assigneeId: ref('User', { required: true, index: true }),
  createdBy: ref('User'),
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, default: '' },
  priority: { type: String, enum: PRIORITIES, default: 'Medium' },
  startDate: Date,
  dueDate: Date,
  completion: { type: Number, min: 0, max: 100, default: 0 },
  status: { type: String, enum: TASK_STATUSES, default: 'Not Started' },
  notes: { type: String, default: '' },
  blockers: { type: String, default: '' },
  completedAt: Date,
});
export const Goal = def('Goal', {
  organizationId: ref('Organization', { required: true, index: true }),
  userId: ref('User', { required: true, index: true }),
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  skill: { type: String, default: '' },
  targetDate: Date,
  progress: { type: Number, min: 0, max: 100, default: 0 },
});
export const Entry = def('Entry', {
  organizationId: ref('Organization', { required: true, index: true }),
  userId: ref('User', { required: true, index: true }),
  projectId: ref('Project', { default: null }),
  type: { type: String, enum: ENTRY_TYPES, required: true },
  content: { type: String, required: true, maxlength: 4000 },
});
export const Feedback = def('Feedback', {
  organizationId: ref('Organization', { required: true, index: true }),
  employeeId: ref('User', { required: true, index: true }),
  managerId: ref('User', { required: true }),
  content: { type: String, required: true, maxlength: 8000 },
  status: { type: String, enum: ['draft', 'shared'], default: 'draft' },
  aiDraft: { type: Boolean, default: false },
  sharedAt: Date,
});
export const Activity = def('Activity', {
  organizationId: ref('Organization', { required: true, index: true }),
  userId: ref('User'),
  action: String,
  detail: String,
});
export const AIConversation = def('AIConversation', {
  organizationId: ref('Organization', { required: true, index: true }),
  userId: ref('User', { required: true, index: true }),
  messages: [{ role: String, content: String, at: { type: Date, default: Date.now }, _id: false }],
});

export const Department = mongoose.models.Department || mongoose.model('Department', new Schema({
  organizationId: ref('Organization', { required: true, index: true }),
  name: { type: String, required: true, trim: true, maxlength: 80 },
}, { timestamps: true }).index({ organizationId: 1, name: 1 }, { unique: true }));
export const Milestone = def('Milestone', {
  organizationId: ref('Organization', { required: true, index: true }),
  projectId: ref('Project', { required: true, index: true }),
  title: { type: String, required: true, trim: true, maxlength: 160 },
  dueDate: Date,
  status: { type: String, enum: ['Pending', 'Done'], default: 'Pending' },
  completedAt: Date,
});
export const PasswordReset = def('PasswordReset', {
  userId: ref('User', { required: true, index: true }),
  token: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
});
