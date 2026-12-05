# Orbit Business Manager

A responsive project and team management application with Owner and Staff roles.

## Stack
React, TypeScript, Vite, Recharts, Node.js, Express, PostgreSQL, JWT and bcrypt. Optional notifications use EmailJS.

## Features
- Login and registration with hashed passwords and server-side role enforcement.
- Owner creates projects; project owner is automatically added as a member.
- Add a registered staff account to a project by email.
- Create, assign, prioritize and track tasks with due dates.
- Staff can update the status only of tasks assigned to them.
- Project progress and reports calculated from task records.
- Completion history based on when a task enters the Done state.
- Recent activity timeline for project, task and team changes.
- Search, task status filtering, weekly delivery chart and CSV export.
- Responsive desktop and mobile interface.
- Optional EmailJS notification when a new task is assigned.

## Local setup
Requirements: Node.js 20+ and PostgreSQL 14+.

1. Create a PostgreSQL database named orbit_business.
2. Apply both migrations from the repository root: `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/sql/001_initial_schema.sql` then `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/api/sql/002_completion_activity.sql`.
3. Copy apps/api/.env.example to apps/api/.env.
4. Configure DATABASE_URL, JWT_SECRET and BOOTSTRAP_OWNER_EMAIL and BOOTSTRAP_OWNER_KEY before registering the first account. The matching owner email must also submit the private owner setup key in the registration form; other registrations become Staff.
5. Run npm install and npm run dev from the repository root.
6. Open http://localhost:5173. API listens on port 4000.

The exact email in BOOTSTRAP_OWNER_EMAIL receives the Owner role on registration. Other registrations receive Staff. Do not commit .env files or secrets.

## Environment variables
API: NODE_ENV, PORT, DATABASE_URL, DATABASE_SSL, TRUST_PROXY (set true only behind one trusted reverse proxy), JWT_SECRET (32+ characters in production), JWT_EXPIRES_IN, CORS_ORIGIN (comma-separated origins), BOOTSTRAP_OWNER_EMAIL, BOOTSTRAP_OWNER_KEY (private Owner registration key).

Web: VITE_API_URL, VITE_EMAILJS_SERVICE_ID, VITE_EMAILJS_TEMPLATE_ID, VITE_EMAILJS_PUBLIC_KEY. Copy apps/web/.env.example to apps/web/.env. EmailJS template variables: to_email, to_name, task_title, project_name, due_date. Configure EmailJS origin restrictions. VITE variables are public browser configuration and must not contain server secrets.

## Deployment
Create managed PostgreSQL and apply `apps/api/sql/001_initial_schema.sql` followed by `apps/api/sql/002_completion_activity.sql`. Set `TRUST_PROXY=true` only when the hosting platform places exactly one trusted reverse proxy in front of the API.

Render API: repository root, build command npm install, start command npm run start -w @orbit/api. Set NODE_ENV=production, DATABASE_URL, JWT_SECRET, BOOTSTRAP_OWNER_EMAIL and CORS_ORIGIN to the deployed web origin. Set DATABASE_SSL=true if required by your database provider.

Vercel web: import the repository, framework Vite, build command npm run build -w @orbit/web, output directory apps/web/dist. Set VITE_API_URL to the deployed API origin and optional EmailJS variables.

## Verification
Run `npm audit --audit-level=high`, `npm test` and `npm run build` from the root. The CI workflow runs these checks on pull requests and pushes. After database configuration, GET /api/health should return database connected. Test owner and staff in separate accounts.

## API
POST /api/auth/register, POST /api/auth/login, GET /api/auth/me.
GET/POST /api/projects, PATCH/DELETE /api/projects/:id.
GET/POST /api/tasks, PATCH/DELETE /api/tasks/:id.
GET /api/team, POST /api/team/projects/:projectId/members.
GET /api/reports/overview, GET /api/activity?limit=20.
Authenticated routes use Bearer JWT. Owner-only operations are enforced by middleware.
