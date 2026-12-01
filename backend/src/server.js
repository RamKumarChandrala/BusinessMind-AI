
import dns from 'node:dns';

import app from './app.js';
import { config, validateConfig } from './config/index.js';
import { connectDB } from './config/database.js';

// Use Google DNS for MongoDB Atlas SRV resolution
dns.setServers(['8.8.8.8', '8.8.4.4']);

try {
  validateConfig();
} catch (e) {
  console.error(`\n[config] ${e.message}\n`);
  process.exit(1);
}

connectDB()
  .then(() => {
    app.listen(config.port, () => {
      console.log(
        `[api] BusinessMind AI API on http://localhost:${config.port}/api/health`
      );
    });
  })
  .catch((e) => {
    console.error(`\n${e.message}\n`);
    process.exit(1);
  });
