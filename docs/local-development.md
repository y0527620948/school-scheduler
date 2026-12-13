# Local development

Everything (database, Auth, Edge Functions, the Studio admin UI) runs on your
computer using the Supabase CLI and Docker. No cloud account is needed for
day-to-day development.

## 1. Requirements

| Tool | Why | Check |
|---|---|---|
| Node.js | frontend + runs the Supabase CLI | `node --version` |
| Docker Desktop | the Supabase CLI runs Postgres, Auth and Edge Functions in containers | Docker Desktop must be **running** |
| VS Code "Deno" extension (recommended) | autocomplete in `supabase/functions` | prompted automatically (`.vscode/extensions.json`) |

You do **not** need to install Deno or the Supabase CLI globally. The CLI is a
project dev-dependency (run it with `npx supabase ...` or the npm scripts
below), and Deno runs inside Docker.

## 2. First-time setup

```bash
cd E:\vibe_coding\school-scheduler
npm run setup                 # installs root + apps/web dependencies
npm run db:start              # first run downloads Docker images (several minutes)
```

`db:start` prints the local URLs and keys. You can see them again any time with:

```bash
npm run db:status
```

Create the environment files from the templates:

| Template | Copy to | Fill in |
|---|---|---|
| `apps/web/.env.example` | `apps/web/.env.local` | `VITE_SUPABASE_URL` = "API URL", `VITE_SUPABASE_PUBLISHABLE_KEY` = "Publishable key" (or "anon key") |
| `supabase/functions/.env.example` | `supabase/functions/.env` | nothing required yet |

Both copies are git-ignored. **Never** put the service_role / secret key in
`apps/web/.env.local`.

## 3. Daily workflow

Use two terminals:

```bash
# Terminal 1: Edge Functions with live reload + logs
npm run functions:serve

# Terminal 2: React app
npm run dev                   # http://localhost:5173
```

The home page calls the `health` function and shows "השרת פעיל ✓" when everything is connected.

| URL | What |
|---|---|
| http://localhost:5173 | React app |
| http://127.0.0.1:54321 | Supabase API (REST, Auth, Functions) |
| http://127.0.0.1:54321/functions/v1/health | health function |
| http://127.0.0.1:54323 | Supabase Studio (database admin UI) |
| http://127.0.0.1:54324 | Mailpit: emails "sent" locally (sign-up confirmations etc.) |

Test the function from a terminal:

```bash
curl http://127.0.0.1:54321/functions/v1/health
```

Stop everything when done: `npm run db:stop` (your data is kept).

## 4. Database migrations

Every change to the database structure is a SQL file in `supabase/migrations/`,
committed to git. Never change the schema by clicking in Studio only. Those
changes would not be recorded and would not reach production.

```bash
npm run db:new-migration -- create_institutions   # creates supabase/migrations/<timestamp>_create_institutions.sql
# write the SQL (tables, RLS policies, indexes) in that file
npm run db:reset                                  # rebuild local DB: all migrations + seed.sql
npm run db:types                                  # regenerate TypeScript types for the frontend
```

`db:reset` erases local data. That's intended: it proves the migrations alone
can rebuild the database from scratch.

## 5. Creating a new Edge Function

```bash
npm run functions:new -- my-function
```

Then:
1. Replace the generated `index.ts` with the `createHandler` pattern (see
   `supabase/functions/health/index.ts` and `docs/architecture.md`).
2. Delete the generated `supabase/functions/my-function/deno.json` and, in
   `supabase/config.jsonc` under `"functions" → "my-function"`, set
   `"import_map": "./functions/deno.json"` so all functions share one set of
   library versions.
3. Decide `verify_jwt` (in the same config entry): we keep it `false` and verify
   the user inside the function with `requireUser` (the `createHandler`
   default). This works with Supabase's newer signing keys.

Checking functions without Docker (optional):

```bash
cd supabase/functions
npx deno@2 check health/index.ts _shared/*.ts
npx deno@2 lint
npx deno@2 fmt
```

## 6. Notes for this machine (drive E: is FAT32)

The project lives on `E:`, a removable FAT32 drive. FAT32 does not support
symbolic links, so:
- npm **workspaces are not used**: `apps/web` has its own `node_modules`, and
  the root scripts call it with `--prefix`. Always run `npm run setup` after
  cloning.
- If function **live reload** does not pick up file changes, set
  `"policy": "oneshot"` under `"edge_runtime"` in `supabase/config.jsonc`.
- If Docker Desktop cannot access drive `E:`, enable it under
  *Docker Desktop → Settings → Resources → File sharing*.

## 7. Troubleshooting

| Problem | Fix |
|---|---|
| `failed to connect to the docker API` | Start Docker Desktop and wait until it says "running" |
| Browser shows CORS error | App must run on port 5173, or add your origin to `ALLOWED_ORIGINS` in `supabase/functions/.env` |
| "Missing environment variable VITE_..." | Create `apps/web/.env.local` (step 2) and restart `npm run dev` |
| Port already in use | `npm run db:stop`, or change ports in `supabase/config.jsonc` |
