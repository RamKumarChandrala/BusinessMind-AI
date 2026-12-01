# Project status (honest report)

## Implemented
- **Auth & tenancy:** organization registration, login, JWT, role guards (admin/manager/employee), link-based invitations, admin-issued password-reset links, account settings, deactivation, rate limiting on credential endpoints, security headers (helmet). Every organization-owned record carries `organizationId` and every query filters by it.
- **Projects:** Draft → Available → In Progress / On Hold / Completed, Archived; atomic manager claim; milestones; project report (computed from real tasks) with optional AI narrative.
- **Tasks:** all required fields, permission-scoped updates (employees edit only status/completion/notes/blockers on their own tasks), consistent status/completion/completedAt, date validation.
- **Employee workspace:** goals with skills, work portfolio, shared feedback. Managers see an employee's records only if the employee has a task in one of their projects.
- **Feedback & reviews:** private drafts, approve-before-share; AI review drafts are drafts only.
- **Analytics:** role-scoped dashboards from real data (counts, project completion, overdue, manager workload, weekly completion trend, development overview, activity log).
- **AI:** backend-only OpenAI integration, role-scoped context rebuilt server-side on every request, per-user history, clear "unavailable" state without a key, optional `OPENAI_BASE_URL`.
- **Departments:** managed list used by projects and invitations.
- No demo data, no seed script, no preconfigured accounts.

## Checks actually performed
- `npm test` in backend: **16/16 pass** (6 unit + 10 API integration tests).
- The integration tests ran against **FerretDB 1.24 (a MongoDB-compatible server) on localhost, NOT against MongoDB Atlas**. The AI tests used a local stub server standing in for OpenAI.
- Frontend `vite build` succeeds.
- Without `TEST_MONGODB_URI` only the 6 unit tests run; the other 10 are skipped.

## NOT verified
MongoDB Atlas itself, real OpenAI responses, Vercel deployment, and the UI in a browser (no browser testing was done; the frontend is only build-checked, so layout and click-through bugs are possible). Follow TESTING_GUIDE.md for manual checks.

## Bugs fixed in this update
- Portfolio entries could link to a project ID from any organization; now only projects the employee has tasks in.
- A manager owning active projects could be demoted/deactivated, stranding the project; now blocked.
- Task due date could precede start date; now rejected.
- Expired/invalid sessions left the UI stuck; now returns to sign-in.
- Project completion used a MongoDB `$avg` aggregation that fails on some compatible servers; replaced with plain code.

## Known limitations
- Performance reviews are free-text feedback (no rating forms, no structured review history).
- Manager "team intelligence" = dashboard table, weekly trend, per-employee summary, project reports, and AI chat; no forecasting.
- Invitations and reset links are copied by the admin; no email sending.
- Rate limiting is in-memory per server instance (best effort on Vercel). JWT is kept in localStorage.
- Route files contain their controller logic (no separate controllers/validators folders); validation is manual and lightweight.
- Uses `bcryptjs` (pure JavaScript) instead of native `bcrypt` to avoid Windows build problems.
- The employee list shown to managers for task assignment includes all active employees' names in the organization (names/department only).
- Frontend ships as one ~600 kB JS chunk.
