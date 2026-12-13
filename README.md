# School Scheduler

Multi-tenant SaaS web application that automatically generates weekly timetables
for schools: classes, teachers, subjects, study hours and constraints in;
a valid, conflict-free schedule and Excel exports out.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, React Router (`apps/web`) |
| API / server logic | Supabase Edge Functions: TypeScript on the Deno runtime (`supabase/functions`) |
| Database | Supabase PostgreSQL, migrations in `supabase/migrations` |
| Auth | Supabase Auth |
| Authorization | PostgreSQL Row Level Security (RLS) |
| Scheduling engine (future) | Python + Google OR-Tools, an independent service (`services/scheduler-engine`) |

## Project structure

```
school-scheduler/
├── apps/web/                   React frontend
├── supabase/
│   ├── config.jsonc            local Supabase configuration
│   ├── migrations/             version-controlled SQL migrations
│   ├── seed.sql                local test data
│   └── functions/              Edge Functions (server-side API)
│       ├── deno.json           shared import map (library versions)
│       ├── _shared/            CORS, auth, validation, responses, errors, clients
│       └── health/             health-check endpoint
├── services/scheduler-engine/  future Python scheduling service (docs only for now)
└── docs/                       architecture, decisions, guides
```

## Quick start

Requirements: Node.js, Docker Desktop (running).

```bash
npm run setup          # install root + web dependencies
npm run db:start       # start local Supabase (first run downloads Docker images)
# copy apps/web/.env.example -> apps/web/.env.local and fill in the keys
npm run dev            # http://localhost:5173
```

Full guide: [docs/local-development.md](docs/local-development.md)

## Documentation

- [Architecture overview](docs/architecture.md)
- [ADR 0001: Supabase Edge Functions instead of Cloudflare Workers](docs/adr/0001-supabase-edge-functions.md)
- [Scheduler engine integration (future)](docs/scheduler-integration.md)
- [Local development](docs/local-development.md)
- [Deployment](docs/deployment.md)

## Security rules (non-negotiable)

1. The `service_role` / secret key exists only in Edge Functions, never in `apps/web`.
2. Every table holding institution data has RLS enabled.
3. `.env` files are never committed; only `.env.example` templates are.
