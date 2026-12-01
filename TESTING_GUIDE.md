# Testing guide
Automated: `npm test` runs 6 unit tests (hashing, JWT, role guard, config validation, AI-unavailable behavior, error format). With `TEST_MONGODB_URI` set to a throwaway database it also runs 10 API integration tests covering registration, invitations, project ownership race, task permissions, milestones/reports, portfolio privacy, feedback sharing, dashboards, tenant isolation, departments, password reset and AI scoping (with a stub OpenAI server). Build: `npm run build`.
Manual: use 3 browser profiles (or private windows) for Admin, Manager, Employee. Start with an empty database.

1. **Health** – open `/api/health`: `database: connected`.
2. **Registration/login** – create an org; wrong password is rejected; short password is rejected; duplicate email rejected.
3. **Invitations** – People → invite a manager and an employee; open each link in another window; reuse of an accepted link fails; a revoked link fails.
4. **Projects** – Admin creates a Draft; managers can't see it until Publish; two managers click *Take project*: exactly one succeeds; the other gets "no longer available"; employees don't see it.
5. **Tasks** – Manager creates tasks for the employee; a different manager cannot see or edit them; employee sets Blocked/50%/Completed; Completed forces 100%; project % on Projects/Dashboard follows.
6. **Portfolio & goals** – Employee adds entries/goals; manager sees them only after the employee has a task in the manager's project; employee B cannot see employee A's (API returns 403).
7. **Feedback** – Manager writes feedback: employee sees nothing until *Approve and share*.
8. **Dashboards** – empty org shows empty states; numbers change as data is created.
9. **Tenant isolation** – register a second organization; confirm it sees none of the first org's data.
10. **AI** – without a key: "Connect the AI service…" and 503 on `/api/ai/chat`. With a key: ask the suggested prompts; an AI review draft appears as a Draft only.
11. **Direct API checks** – call endpoints without a token (401) or with the wrong role (403).
12. **Milestones & reports** – Manager adds/ticks milestones on their project (others can only view); *Report* shows status counts, overdue/blocked lists, per-person table; *AI summary* needs an OpenAI key.
13. **Departments** – Admin adds departments in People; they appear as dropdowns on projects and invitations.
14. **Password reset** – Admin → People → *Reset link*; open it in a private window, set a new password, sign in; the link cannot be reused.
15. **Role safety** – Admin cannot demote/deactivate a manager who owns an active project (error shown); a deactivated user is signed out on their next request.
16. **Session expiry** – delete or alter the token in browser storage (`bm_token`) and click anything: you are sent to the sign-in page.
17. **Trend chart** – complete a task and check *Tasks completed per week* on the Manager/Admin dashboard.
