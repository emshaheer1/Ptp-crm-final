# Premium Tax Planning CRM

Full-stack CRM for Premium Tax Planning built with Next.js 15, PostgreSQL, Prisma, and Auth.js.

## Features

- **Role-based auth**: 1 Admin, 1 Manager, 6 Employees (seeded)
- **Dashboard** with task summary and tax deadline tracker
- **Clients** with modules: Records, Bookkeeping, Sales Tax, Payroll, Tax Returns
- **Task assignment** (Admin/Manager → Employees)
- **Notifications** for tasks and tax deadlines
- **Client search** in top bar
- **Login history** (Admin only)
- **User management** (Admin only)

## Setup

1. Install dependencies:

```bash
npm install
```

2. Start PostgreSQL (choose one):

**Option A — Docker Compose** (if Docker is installed):

```bash
docker compose up -d
```

**Option B — Local PostgreSQL** — create database `accounting_crm` and update `DATABASE_URL` in `.env`.

3. Copy environment file if needed:

```bash
copy .env.example .env
```

4. Run migrations and seed:

```bash
npx prisma migrate dev --name init
npm run db:seed
```

5. Start dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Demo Logins

All seeded users use password: `password123`

| Email | Role |
|-------|------|
| admin@pta.com | Admin |
| manager@pta.com | Manager |
| sarah@pta.com | Employee |
| john@pta.com | Employee |
| emily@pta.com | Employee |
| michael@pta.com | Employee |
| jessica@pta.com | Employee |
| david@pta.com | Employee |
