# DevFlow

DevFlow is a developer workflow workspace built with Next.js, TypeScript, Tailwind CSS, and PostgreSQL via Prisma.

## Local development

Requirements: Node.js 20.9+ and npm. The dashboard shell runs without external credentials. PostgreSQL is required to apply the Prisma schema or use database-backed features in later phases.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To prepare the local PostgreSQL database, set `DATABASE_URL` in `.env.local`, then run:

```bash
npm run db:generate
npm run db:push
```

`db:push` synchronizes the Prisma schema with the configured database. For shared or production databases, use `npm run db:migrate` to create and apply migrations instead.

## Phase 1 environment

Only `DATABASE_URL` is defined at this stage. Copy `.env.example` and replace its placeholders with your PostgreSQL connection details. GitHub OAuth and AI provider credentials will be introduced in later phases and are not needed to run this dashboard.

## Current scope

Phase 1 provides the dark dashboard shell, feature navigation, setup and empty states, a PostgreSQL Prisma schema, and a reusable server-side Prisma client. Repository browsing is planned for Phase 2 and will start with public repositories. Authentication and AI features are not implemented yet.
