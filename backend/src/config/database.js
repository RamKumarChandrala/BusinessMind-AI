import mongoose from 'mongoose';
import { config, validateConfig } from './index.js';
let pending = null;
// Cached connection: safe for both a long-running server and Vercel functions.
export async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  validateConfig();
  if (!pending) {
    pending = mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 })
      .then((m) => { console.log('[db] MongoDB connected'); return m.connection; })
      .catch((e) => { pending = null; console.error(`[db] MongoDB connection failed: ${e.message}`); throw new Error(`Could not connect to MongoDB Atlas: ${e.message}. Check MONGODB_URI and the Atlas Network Access list.`); });
  }
  return pending;
}
