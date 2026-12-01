import 'dotenv/config';
// Central place for general settings. Secrets live in backend/.env (see .env.example).
export const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  get mongoUri() { return process.env.MONGODB_URI || ''; },
  get clientUrls() { return (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean); },
  get clientUrl() { return this.clientUrls[0]; },
};
export function validateConfig() {
  const missing = ['MONGODB_URI', 'JWT_SECRET'].filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(', ')}. Copy backend/.env.example to backend/.env and fill them in.`);
  if (process.env.JWT_SECRET.length < 24) throw new Error('JWT_SECRET is too short. Use at least 24 random characters.');
}
