# Schoolsverse Deployment Guide

## Table of Contents

1. [Local Development](#local-development)
2. [Production Deployment](#production-deployment)
3. [Environment Variables](#environment-variables)
4. [Cron Jobs](#cron-jobs)
5. [Binding Configuration](#binding-configuration)
6. [Troubleshooting](#troubleshooting)

---

## 1. Local Development

### Start the development server

```bash
pnpm dev
```

This runs the Next.js app locally using simulated bindings:
- D1 SQLite database at `./data/schoolsverse.sqlite`
- In-memory KV, R2, and Queue
- Mock email/SMS drivers

### Run development with Wrangler

```bash
pnpm exec wrangler dev
```

This starts the app with Cloudflare Workers simulator, using the bindings defined in `wrangler.jsonc`.

### Database Migrations (local)

```bash
pnpm db:generate    # Generate migration files
pnpm db:migrate:local  # Apply migrations to local SQLite
```

### Seed the database

```bash
pnpm db:seed
```

This seeds the demo school "Sunrise Academy" with slug `demo` and primary color `#0f766e`.

---

## 2. Production Deployment

### Deploy to Cloudflare Workers

```bash
pnpm exec wrangler deploy
```

This deploys the app to Cloudflare's production network. Requires:
- Online bandwidth (API calls to Cloudflare)
- All environment variables set via `wrangler secret put`
- `CRON_SECRET` set for cron job authentication

### Deployment Workflow

1. **Typecheck**: `pnpm exec tsc --noEmit` — must pass cleanly
2. **Build**: `opennextjs-cloudflare build` — produces standalone output
3. **Deploy**: `wrangler deploy` — publishes to production

### Post-Deployment Checklist

- [ ] Verify all routes work at the custom domain
- [ ] Test auth flows with demo accounts
- [ ] Test cron jobs with `CRON_SECRET`
- [ ] Verify R2 signed URLs work
- [ ] Test Turnstile verification
- [ ] Verify CSV exports
- [ ] Test PDF generation (report cards, receipts, ID cards)

---

## 3. Environment Variables

### Required Environment Variables

Copy `.env.example` to `.env.local` or set via `wrangler secret put`:

```bash
# Generate secure secrets
openssl rand -hex 32
```

| Variable | Description | Source |
|---|---|---|
| `AUTH_SECRET` | Session signing secret | `.env.example` / `wrangler secret put AUTH_SECRET` |
| `CRON_SECRET` | Cron job auth token | `.env.example` / `wrangler secret put CRON_SECRET` |
| `NEXT_PUBLIC_ROOT_DOMAIN` | Root domain for subdomain resolution | `.env.example` |
| `NEXT_PUBLIC_APP_URL` | App URL for absolute links | `.env.example` |
| `RESEND_API_KEY` | Resend email service key | `.env.example` (leave empty for mock) |
| `TERMII_API_KEY` | Termii SMS service key | `.env.example` (leave empty for mock) |
| `AFRICASTALKING_USERNAME` | Africastalking SMS username | `.env.example` (leave empty for mock) |
| `AFRICASTALKING_API_KEY` | Africastalking SMS key | `.env.example` (leave empty for mock) |
| `PAYSTACK_SECRET_KEY` | Paystack payment key | `.env.example` (leave empty for mock) |
| `FLUTTERWAVE_SECRET_KEY` | Flutterwave payment key | `.env.example` (leave empty for mock) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key | `.env.example` (empty = mock mode) |
| `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile secret key | `.env.example` (empty = mock mode) |

### Set Secrets via Wrangler

```bash
wrangler secret put AUTH_SECRET
wrangler secret put CRON_SECRET
wrangler secret put RESEND_API_KEY
# ... etc
```

---

## 4. Cron Jobs

### Cron Job Routes

Cron jobs are triggered via these routes:

| Job | Route | Description |
|---|---|---|
| Daily reminders | `GET /api/cron/daily` | Fee reminders, library overdue notices |
| Library overdue | `GET /api/cron/library-overdue` | Notify about overdue books |
| Cleanup | `GET /api/cron/cleanup` | Cleanup temporary data |

### Authentication

Cron jobs require authentication via one of these headers:

```bash
# Bearer token
Authorization: Bearer <CRON_SECRET>

# Custom header
x-cron-secret: <CRON_SECRET>
```

### Set CRON_SECRET

```bash
wrangler secret put CRON_SECRET
```

### Manual Trigger

```bash
curl -H "Authorization: Bearer <CRON_SECRET>" http://your-domain.com/api/cron/daily
```

---

## 5. Binding Configuration

### wrangler.jsonc Bindings

The `wrangler.jsonc` file defines all Cloudflare bindings:

```ini
[env.dev]
DB = "./data/schoolsverse.sqlite"     # D1 local fallback
KV = {}                               # In-memory KV
R2 = {}                               # In-memory R2
QUEUE = {}                            # In-memory Queue
AI = {}                               # AI binding (optional)
DO = ""                               # Durable Object class name

[env.staging]
DB = ""                               # Set via CI
KV = ""                               # Set via CI
R2 = ""                               # Set via CI
QUEUE = ""                            # Set via CI
AI = ""                               # Set via CI
DO = ""                               # Set via CI

[env.production]
DB = ""       # D1 binding: schoolsverse-db (via CI secrets)
KV = ""       # KV binding: schoolsverse-kv (via CI secrets)
R2 = ""       # R2 binding: schoolsverse-r2 (via CI secrets)
QUEUE = ""    # Queue binding: schoolsverse-queue (via CI secrets)
AI = ""       # AI binding (optional, via CI secrets)
DO = ""       # Durable Object class name (via CI secrets)
```

### Required CI Secrets

Set these in your Cloudflare CI/CD pipeline:

- `DB` — D1 database ID
- `KV` — KV namespace ID
- `R2` — R2 bucket name
- `QUEUE` — Queue name
- `AUTH_SECRET` — Session signing secret
- `CRON_SECRET` — Cron job authentication
- `RESEND_API_KEY` — Resend email service
- `TERMII_API_KEY` — Termii SMS service
- `AFRICASTALKING_USERNAME` — Africastalking SMS
- `AFRICASTALKING_API_KEY` — Africastalking key
- `PAYSTACK_SECRET_KEY` — Paystack payment
- `FLUTTERWAVE_SECRET_KEY` — Flutterwave payment
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` — Turnstile site key
- `TURNSTILE_SECRET_KEY` — Turnstile secret key

---

## 6. Troubleshooting

### Common Issues

| Issue | Cause | Fix |
|---|---|---|
| `wrangler dev` won't start | Missing or invalid bindings | Check `wrangler.jsonc` env section |
| TypeScript errors | Out-of-date dependencies | `pnpm install` then `pnpm exec tsc --noEmit` |
| Cron jobs fail auth | Missing `CRON_SECRET` | `wrangler secret put CRON_SECRET` |
| PDF generation fails | Missing pdf-lib dependencies | `pnpm add pdf-lib` |
| Turnstile always fails | Empty sitekey/secret | Set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` |
| Mojibake in CSV | UTF-8 encoding issues | Ensure BOM is preserved (`\uFEFF`) |
| Demo school not found | Seed not run | `pnpm db:seed` |

### Logs and Debugging

- Check Cloudflare Workers dashboard for runtime errors
- Use `wrangler tail` to view live logs
- Use `wrangler secret list` to verify all secrets are set
- Check `docs/QA_STATUS.md` for known issues

---

## 7. Release Checklist

### Before Deploy

- [ ] `pnpm exec tsc --noEmit` passes clean
- [ ] `pnpm exec vitest run` passes
- [ ] `pnpm db:seed` seeds demo school successfully
- [ ] All 10 demo accounts can log in
- [ ] Cron jobs authenticated with `CRON_SECRET`
- [ ] Turnstile sitekey/secret configured (or empty for mock mode)
- [ ] R2 bucket accessible with correct permissions
- [ ] D1 database migrated to latest version

### After Deploy

- [ ] Verify all portal routes work (`/s/demo/admin`, `/s/demo/teacher`, etc.)
- [ ] Test PDF generation (report card, receipt, ID card)
- [ ] Test CSV export functionality
- [ ] Test payment flow (mock mode)
- [ ] Verify signed URL functionality
- [ ] Test accessibility (focus-visible, skip links, aria labels)
- [ ] Check WebVitals (LCP, FID, CLS)
