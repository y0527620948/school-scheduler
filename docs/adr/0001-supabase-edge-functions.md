# ADR 0001: Supabase Edge Functions as the server-side API layer

- **Status:** Accepted
- **Date:** 2026-12-13
- **Replaces:** PRD v1.0, section 2 ("Backend / API: Cloudflare Workers") and the
  Cloudflare part of roadmap step 1.

## Context

The PRD originally planned Cloudflare Workers as the API layer, with Supabase
providing the database, Auth and RLS. That means two backend platforms, two
sets of credentials, two CLIs and two deployment pipelines for a small team.

## Decision

Use **Supabase** as the primary backend platform:

- **Supabase Edge Functions** (TypeScript, Deno runtime) are the server-side API.
- **Supabase Auth** handles sign-up, login and JWTs.
- **Supabase PostgreSQL** stores all data, with version-controlled migrations.
- **RLS** remains the primary authorization mechanism.
- No Cloudflare Workers application and no `apps/api` are created.
- The future **Python + OR-Tools** scheduling engine is a separate service
  that talks to Edge Functions over HTTPS (see `docs/scheduler-integration.md`).

## Consequences

**Positive**
- One platform, one CLI (`supabase`) for database, auth, API and secrets.
- Edge Functions receive the Supabase URL and keys automatically.
- User JWTs are verified with the same Auth service that issued them.
- The whole backend can run locally with `supabase start`.

**Trade-offs**
- Edge Functions have execution-time limits. Long scheduling jobs must run
  asynchronously in the Python service, not inside a function. This was
  already planned in the PRD (section 9).
- Deno instead of Node.js: npm packages are imported through `deno.json`.
  Most work unchanged.

**Unchanged**
- The frontend is still a static React app. It can still be hosted on Cloudflare
  Pages (static hosting only, no Workers); see `docs/deployment.md`.
