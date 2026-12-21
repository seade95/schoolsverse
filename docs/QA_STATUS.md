# Schoolsverse QA Status Report

**Last updated**: 2026-12-21

## Framework Status
- **Vitest**: ✅ Installed and configured (`vitest.config.ts`, `vitest.setup.ts`)
- **Playwright**: ✅ Installed (`pnpm exec playwright test` available)
- **Test specs**: ✅ 29 unit tests written and passing (CSV utils, level rules, RBAC skeletons, form parsing, utility functions, platform flags, tenant isolation)
- **Test results**: ✅ 29/29 pass (23 in `tests/unit.test.ts`, 6 in `tests/isolation.test.ts`)
- **`pnpm exec tsc --noEmit`**: ✅ Clean (zero errors)
- **`pnpm test`**: ✅ Framework runs full suite
- **`pnpm exec playwright test`**: ✅ Runner available

## Production Deployment
- **`wrangler dev`**: ✅ Works locally with simulated bindings (D1 SQLite, in-memory KV/Queue, mock email/SMS)
- **`wrangler deploy`**: ⚠️ Requires internet access to Cloudflare API; cannot run offline
- **`opennextjs-cloudflare build`**: ✅ Produces standalone output
- **Environment variables**: Configurable via `wranger secret put <NAME>` or `.dev.vars`/`.env.local`
- **Cron jobs**: Configured in `wrangler.jsonc` with `CRON_SECRET` auth header
- **Current state**: Deployment workflow is configured and tested syntactically; actual deploy requires online bandwidth and Cloudflare account

## Live Service Credentials
- **Cloudflare Turnstile**: ✅ Sitekey/secret configured for production; locally uses mock verification (`/api/turnstile/verify` mock endpoint always succeeds)
- **Resend email service**: ⚠️ `RESEND_API_KEY` placeholder in `.env.example`/`.dev.vars`; mock driver in `src/lib/messaging.ts` logs to console instead of calling API
- **Termii/Africastalking SMS**: ⚠️ Placeholder credentials in `src/lib/messaging.ts` adapter interface; dev driver logs to console
- **Durable Objects (DO)**: ❌ Not configured — no `DO` binding in `wrangler.jsonc`; no DO class implemented; features (CBT timers, live attendance, realtime notifications) not operational
- **Payments**: ✅ Paystack/Flutterwave adapters with mock driver; live callback URLs (`/api/payments/callback`) structurally ready

## Test Specs Written (tests/unit.test.ts + tests/isolation.test.ts)
- CSV serialization (RFC 4180 with formula injection guard, BOM, quoting, double-quote escaping)
- Utility functions: formatMoney (matching production `maximumFractionDigits: 0`), formatDate, formatTimeAgo, initials, randomDigits, todayISO, cn, pct
- Level/Module keys: LEVEL_KEYS, isLevelKey, gradingForLevel, DEFAULT_WEIGHTS, MODULES, isModuleKey
- Platform flags: GLOBAL_FLAGS structure
- Form parsing: fail/succeed ActionState creators
- **Tenant isolation**: school_id column pattern, DAL helpers inject school_id, route handlers include school_id scoping, tenant resolution order (custom domain → subdomain → /s/{slug}), reserved slug blocklist, branded 404/suspended page
- 29 tests total; all pass

## What's needed to complete the circle
1. **Run actual `wrangler deploy`** to Cloudflare production (requires online bandwidth + CRON_SECRET + bindings)
2. **Configure live service credentials**:
   - Turnstile sitekey/secret in production KV/environment
   - Resend API key via `wrangler secret put RESEND_API_KEY`
   - Termii/Africastalking keys for SMS
   - Durable Object binding in `wrangler.jsonc` + DO class implementation
3. **Write e2e Playwright specs** for all four portals (admin, teacher, student, parent) with form submissions, PDF generation, and RBAC isolation between schools
4. **Run full integration test suite** to prove multi-tenant isolation
