// JWT + password hashing settings. Values come from backend/.env.
export const authConfig = {
  get jwtSecret() { return process.env.JWT_SECRET; },
  get expiresIn() { return process.env.JWT_EXPIRES_IN || '7d'; },
  saltRounds: 12,
  minPasswordLength: 8,
  invitationDays: 7,
};
