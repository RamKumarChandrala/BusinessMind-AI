# BusinessMind AI
*Empowering Teams. Transforming Business Progress.*

Multi-organization project management and employee development platform with three roles (Administrator/CEO, Manager, Employee) and an AI assistant. **The database starts empty: there is no demo data, no seed script, and no preconfigured accounts.**

## Stack
React + Vite + Tailwind + Lucide + Recharts (frontend) · Node + Express + Mongoose + MongoDB Atlas (backend) · JWT + bcryptjs · OpenAI (backend only, optional).

## Structure
```
backend/src/config      index.js (general + validation), database.js, auth.config.js, ai.config.js
backend/src/models      Mongoose models (all org-owned records carry organizationId)
backend/src/routes      auth, users, departments, projects, milestones, tasks, workspace (portfolio, goals, feedback), analytics, ai
backend/src/services    analytics (role-scoped context), ai (OpenAI), scope (access checks), activity log
backend/src/middleware  auth/role checks, error handler
backend/api/index.js    Vercel entry point
frontend/src/config     app.config.js (name + API URL)
frontend/src/services   api.js (the only place that calls the backend)
frontend/src/pages      Auth, Dashboard, Projects, Tasks, Team (People), Workspace, Assistant, Account
```

## Run locally (Windows 11, PowerShell, Node 18+)
```powershell
npm run setup                       # installs backend + frontend
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
# fill in backend\.env  (see CONNECT_YOUR_SERVICES.md)
npm run dev:backend                 # terminal 1 -> http://localhost:5000/api/health
npm run dev:frontend                # terminal 2 -> http://localhost:5173
```
Open http://localhost:5173, choose **Create your workspace**. The first account becomes the Administrator. Invite managers/employees from **People**.

## Workflow
Admin defines departments, creates a project (Draft) → Publish → Manager takes it (atomic, first manager wins) → Manager adds milestones and assigns tasks to employees → Employees update progress, goals, portfolio → Manager gives feedback (AI drafts must be edited and approved before an employee sees them) → Admin/Manager open project reports (with optional AI summary) → Admin monitors the company dashboard. Forgotten passwords: Admin → People → *Reset link*.

## Tests
```powershell
npm test                                   # 6 unit tests, no database needed (API tests are skipped)
$env:TEST_MONGODB_URI="mongodb+srv://.../bm_test"; npm test   # + 10 API integration tests
```
Use a throwaway database name for `TEST_MONGODB_URI`: the integration tests create their own users/projects through the API and **drop the whole database at the end**. Never point it at your real data.

## Troubleshooting
- *Missing required environment variables*: backend\.env is missing or blank.
- *Could not connect to MongoDB Atlas*: wrong password in URI, or your IP is not in Atlas Network Access.
- *Cannot reach the server*: backend not running, or `VITE_API_BASE_URL` wrong (must end in `/api`). Restart Vite after editing .env.
- *CORS error*: `CLIENT_URL` in backend\.env must exactly match the frontend origin.
- *AI unavailable*: `OPENAI_API_KEY` blank (expected; the rest of the app works).
