# Deployment

Two separate parts are deployed:

| Part | Where | How |
|---|---|---|
| Database (migrations), Auth config, Edge Functions | Supabase (cloud project) | Supabase CLI |
| React frontend (static files) | Cloudflare Pages | Git integration |

The Python scheduling engine will get its own deployment guide when it is built.

## Part 1: Supabase

### One-time setup

1. Create a project at https://supabase.com/dashboard. Choose a region close to
   your users (e.g. Frankfurt, `eu-central-1`).
2. Log in and link the local repo to it:

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>   # the ref is in the project URL
```

3. In the dashboard, under **Authentication → URL Configuration**, set:
   - Site URL: your production frontend URL (e.g. `https://school-scheduler.pages.dev`)
   - Redirect URLs: the same URL (plus any custom domain)

### Every release

```bash
# 1. Apply new database migrations
npx supabase db push

# 2. Deploy all Edge Functions
npx supabase functions deploy

# 3. Set or update server secrets (only when they change)
npx supabase secrets set ALLOWED_ORIGINS=https://school-scheduler.pages.dev
# future:
# npx supabase secrets set SCHEDULER_ENGINE_URL=https://... SCHEDULER_ENGINE_SECRET=...
npx supabase secrets list
```

Notes:
- `db push` only runs migrations not yet applied in production. Always test
  them first locally with `npm run db:reset`.
- Never edit the production schema by hand in the dashboard. Write a migration.
- `SUPABASE_URL` and the Supabase keys are injected into functions
  automatically; do not set them as secrets.

## Part 2: Frontend on Cloudflare Pages

The frontend is plain static files (HTML/JS/CSS) after `vite build`. No
Cloudflare Workers are involved.

### One-time setup

1. Push the repo to GitHub.
2. In the Cloudflare dashboard: **Workers & Pages → Create → Pages → Connect to Git**.
3. Build settings:

| Setting | Value |
|---|---|
| Root directory | `apps/web` |
| Build command | `npm run build` |
| Build output directory | `dist` |

4. Environment variables (Production):

| Name | Value |
|---|---|
| `VITE_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | the project's publishable / anon key (Dashboard → Project Settings → API Keys) |

These are public values. **Never** add the service_role / secret key here.

5. After the first deploy, add the Pages URL to:
   - `ALLOWED_ORIGINS` (Supabase secret, see Part 1)
   - Supabase Auth Site URL / Redirect URLs

Every push to `main` then redeploys automatically; pull requests get preview URLs.

Client-side routes (React Router) work automatically: when a project has no
`404.html`, Cloudflare Pages serves `index.html` for unknown paths.

## Release checklist

- [ ] Migrations tested locally with `npm run db:reset`
- [ ] `npm run build` passes
- [ ] `npx supabase db push`
- [ ] `npx supabase functions deploy`
- [ ] Secrets up to date (`npx supabase secrets list`)
- [ ] Frontend deployed (push to `main`)
- [ ] Production `/functions/v1/health` returns `{ "ok": true, ... }`
