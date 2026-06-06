# The Block — a website for your neighborhood

An open, MIT-licensed template for a small, private block/neighborhood website.
Clone it, run `npm run setup`, and you get: sign in (Google **or** an emailed
magic link), gated by admin approval, with **event pages** (block parties &
organizing) and a **searchable archive** of your Google Group — both the
historical backlog and new posts going forward.

Built to be cheap and simple to run: it fits entirely within Cloudflare's free
tiers, so the only recurring cost is a domain (~$10/yr, needed for email ingest).

> **Using this for your own block?** Click **"Use this template"** on GitHub (or
> fork), then `npm install && npm run setup` to personalize the site name, Google
> Group address, domain, and sign-in email in one pass. Everything else is the
> one-time setup below.

![The dashboard: upcoming events and recent activity from the listserv](docs/screenshots/home.png)

## Stack

- **SvelteKit** on **Cloudflare Pages** (app + server)
- **Cloudflare D1** (SQLite) with **FTS5** full-text search
- **Auth.js** — Sign in with Google (OAuth) **or** an emailed magic link
- **Resend** — sends the magic-link emails (free tier; only used for sign-in)
- **Cloudflare Email Worker** — ingests new group posts into the archive
- A Node script imports the historical `.mbox` export

## How access works

Consumer Google Groups have **no membership API**, so "log in with the group"
means: prove you own an email address → you land in a **pending** state → an
**admin approves** you. The whole site is behind this gate; there are no public
pages except the login screen.

Two ways to prove email ownership, so non-Gmail neighbors aren't locked out:

- **Sign in with Google** (OAuth) — for anyone with a Google account.
- **Email magic link** — enter any email, get a one-time sign-in link. Works for
  Yahoo, iCloud, Comcast, work addresses, anything. Links are single-use, expire
  in 15 minutes, and only their hash is stored.

Both paths resolve to the **same member record** (keyed by email), so a neighbor
gets the same identity and approval regardless of how they sign in.

Roles (hierarchy: admin ⊇ host ⊇ user):

| Role  | Can…                                                                 |
|-------|----------------------------------------------------------------------|
| user  | view events, RSVP, search/read the archive                           |
| host  | + create/edit/cancel their own events                                |
| admin | + approve/suspend members, set roles, delete any event, redact archive messages, view audit log |

## Screenshots

|  |  |
| :--: | :--: |
| **Sign in** — Google or a one-time email link, no password | **Searchable archive** of the whole listserv, with highlights |
| ![Sign-in screen with Google and email magic-link options](docs/screenshots/login.png) | ![Full-text archive search with highlighted matches](docs/screenshots/archive.png) |
| **Event pages** with RSVPs and a live headcount | **Admin** — approvals, role management, audit log |
| ![Event page showing RSVP buttons and who's going](docs/screenshots/event-detail.png) | ![Admin panel listing members with role and suspend controls](docs/screenshots/admin.png) |

---

## One-time setup

### 0. Prerequisites
- A Cloudflare account, with your **domain added to Cloudflare** (needed for
  Email Routing). Buying through Cloudflare Registrar is cheapest.
- A Google account that is an **owner/manager** of the Google Group.
- `npm install`, then **`npm run setup`** — an interactive prompt that personalizes
  the site name, group address, origin, and `MAIL_FROM` (and optionally renames the
  Cloudflare resources) across the config files for you. You can also edit
  `src/lib/config.ts` and `wrangler.jsonc` by hand instead.

### 1. Create the database
```bash
npx wrangler d1 create block-site-db    # or your renamed DB, if you ran setup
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

### 3. Email magic link (Resend)
For neighbors without a Google account. Create a free [Resend](https://resend.com)
account, **verify your domain** (add the DKIM/SPF DNS records it gives you — same
domain you added to Cloudflare), and create an API key. Then set `MAIL_FROM` in
`wrangler.jsonc` → `vars` to a from-address on that domain, e.g.
`"The Block <login@your-domain>"`. The API key is set as a secret in the next step.

> Skipping this just disables the magic-link path; Google sign-in still works.
> In local dev with no key set, the sign-in link is printed to the dev-server
> console instead of emailed.

### 4. App secrets & vars
Set `ORIGIN` and `GROUP_ADDRESS` in `wrangler.jsonc` → `vars`. Then create the
Pages project (first deploy) and set secrets:

```bash
npm run deploy        # builds + creates/deploys the Pages project

# then set secrets (or use the Pages dashboard → Settings → Variables):
npx wrangler pages secret put AUTH_SECRET          # openssl rand -base64 33
npx wrangler pages secret put AUTH_GOOGLE_ID
npx wrangler pages secret put AUTH_GOOGLE_SECRET
npx wrangler pages secret put RESEND_API_KEY       # for magic-link emails
npx wrangler pages secret put BOOTSTRAP_ADMINS     # your email → instant admin
```
Redeploy if needed (`npm run deploy`). Sign in once with a `BOOTSTRAP_ADMINS`
email and you'll be an approved admin.

### 5. Import the listserv history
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

### 6. Live ingest of new posts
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
Optionally load the bundled sample archive (fake data, safe to commit/ship):
`node scripts/import-mbox.mjs fixtures/sample.mbox --seed-members --apply local`.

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
- **Magic-link sign-in** stores only a SHA-256 hash of each token (never the raw
  value), expires links in 15 minutes, and redeems them atomically (single-use).
  A confirm step blocks email scanners from silently consuming a link, and
  requests are rate-limited and enumeration-safe (same response for any address).
  Both sign-in methods mint the same JWT session and hit the same approval gate.
- **Archived email HTML is untrusted** → sanitized server-side with a strict
  allowlist (`shared/sanitize.js`); threads render plain text by default.
- **Email ingest** requires List-ID match + DKIM/SPF pass before storing anything.
- Admin actions are written to an **audit log** (`/admin/audit`).
- Privacy: the archive holds neighbors' personal info — admins can **redact**
  individual messages to honor removal requests.

## Project structure
```
migrations/           D1 schema
fixtures/sample.mbox  small synthetic archive for local dev (fake data)
shared/               framework-agnostic email parse/threading + HTML sanitize
  email.js            parseMessage(), insertMessage() — used by import + ingest
  sanitize.js         sanitizeHtml(), htmlToText()
scripts/
  import-mbox.mjs     Takeout .mbox → D1
  setup.mjs           interactive personalization (npm run setup)
workers/email-ingest/     standalone Email Worker (separate from the app)
src/
  hooks.server.ts     auth + approval gate on every request
  lib/config.ts       site name / emoji — the one place branding lives
  lib/server/         auth, db, events, mail, markdown helpers
  routes/             login, pending, events, archive, members, admin, profile
```

## License

MIT — see [LICENSE](LICENSE). Fork it, run it for your block, make it yours.
