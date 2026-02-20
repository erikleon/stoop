# The Block — neighborhood website

A small, private website for a residential block: sign in with Google, gated by
admin approval, with **event pages** (block parties & organizing) and a
**searchable archive** of the neighborhood Google Group — both the historical
backlog and new posts going forward.

Built to be cheap and simple to run: it fits entirely within Cloudflare's free
tiers, so the only recurring cost is a domain (~$10/yr, needed for email ingest).

## Stack

- **SvelteKit** on **Cloudflare Pages** (app + server)
- **Cloudflare D1** (SQLite) with **FTS5** full-text search
- **Auth.js** — Sign in with Google (OAuth)
- **Cloudflare Email Worker** — ingests new group posts into the archive
- A Node script imports the historical `.mbox` export

## How access works

Consumer Google Groups have **no membership API**, so "log in with the group"
means: sign in with Google → you land in a **pending** state → an **admin
approves** you. The whole site is behind this gate; there are no public pages
except the login screen.

Roles (hierarchy: admin ⊇ host ⊇ user):

| Role  | Can…                                                                 |
|-------|----------------------------------------------------------------------|
| user  | view events, RSVP, search/read the archive                           |
| host  | + create/edit/cancel their own events                                |
| admin | + approve/suspend members, set roles, delete any event, redact archive messages, view audit log |

---

## One-time setup

### 0. Prerequisites
- A Cloudflare account, with your **domain added to Cloudflare** (needed for
  Email Routing). Buying through Cloudflare Registrar is cheapest.
- A Google account that is an **owner/manager** of the Google Group.
- `npm install`

### 1. Create the database
```bash
npx wrangler d1 create block-site-db
```
Copy the printed `database_id` into **both**:
- `wrangler.jsonc` → `d1_databases[0].database_id`
- `workers/email-ingest/wrangler.jsonc` → `d1_databases[0].database_id`

Apply the schema to the live database:
```bash
npm run db:migrate:remote
```

### 2. Google OAuth client
In [Google Cloud Console](https://console.cloud.google.com/) → APIs & Services →
Credentials → **Create OAuth client ID** (type: *Web application*). Add
**Authorized redirect URIs**:
- `https://YOUR-DOMAIN/auth/callback/google`
- `http://localhost:5173/auth/callback/google` (for local dev)

Configure the OAuth consent screen (External, just needs name + your email).

### 3. App secrets & vars
Set `ORIGIN` and `GROUP_ADDRESS` in `wrangler.jsonc` → `vars`. Then create the
Pages project (first deploy) and set secrets:

```bash
npm run deploy        # builds + creates/deploys the Pages project

# then set secrets (or use the Pages dashboard → Settings → Variables):
npx wrangler pages secret put AUTH_SECRET          # openssl rand -base64 33
npx wrangler pages secret put AUTH_GOOGLE_ID
npx wrangler pages secret put AUTH_GOOGLE_SECRET
npx wrangler pages secret put BOOTSTRAP_ADMINS     # your email → instant admin
```
Redeploy if needed (`npm run deploy`). Sign in once with a `BOOTSTRAP_ADMINS`
email and you'll be an approved admin.

### 4. Import the listserv history
1. As a group manager, export via **Google Takeout** → *Groups* → download the
   `.mbox`. (For large/flaky exports, the
   [`google-group-crawler`](https://github.com/icy/google-group-crawler) is a
   fallback that produces the same format.)
2. Generate SQL and seed senders into the allowlist (as pending):
   ```bash
   node scripts/import-mbox.mjs path/to/Group.mbox --seed-members --out data/import.sql
   npx wrangler d1 execute block-site-db --remote --file=data/import.sql
   ```
   Re-running is safe — messages dedupe on Message-ID. Then approve neighbors in
   bulk from `/admin`.

### 5. Live ingest of new posts
1. In Cloudflare → your domain → **Email Routing**, enable it and create a custom
   address, e.g. `archive@your-domain`.
2. Deploy the ingest Worker:
   ```bash
   npm run deploy:ingest
   ```
3. Route the address to the Worker: Email Routing → Routes → `archive@your-domain`
   → *Send to a Worker* → `block-email-ingest`.
4. **Subscribe `archive@your-domain` to the Google Group** (receive every message,
   no digest). New posts now appear in the archive within seconds.

The Worker rejects anything that isn't an authenticated post from your group
(verified via List-ID + DKIM/SPF), so the ingest path can't be spoofed.

---

## Local development
```bash
cp .dev.vars.example .dev.vars     # fill in AUTH_* + BOOTSTRAP_ADMINS
npm run db:migrate:local           # set up the local SQLite
npm run dev                        # http://localhost:5173
```
Optionally load sample data: `node scripts/import-mbox.mjs data/sample.mbox --seed-members --apply local`.

## Useful commands
| Command | Does |
|---|---|
| `npm run dev` | Local dev server |
| `npm run check` | Type-check (svelte-check) |
| `npm run build` | Production build |
| `npm run deploy` | Build + deploy the app to Pages |
| `npm run deploy:ingest` | Deploy the email-ingest Worker |
| `npm run db:migrate:local` / `:remote` | Apply D1 migrations |

## Security notes
- Entire site is behind auth + approval; membership status is re-checked from the
  DB on every request, so approve/suspend takes effect immediately.
- **Archived email HTML is untrusted** → sanitized server-side with a strict
  allowlist (`shared/sanitize.js`); threads render plain text by default.
- **Email ingest** requires List-ID match + DKIM/SPF pass before storing anything.
- Admin actions are written to an **audit log** (`/admin/audit`).
- Privacy: the archive holds neighbors' personal info — admins can **redact**
  individual messages to honor removal requests.

## Project structure
```
migrations/           D1 schema
shared/               framework-agnostic email parse/threading + HTML sanitize
  email.js            parseMessage(), insertMessage() — used by import + ingest
  sanitize.js         sanitizeHtml(), htmlToText()
scripts/import-mbox.mjs   Takeout .mbox → D1
workers/email-ingest/     standalone Email Worker (separate from the app)
src/
  hooks.server.ts     auth + approval gate on every request
  lib/server/         auth, db, events, markdown helpers
  routes/             login, pending, events, archive, members, admin, profile
```
