# Connect your services
All secrets go in **`backend/.env`** (copy from `backend/.env.example`). The only frontend setting is in **`frontend/.env`**.

## 1. MongoDB Atlas -> `backend/.env`: `MONGODB_URI`
1. atlas.mongodb.com → create a free cluster. 2. Database Access → add a user + password. 3. Network Access → add your IP (use 0.0.0.0/0 for Vercel). 4. Connect → Drivers → copy the string and add a database name: `mongodb+srv://USER:PASS@cluster.mongodb.net/businessmind?retryWrites=true&w=majority` (URL-encode special characters in the password). Collections are created automatically on first use.

## 2. Authentication -> `backend/.env`: `JWT_SECRET`, `JWT_EXPIRES_IN`
Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Never reuse it across environments. Hash rounds live in `backend/src/config/auth.config.js`.

## 3. OpenAI (optional) -> `backend/.env`: `OPENAI_API_KEY`, `OPENAI_MODEL`
Create a key at platform.openai.com. Restart the backend. The AI page stops showing "Connect the AI service".

Optional: `OPENAI_BASE_URL` (only for an OpenAI-compatible proxy; leave blank normally). Optional: `AUTH_RATE_LIMIT` (login/register attempts per 15 min per IP, default 30).

## 4. Frontend -> backend -> `frontend/.env`: `VITE_API_BASE_URL`
Local: `http://localhost:5000/api`. Deployed: `https://<backend>.vercel.app/api`. In `backend/.env`, set `CLIENT_URL` to the frontend origin (comma-separate several).

## 5. Vercel (two projects, from the same repo)
- **Backend**: Root Directory `backend`. Env vars: MONGODB_URI, JWT_SECRET, JWT_EXPIRES_IN, OPENAI_API_KEY (optional), CLIENT_URL=<frontend URL>. `backend/vercel.json` routes everything to `api/index.js`. Check `<backend>/api/health`.
- **Frontend**: Root Directory `frontend`, framework Vite. Env var: VITE_API_BASE_URL. `frontend/vercel.json` handles page refreshes.
- Deploy the backend first, then set the frontend URL in the backend's `CLIENT_URL` and redeploy.

## 6. Running the integration tests (optional)
Set `TEST_MONGODB_URI` in your shell (not in .env) to a **throwaway** database, e.g. `.../bm_test`, then `npm test`. The test database is dropped when the tests finish.
