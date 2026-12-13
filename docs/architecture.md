# Architecture

## Overview

```
┌──────────────────────────┐
│  Browser: React app      │  apps/web
│  (public key only)       │
└───────┬──────────┬───────┘
        │          │
        │ (1)      │ (2)  HTTPS + user JWT
        │          ▼
        │   ┌──────────────────────────┐        ┌────────────────────────────┐
        │   │ Supabase Edge Functions  │ (3)    │ Scheduling engine (future) │
        │   │ TypeScript / Deno        │◄──────►│ Python + OR-Tools          │
        │   │ supabase/functions       │ HTTPS  │ services/scheduler-engine  │
        │   └───────────┬──────────────┘ +secret└────────────────────────────┘
        │               │
        ▼               ▼
┌─────────────────────────────────────────┐
│ Supabase: Auth + PostgreSQL + RLS       │
└─────────────────────────────────────────┘
```

1. **Browser → Supabase directly**: login/session (Supabase Auth), and simple
   reads/writes that RLS fully protects.
2. **Browser → Edge Functions**: anything that needs server logic, validation
   across many tables, secrets, or calls to other services (e.g. "generate a
   schedule", "export Excel").
3. **Edge Functions ↔ Python engine** (future): asynchronous job requests and
   result callbacks. See [scheduler-integration.md](scheduler-integration.md).

## Responsibilities

| Concern | Where it lives |
|---|---|
| Who is the user? (authentication) | Supabase Auth issues JWTs; `_shared/auth.ts` verifies them |
| Which data can they touch? (authorization) | **RLS policies in the database** (primary). Edge Functions add explicit membership checks when they use the admin client |
| Input correctness | Zod schemas in each function (`_shared/validation.ts`) plus database CHECK constraints |
| Business workflows | Edge Functions |
| Solving the timetable | Python engine (future) |

## Edge Function anatomy

Every function uses the shared wrapper:

```ts
import "@supabase/functions-js/edge-runtime.d.ts";
import { createHandler } from "../_shared/handler.ts";
import { parseJsonBody, z, zUuid } from "../_shared/validation.ts";
import { forbidden } from "../_shared/errors.ts";

const Body = z.object({ institutionId: zUuid, name: z.string().min(1).max(100) });

Deno.serve(createHandler({ methods: ["POST"] }, async ({ request, auth }) => {
  const body = await parseJsonBody(request, Body);
  const { data, error } = await auth.supabase          // user client: RLS applies
    .from("classes")
    .insert({ institution_id: body.institutionId, name: body.name })
    .select()
    .single();
  if (error) {
    console.error(error);                               // details stay in the server log
    throw forbidden("Could not create class");          // safe message for the client
  }
  return data;                                          // → { ok: true, data }
}));
```

| Shared module | Purpose |
|---|---|
| `cors.ts` | Allow-listed origins (`ALLOWED_ORIGINS`), preflight handling |
| `auth.ts` | `requireUser` / `getOptionalUser`: verify JWT, return user and user client |
| `supabase.ts` | `createUserClient` (RLS) and `createAdminClient` (bypasses RLS, server only) |
| `validation.ts` | `parseJsonBody`, `parseQuery`, `validate` with Zod |
| `response.ts` | `{ ok: true, data }` / `{ ok: false, error }` format |
| `errors.ts` | `AppError` + helpers (`notFound`, `forbidden`, ...); unknown errors become a safe 500 |
| `handler.ts` | `createHandler`: combines all of the above |

Library versions are pinned once, in `supabase/functions/deno.json`.

## Keys and secrets

| Key | Where | Visible to browser? |
|---|---|---|
| Supabase URL | frontend + functions | yes (harmless) |
| anon / publishable key | frontend + functions | yes (harmless: RLS protects data) |
| service_role / secret key | **Edge Functions only** (auto-injected) | **never** |
| `SCHEDULER_ENGINE_SECRET` (future) | Edge Functions + Python service | **never** |

## Multi-tenancy

Every business table carries `institution_id`. RLS policies allow access only
when the current user (`auth.uid()`) is a member of that institution
(`institution_members`). This is designed in roadmap phase 2 (Database).
