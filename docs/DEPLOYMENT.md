# LensOS Phase 2 — Setup & Production Deployment Guide

This guide covers PostgreSQL setup, Prisma migrations, seeding, authentication, domain verification, widget embedding, security notes, and backup/recovery.

---

## 1. Environment Variables

Copy `.env.example` to `.env.local`. The app and the database commands both read it:

```bash
cp .env.example .env.local
```

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | **Yes** | PostgreSQL connection string (`postgresql://USER:PASS@HOST:5432/DB?schema=public`). |
| `DATABASE_URL_UNPOOLED` | With a pooler | Direct connection used for migrations (on Neon: the host without `-pooler`). Defaults to `DATABASE_URL`. |
| `NEXT_PUBLIC_APP_URL` | **Yes (prod)** | Public origin of the LensOS dashboard (e.g., `https://app.lensos.io`). |
| `NEXT_PUBLIC_WIDGET_ORIGIN` | **Yes (prod)** | Public HTTPS origin serving `/widget.js` and `/embed`. Used in dashboard-generated installation snippets. |
| `ALLOW_DEMO_LOCALHOST_ORIGINS` | No | Set `"true"` **only** in local development so seeded demo tenants allow `localhost:3000` / `127.0.0.1:3000`. Always `"false"` in production. |
| `COOKIE_SECURE` | No | Auto-enabled when `NODE_ENV=production`. Set `"false"` only if testing production build over plain HTTP locally. |
| `SEED_DEMO_EMAIL` | No | Optional email for the seeded demo owner (defaults to `demo@lensos.local`). |
| `SEED_DEMO_PASSWORD` | No | Optional password for `prisma db seed`. If omitted, a random one-time password is generated and logged once. |

---

## 2. Local PostgreSQL Setup

### Option A: Docker Compose (recommended)

```bash
docker compose up -d postgres
```

Wait until healthy (`docker compose ps`), then run:

```bash
npm.cmd run db:generate
npx.cmd prisma migrate deploy
npm.cmd run db:seed
```

### Option B: Existing Local PostgreSQL

1. Create a database named `lensos` and user `lensos`.
2. Set `DATABASE_URL` in `.env.local`.
3. Run:

```bash
npm.cmd run db:generate
npx.cmd prisma migrate deploy
npm.cmd run db:seed
```

### Option C: Neon

1. Put the pooled URL in `DATABASE_URL` and the direct URL in `DATABASE_URL_UNPOOLED`, in `.env.local`.
2. Run `npm.cmd run db:setup` once. It creates the tables and the demo stores, and is safe to run again.

### Start the app

```bash
npm.cmd run dev
```

Visit:
- `http://localhost:3000` — Standalone calculator (original PKR lab rates)
- `http://localhost:3000/register` — Create a new optical store account
- `http://localhost:3000/login` — Sign in to the dashboard
- `http://localhost:3000/dashboard` — Multi-tenant store dashboard
- `http://localhost:3000/api/health` — Live database connectivity check

---

## 3. Production Deployment Checklist

1. **Managed PostgreSQL**: Provision PostgreSQL 15+ (e.g., RDS, Neon, Supabase, Railway) with SSL required (`?sslmode=require`) and automated daily backups + point-in-time recovery (PITR).
2. **Environment variables**: Set `DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_WIDGET_ORIGIN` (HTTPS only), and `ALLOW_DEMO_LOCALHOST_ORIGINS="false"`.
3. **Run migrations during release**:
   ```bash
   npx prisma migrate deploy
   ```
4. **Build & start**:
   ```bash
   npm run build
   npm run start
   ```
5. **Reverse proxy / HTTPS**: Ensure TLS terminates in front of Next.js and forwards `Host`, `X-Forwarded-Host`, and `X-Forwarded-For` cleanly (used by CSRF validation and rate limiting).
6. **Horizontal scaling**: Replace the in-memory fixed-window limiter in `src/lib/server/rate-limit.ts` with Redis (e.g., Upstash / ioredis) when running multiple Node.js instances.

---

## 4. Database Migrations & Backup / Recovery

- Initial migration: `prisma/migrations/20261219000000_init/migration.sql`
- Create future migrations in development: `npx prisma migrate dev --name <change>`
- Apply in production: `npx prisma migrate deploy`
- **Backup**: Schedule `pg_dump --format=custom --no-owner "$DATABASE_URL"` daily to encrypted object storage, in addition to provider PITR.
- **Recovery**: Restore into a clean DB with `pg_restore --clean --if-exists -d "$DATABASE_URL" backup.dump`, then run `npx prisma migrate status` and verify `/api/health`.
- **Rate sheet rollback**: Every edit or CSV import creates a new version row while archiving prior versions (`isActive = false`). Store owners can restore any prior version from **Dashboard → Pricing Management → Version History**.

---

## 5. Domain Verification & Framing Security

1. Store owners add their hostname in **Dashboard → Website Domains** (wildcards and bare non-local IPs are rejected).
2. LensOS generates a unique cryptographic token (`lensos-verify=<token>`).
3. Ownership is verified server-side via either:
   - **DNS TXT record** on `domain.com` or `_lensos-verify.domain.com`
   - **HTTP file** at `https://domain.com/.well-known/lensos-verification.txt`
4. `src/proxy.ts` dynamically sets `Content-Security-Policy: frame-ancestors 'self' <verified origins>;` on every `/embed` response. Unknown, malformed, or revoked keys fail closed to `frame-ancestors 'self';`.
5. `public/widget.js` validates `event.origin`, `event.source === iframe.contentWindow`, `instanceId`, and clamps iframe height to `180–8000` px.

---

## 6. Known Limitations (Phase 2)

- **No billing/subscriptions yet**: All tenant accounts are free during Phase 2.
- **Single-node rate limiter**: `src/lib/server/rate-limit.ts` uses an in-memory `Map`. Use Redis in multi-replica production deployments.
- **No email verification / password reset emails yet**: Email flows require an SMTP/transactional provider (e.g. Resend/Postmark) in a future phase.
- **No team invite UI yet**: The `TenantMembership` table supports `OWNER`, `ADMIN`, and `MEMBER` roles, while inviting additional members via email is planned.
- **Native cart sync not yet implemented**: WooCommerce and Shopify currently support standalone iframe calculator embeds only.
- **Live database checks**: `npm run test:db` runs against a running app and creates test accounts, so use a throwaway database.
