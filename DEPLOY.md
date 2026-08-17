# Deploying Mastery

This repo auto-deploys from GitHub. Every push to `main` triggers a new
Vercel deployment — there is no CLI step and nothing to run locally.

## Environment variables

Set these in vercel.com → your project → Settings → Environment Variables.

Required:
- `ANTHROPIC_API_KEY` — key from console.anthropic.com, used by `/api/mentor`.
- `SUPABASE_URL` — your Supabase project URL, used by `/api/sync` and `/api/feedback`.
- `SUPABASE_SECRET_KEY` — Supabase service-role (secret) key, used by `/api/sync` and `/api/feedback`.

Optional:
- `MENTOR_MODEL` — Anthropic model ID used by `/api/mentor`. Defaults to `claude-sonnet-5`.
- `MENTOR_MAX_TOKENS` — max response tokens for `/api/mentor`. Defaults to `1024`.

**Env var changes only take effect on the next deploy.** After adding or
changing a variable, trigger a redeploy (push a commit, or use "Redeploy"
in the Vercel dashboard) — the running deployment keeps the old values
until then.

## Supabase setup

Create the sync table that `/api/sync` reads and writes:

```sql
create table mastery_sync (
  id text primary key,
  updated_at bigint,
  data jsonb
);
```

The `feedback` table used by `/api/feedback` should already exist with
`id, created_at, type, message, status` columns.

## Troubleshooting

**`/api/mentor` returns 404.**
The handler must live at `api/mentor.js` — anything under `api/` is
auto-routed by Vercel to `/api/<name>`. If it's at the repo root, or if
`vercel.json` has a stale rewrite pointing at a destination that doesn't
exist, requests 404. Confirm the file is at `api/mentor.js` and that
`vercel.json` has no `/api/mentor` rewrite.

**PWA icons 404 / the app won't install / the service worker won't
activate.**
`manifest.json`, `index.html`, and `sw.js` all reference icons at
`/icons/icon-*.png`. If the PNG files aren't actually inside an `icons/`
directory, every reference 404s — and because `sw.js` calls
`cache.addAll([...])` during install with an icon in the list, a single
missing file fails the *entire* install atomically, so the service worker
never activates. Confirm all five icons (`icon-72.png`, `icon-96.png`,
`icon-128.png`, `icon-192.png`, `icon-512.png`) live under `icons/`.

**Sync (phone ↔ computer) shows stale data or never picks up new pushes.**
The service worker must never intercept `/api/*` requests — if it does,
`GET /api/sync` gets served from cache after the first call and Supabase
is never hit again. Check `sw.js`'s `fetch` handler returns early
(no `respondWith`) for any request whose pathname starts with `/api/`,
for non-GET requests, and for cross-origin requests. Also check the
browser console for `[sync]`-prefixed warnings — sync failures are logged
there and shown in the sync status line in Settings.

**Sync fails outright / "Server not configured".**
This almost always means `SUPABASE_URL` or `SUPABASE_SECRET_KEY` is
missing, or was just added and hasn't redeployed yet (see above). There
used to be a second, unused sync implementation at the repo root
(`sync.js`, built against Vercel KV/Upstash) which is why env var setup
was confusing — it has been removed. The only sync backend is
`api/sync.js`, backed by Supabase.
