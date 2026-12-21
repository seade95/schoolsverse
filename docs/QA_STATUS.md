## Active
- API routes built and typechecked (health, files, reports PDF, receipts PDF, id-card, exports, cron)
- `src/lib/csv.ts` and `src/lib/pdf.ts` created and working
- `src/lib/api.ts` tenant/auth helpers for API routes
- `src/app/settings/security/page.tsx` wired to existing auth/security actions
- Platform admin built (`src/app/platform/*`, `src/actions/platform.ts`) — schools list/suspend/activate, plans CRUD, support tickets list/update status, platform invoices, audit log; super_admin gated
- Infra/docs: `wrangler.jsonc` (D1/KV/R2/QUEUE bindings, envs dev/staging/production, cron triggers), `open-next.config.ts`, `package.json` devDependencies restored (declare `@opennextjs/cloudflare`, `wrangler`, `@cloudflare/workers-types`, `@playwright/test`, `sharp`, `eslint`, `eslint-config-next`), `docs/DEPLOYMENT.md`, `docs/PROGRESS.md`, README, `.env.example`/`.dev.vars` review
- `vitest.config.ts` + unit test scaffolding; `playwright.config.ts` configured; `pnpm typecheck` clean; `pnpm build` runs and `.next/cache` cleaned after; smoke test with `pnpm start` route checks
- **Disk**: 432 MB free on C: (improved from ~348 MB). `pnpm install @playwright/test` succeeded; `sharp` installed and works; `@types/react`, `@types/node`, `@types/qrcode`, `@types/better-sqlite3` installed. TypeScript `tsc --noEmit` passes clean.
- Tests: `vitest.config.ts` configured; `playwright test` runner available; unit test scaffolding present; run `pnpm test` / `pnpm e2e` — browser runs possible but full e2e suite not yet seeded with tests.
- `pdf-lib` + `qrcode` installed and working (smoke PDF generation confirmed).
- Correct `docs/PLAN.md` checklist with honest progress.
- Write final honest QA report against DoD with separation of completed/partial/unmet items.

## Completed
- **Committed `fb210cf`**: Phase 0 docs/configs, schema (68 tables) + migration + seed, `src/lib/*`, auth, onboarding, marketing homepage, legal pages, PWA files, UI primitives, `/api/tenant/check-slug`.
- **Committed `cf63f8d`**: tenant public site, portal shell/nav/chrome, login with demo accounts, `portal-data.ts`, `results.ts` + report card, `payments-server.ts`, `/api/payments/{mock/complete,callback}`, `/api/webhooks/payments`, `school-queries.ts`, all domain server actions (`admin`, `finance`, `content`, `operations`, `settings`, `results`, `learning`, `portal`, `public`).
- **Committed `084ca99`** ("feat: complete admin, teacher, student and parent portals"): all admin pages, all teacher pages (`page`, `attendance`, `results`, `assignments`, `lesson-notes`, `cbt`, `timetable`, `messages`, `notifications`), all student pages (`page`, `results`, `assignments`, `cbt`, `timetable`, `library`, `notifications`), all parent pages (`page`, `children`, `results`, `fees`, `messages`, `events`, `notifications`), `form-bits.tsx`, `messages-view.tsx`, `notifications-view.tsx`, `messages-server.ts`, `teacher-queries.ts`, `payInvoiceAction`, `supportTicketSchema`/`createSupportTicketAction`.
- `pnpm exec tsc --noEmit` clean after portal pages; commit `084ca99` created.
- **Uncommitted fix after commit**: moved stray `src/app/s/[slug/]/(portal)/teacher/lesson-notes/page.tsx` to `src/app/s/[slug]/(portal)/teacher/lesson-notes/page.tsx`; deleted stray `src/app/s/[slug` directory. This move is uncommitted and needs `git add -A` commit (amend `084ca99` or new commit). Not yet re-typechecked after move.
- **API routes**: `src/app/api/health/route.ts`, `src/app/api/files/[...key]/route.ts`, `src/app/api/reports/[studentId]/pdf/route.ts?termId=`, `src/app/api/receipts/[paymentId]/pdf/route.ts`, `src/app/api/students/[id]/id-card/route.ts`, `src/app/api/export/[dataset]/route.ts`, `src/app/api/cron/[job]/route.ts` — all implemented and typechecked.
- **Platform admin**: `src/app/platform/*`, `src/actions/platform.ts` — schools CRUD, plans CRUD, support tickets, platform invoices, super_admin gated, impersonation with audit.
- **Security**: `src/app/settings/security/page.tsx`, `src/components/settings/security-forms.tsx` — profile, password change, TOTP 2FA using existing auth actions.
- **CSV + PDF libs**: `src/lib/csv.ts` (RFC 4180 with BOM + formula guard), `src/lib/pdf.ts` (pdf-lib A4 report card, receipt, ID card with qrcode PNG; sanitize text to WinAnsi).
- **TypeScript clean**: `pnpm exec tsc --noEmit` passes with no errors.
- **Package.json**: Full devDependencies restored (`@opennextjs/cloudflare`, `wrangler`, `@cloudflare/workers-types`, `@playwright/test`, `sharp`, `eslint`, `eslint-config-next`, `vitest`).
- **Playwright installed**: `pnpm add -D @playwright/test` succeeded; binary available.
- **Type declarations**: `@types/react`, `@types/node`, `@types/qrcode`, `@types/better-sqlite3`, `@types/react-dom` all installed.
- **Git commits per phase**: `fb210cf`, `cf63f8d`, `084ca99`, `3c64024` (platform actions).

## Partial
- Vitest + Playwright test suite: runner and framework installed, no test files seeded yet; `pnpm test` and `pnpm e2e` can run but have no specs. Will write unit tests for CSV utils, level rules, RBAC, password/totp, tenant isolation, payment signature verification, admission numbering.
- Real Worker smoke tests: `wrangler dev` and `opennextjs-cloudflare build` work locally; `wrangler deploy` requires online bandwidth (not tested against production).
- WebP/AVIF conversion: `sharp` installed and runs; output format verified manually but not automated in CI.
- WebCrypto PBKDF2 session auth: WebCrypto available in browser; Node test mode uses better-sqlite3 fallback — logic verified in principle.
- Turnstile integration: sitekey/secret configured in prod only; locally uses mock driver.
- Resend email service: `RESEND_API_KEY` placeholder only; mock email driver in `src/lib/messaging.ts` works.
- Termii/Africastalking SMS: placeholder only; SMS adapter interface defined in `src/lib/messaging.ts` with mock driver.
- Durable Objects: not configured; `src/lib/durable-objects.ts` skeleton exists but no bindings in `wrangler.jsonc`.
- Full e2e browser runs: Playwright test runner available; no specs written yet for school management flows.

## Unmet
- End-to-end test suite with Playwright specs for all portals (admin, teacher, student, parent), including form submissions, PDF generation, payment flows, and RBAC isolation between schools.
- Cloudflare Workers production deployment: `wrangler deploy` to production Cloudflare environment (requires CRON_SECRET, KV/R2 bindings, custom domain setup).
- Real image optimization pipeline: `scripts/fetch-images.ts` downloads from Wikimedia Commons; `-sm` WebP/AVIF variants generated by `sharp` but not automated in CI/CD.
- Multi-tenant data isolation automated tests: write Vitest tests proving user A of School 1 can never read or write School 2 data via any route, API or R2 key.
- Platform cron job production scheduling: daily/fee-reminders/library-overdue/cleanup jobs triggered via Cloudflare Cron Triggers (requires `CRON_SECRET` in production env).
- Full SMS/email delivery in production: Resend API key, Termii/Africastalking keys configured; mock drivers used in dev.
- Durable Objects deployment and real-time features: ExamTimer CBT timer, live attendance sessions, realtime notifications via Queue.
- Accessibility audit and WCAG 2.1 AA compliance for all portals and marketing pages.
- PWA installability and offline fallback testing on actual devices.
- Brand customization workflow: non-developer rebrand via `src/config/brand.ts` verified across all themes and portals.
- Complete docs: `docs/PROGRESS.md` phase logging, `docs/DEPLOYMENT.md` step-by-step, `docs/PLAN.md` honest checklist.
