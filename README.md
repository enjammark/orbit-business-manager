# Orbit Business Manager

A full-stack team and project management application with Owner and Staff roles.

## Stack
- React + TypeScript + Vite
- Node.js + Express
- PostgreSQL
- JWT authentication + bcrypt password hashing
- Recharts for reporting

## Development
1. Copy `apps/api/.env.example` to `apps/api/.env` and configure PostgreSQL and JWT settings.
2. Install dependencies: `npm install`
3. Start both applications: `npm run dev`

API: http://localhost:4000  
Web: http://localhost:5173

## Roles
- Owner: manage projects, team members, tasks and reports.
- Staff: view assigned work and update task status.

Never commit real credentials or `.env` files.
