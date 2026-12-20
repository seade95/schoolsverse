# Schoolsverse — Engineering Plan (Phase 0)

> Brand name: **Schoolsverse** — single source of truth in [`src/config/brand.ts`](../src/config/brand.ts).
> Change `BRAND.name`, `BRAND.domain`, colours and copy there to rebrand the whole platform.

## 1. Product summary

Schoolsverse is a multi-tenant K-12 school management SaaS for Nigerian / African schools (and any school that
uses a 3-term or 2-semester calendar). Each school gets a branded public website (`/s/{slug}`) and four portals
(Admin, Teacher, Student, Parent) running on one shared Cloudflare Worker + D1 database with strict row-level
isolation by `school_id`. Platform staff manage tenants from `/platform`.

## 2. Architecture

```
Browser (PWA, installable, offline fallback)
   │
   ▼
Cloudflare Worker (OpenNext adapter for Next.js 15 App Router, TypeScript strict)
   ├─ Middleware  : host-based tenant rewrite ({slug}.platform.com → /s/{slug}), security headers
   ├─ Server Components / Server Actions / Route Handlers
   │     ├─ getTenantContext()  ── resolves school by slug / subdomain / custom domain (KV cache → D1)
   │     ├─ Auth (own sessions)  ── PBKDF2-SHA256 (WebCrypto), HttpOnly cookies, CSRF origin checks,
   │     │                          lockout, email verification, password reset, optional TOTP
   │     ├─ RBAC (permission matrix) enforced server-side in every action & route
   │     ├─ Tenant-scoped data-access layer (src/lib/dal.ts) — auto-injects school_id
   │     └─ Module services (src/modules/*)
   ├─ Bindings
   │     ├─ D1 (SQLite) + Drizzle ORM, versioned SQL migrations in /migrations
   │     ├─ R2 bucket (schools/{school_id}/... keys, HMAC signed download URLs)
   │     ├─ KV (tenant resolution cache, rate limiting, feature flags)
   │     ├─ Queues (notifications, report cards, imports) + consumers
   │     ├─ Durable Object (ExamTimer — CBT session timer / heartbeat)
   │     └─ Cron Triggers (demo reset nightly, fee reminders, session cleanup)
   ├─ Integrations (adapter interfaces + mock drivers for dev)
   │     ├─ Payments: Paystack, Flutterwave (signature-verified idempotent webhooks), mock driver
   │     ├─ Email: Resend adapter, dev outbox driver
   │     ├─ SMS: Termii, Africa's Talking adapters, mock driver
   │     └─ Turnstile (enabled when secret is configured)
   └─ Static assets: /public/images (optimised WebP/AVIF, credited), manifest, service worker
```

**Local development** runs the same code on `next dev`. When the Cloudflare binding (`DB`) is absent, the DB layer
transparently uses a local SQLite file via `better-sqlite3` (`data/schoolsverse.sqlite`); R2/KV/Queues fall back to
filesystem/memory drivers. In production (`wrangler deploy` via `@opennextjs/cloudflare`) the real D1/R2/KV/Queue
bindings are used through `getCloudflareContext()`.

### Why OpenNext instead of vinext
`vinext` is still pre-1.0 and pins Vite 8 / React RSC packages that do not yet cover the full Next.js App Router
surface (Server Actions, `next/font`, middleware, `revalidatePath`). `@opennextjs/cloudflare` 1.21 supports Next
15.5.x/16.5.x and is Cloudflare's documented production adapter, so we use it (the allowed fallback).

## 3. Multi-tenancy model

| Concern | Implementation |
| --- | --- |
| Isolation | Every tenant-owned table has `school_id TEXT NOT NULL` + FK and a composite index starting with `school_id`. All access goes through `src/lib/dal.ts` helpers that inject `eq(t.schoolId, ctx.schoolId)` and stamp `school_id` on inserts. Raw DB access is only allowed in `src/platform/*` and `src/db/*` (enforced by lint rule + tests). |
| Resolution order | 1) custom domain → `schools.custom_domain` (KV cache) 2) subdomain `{slug}.platform.com` (middleware rewrites to `/s/{slug}`) 3) path `/s/{slug}` (default). |
| Slug rules | lowercase, 3–40 chars, `[a-z0-9-]`, no leading/trailing/double hyphens, unique, reserved-word blocklist (`www, app, admin, api, dashboard, login, signup, platform, demo, …`). Renames keep history in `slug_history` and 301 redirect to the new slug. |
| Unknown/suspended | Branded 404 (`not-found.tsx`) / suspended page. |
| Branding | Logo, favicon, primary/secondary/accent colours injected as CSS variables (`--brand`, `--brand-2`, `--accent`) with automatic foreground contrast. |
| Levels | `school_levels` rows; all UI (classes, subjects, fees, report cards, admissions, homepage) filters on the enabled set. |

## 4. Entity-relationship model (ERD)

Legend: `PK` primary key, `FK` foreign key, `U` unique, `SI` indexed with `school_id` first. Every table has
`created_at` / `updated_at` (where mutable) and `created_by` where user-attributed. Soft delete (`deleted_at`) on
`schools`, `users`, `students`, `staff`.

```
plans 1─* schools *─1 users(owner)
schools 1─* school_levels (school_id, level) U
schools 1─* slug_history (old_slug U)
schools 1─* memberships *─1 users (roles_json, U school_id+user_id)

users 1─* sessions
users 1─* verification_tokens (email_verify | password_reset | invite)
users 1─* memberships

schools 1─* academic_sessions 1─* terms
schools 1─* classes 1─* arms
schools 1─* subjects
arms *─* subjects via class_subjects (teacher_id → staff)
arms 1─* timetable_slots → subjects, staff, room

schools 1─* students *─1 arms, *─1 classes (level, stream, status, deleted_at)
schools 1─* guardians *─* students via student_guardians (is_primary)
students 1─* student_documents
schools 1─* staff (user_id?, staff_number, role)
staff 1─* staff_attendance, leave_requests

arms 1─* attendance_records *─1 students  (U school_id+student_id+date)
arms 1─* assessments *─1 students, subjects, terms (ca1, ca2, exam, total, grade, remark)
schools 1─* grading_bands (level_group, min, max, grade, remark, weights)
terms 1─* result_remarks *─1 students (status: draft|submitted|approved|published|withheld, affective_json,
                                      psychomotor_json, teacher_comment, principal_comment, published_at)
terms 1─* report_card_pins (serial, pin, used_by_student_id)

terms 1─* fee_structures (level, class_id?, name, amount)
schools 1─* discounts
students 1─* invoices *─1 terms (items_json, total, amount_paid, status, due_date)
invoices 1─* payments (method, status, reference, provider_ref, proof_key)
schools 1─* expenses
payment_webhook_events (provider, event_id U) — idempotency ledger (global)

arms 1─* assignments 1─* assignment_submissions *─1 students
arms 1─* lesson_notes (week, title, content, status)
schools 1─* resources (e-learning)
arms 1─* exams 1─* exam_questions
exams 1─* exam_attempts *─1 students (answers_json, score, tab_switch_count)

schools 1─* announcements (audience_roles_json, arm_id?)
schools 1─* message_threads 1─* messages
schools 1─* notifications *─1 users
schools 1─* events
schools 1─* news_posts (slug, status, SEO)
schools 1─* gallery_items, testimonials, faqs, contact_messages, cms_content (section U)

schools 1─* applications 1─* application_events (status pipeline → converted_student_id)

schools 1─* library_books 1─* library_loans
schools 1─* inventory_items
schools 1─* transport_routes 1─* transport_assignments
schools 1─* hostels 1─* hostel_allocations
schools 1─* clinic_visits
schools 1─* discipline_records

schools 1─* audit_logs (school_id?, actor, action, resource, metadata_json, ip)
schools 1─* feature_flags (key, enabled, config_json)   [school_id NULL = global default]
schools 1─* platform_invoices *─1 plans
schools 1─* support_tickets
```

The authoritative Drizzle definition lives in `src/db/schema.ts`; SQL migrations in `/migrations`.

## 5. Route map

### Public / platform
| Route | Purpose |
| --- | --- |
| `/` | Marketing homepage (hero, trust, features, levels, portals, steps, multi-tenant, Nigeria-ready, pricing, testimonials, FAQ, CTA, footer) |
| `/privacy`, `/terms`, `/cookies` | Legal pages |
| `/signup` | Create owner account + school draft → onboarding |
| `/login` | Platform staff login (Super Admin → `/platform`) |
| `/forgot-password`, `/reset-password`, `/verify-email` | Account recovery & verification |
| `/offline` | PWA offline fallback |
| `/platform/*` | Super Admin: schools, plans, subscriptions, feature flags, usage, tickets, announcements, audit, impersonation |

### Onboarding (authenticated owner)
`/onboarding` — resumable wizard: 1 School details → 2 Slug (live availability) → 3 Levels → 4 Branding → 5 Academic calendar → 6 Classes & subjects → 7 Invite staff → 8 Go live. Progress stored on `schools.onboarding_step` / `onboarding_data_json`.

### Tenant public site — `/s/{slug}`
`/` homepage (CMS-driven) · `/about` · `/admissions` · `/apply` · `/apply/status` · `/news` · `/news/{post}` · `/events` · `/gallery` · `/contact` · `/login` · `/portal` (role redirector)

### Tenant portals — `/s/{slug}/{portal}`
| Portal | Pages |
| --- | --- |
| `/admin` | Overview · students (list/new/[id]) · staff · admissions · academics (classes, subjects, timetable) · attendance · results (entry, approvals, publish) · fees (structures, invoices, payments, expenses) · communication (announcements, messages) · website CMS · operations (library, inventory, transport, hostel, health, discipline) · reports · settings (school, roles, audit, billing) |
| `/teacher` | Overview · attendance · results entry · assignments · lesson notes · CBT · timetable |
| `/student` | Overview · results · assignments · CBT · timetable · library |
| `/parent` | Overview · children (results, attendance, report card) · fees & payments · messages · school events |

### API / handlers
`/api/health` · `/api/tenant/check-slug` · `/api/tenant/check-domain` · `/api/files/[...key]` (signed) · `/api/reports/[studentId]/pdf` · `/api/receipts/[paymentId]/pdf` · `/api/students/[id]/id-card` · `/api/export/[dataset]` (CSV) · `/api/webhooks/paystack` · `/api/webhooks/flutterwave` · `/api/cron/[job]` · `/api/payments/mock/complete`

## 6. Role / permission matrix

Roles: `super_admin`, `school_admin` (Owner/Admin), `principal`, `vice_principal`, `bursar`, `registrar`, `librarian`, `teacher`, `student`, `parent`.

Permissions are `resource:action`. ✓ = granted. Full definitions in `src/lib/rbac.ts` (single source of truth; UI and server share it).

| Permission | Super | Admin | Principal | VP | Bursar | Registrar | Librarian | Teacher | Student | Parent |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| school:read / update | ✓ | ✓ | ✓ | ✓ | read | read | read | read | read | read |
| students:read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | own classes | self | own children |
| students:manage | ✓ | ✓ | ✓ | ✓ | – | ✓ | – | – | – | – |
| staff:read / manage | ✓ | ✓ | ✓ | ✓ | – | ✓ | – | – | – | – |
| admissions:manage | ✓ | ✓ | ✓ | ✓ | – | ✓ | – | – | – | apply |
| academics:read / manage | ✓ | ✓ | ✓ | ✓ | read | read | – | read | read | read |
| attendance:mark | ✓ | ✓ | ✓ | ✓ | – | – | – | ✓ | – | – |
| attendance:read | ✓ | ✓ | ✓ | ✓ | – | ✓ | – | ✓ | self | children |
| results:enter | ✓ | ✓ | ✓ | ✓ | – | – | – | ✓ | – | – |
| results:approve / publish | ✓ | ✓ | ✓ | ✓ | – | – | – | – | – | – |
| results:read | ✓ | ✓ | ✓ | ✓ | – | ✓ | – | ✓ | published self | published children |
| fees:read | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | own | children |
| fees:manage | ✓ | ✓ | – | – | ✓ | – | – | – | – | – |
| payments:record / approve | ✓ | ✓ | – | – | ✓ | – | – | – | – | – |
| communication:send | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | – | ✓ (to staff) |
| cms:manage | ✓ | ✓ | – | – | – | – | – | – | – | – |
| library:manage | ✓ | ✓ | – | – | – | – | ✓ | – | – | – |
| operations:manage | ✓ | ✓ | – | – | – | – | – | – | – | – |
| health:read / manage | ✓ | ✓ | ✓ | ✓ | – | – | – | ✓ read | – | own children read |
| discipline:manage | ✓ | ✓ | ✓ | ✓ | – | – | – | ✓ (own classes) | – | – |
| reports:read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ | – | – |
| settings:manage | ✓ | ✓ | – | – | – | – | – | – | – | – |
| audit:read | ✓ | ✓ | ✓ | – | – | – | – | – | – | – |
| billing:manage | ✓ | ✓ | – | – | ✓ | – | – | – | – | – |
| platform:manage | ✓ | – | – | – | – | – | – | – | – | – |

Data-scope rules (enforced in DAL/services, not just the matrix): teachers see only arms they are assigned to (form
teacher or `class_subjects.teacher_id`); students see only their own published results/attendance/invoices; parents
see only linked children; health/discipline require explicit permissions.

## 7. Feature gating & plans

| Plan | Price (NGN) | Students | Key features |
| --- | --- | --- | --- |
| Free trial | ₦0 for 14 days | 60 | All core modules, 1 term of results |
| Basic | ₦25,000 / month | 300 | Core modules, results, fees, CMS, SMS credits |
| Pro | ₦60,000 / month | 1,500 | + CBT, analytics, bulk report cards, custom domain, API |
| Enterprise | ₦150,000 / month | Unlimited | + Durable Objects live features, SSO/priority support, data residency options |

Feature gating is expressed through `plans.featuresJson` + optional per-school feature flags; `requireFeature()` checks
both. Early-years levels (Creche/KG/Nursery) use developmental assessments instead of numeric CA/exam scores.

## 8. Phase checklist

### Phase 0 — Plan & docs
- [x] Inspect repo (empty greenfield workspace, git initialised)
- [x] Architecture, ERD, route map, RBAC matrix, checklist (`docs/PLAN.md`)

### Phase 1 — Scaffold, design system, Cloudflare bindings, CI
- [x] Next.js 15 App Router + TypeScript strict + Tailwind + shadcn-style primitives + Motion + next-themes
- [x] Brand config, design tokens, dark/light mode, responsive shell
- [x] wrangler.jsonc (dev/staging/production; D1, R2, KV, Queues, DO, cron), `.dev.vars.example`, `.env.example`
- [x] Scripts, ESLint, Prettier-less format, GitHub Actions CI (lint → typecheck → test → build → deploy)

### Phase 2 — Database, tenancy, auth, RBAC
- [x] Drizzle schema (all tenant tables + platform tables), migrations, migration runner (local + D1)
- [x] Seed script: super admin, demo school (all levels), sessions/terms, classes/arms, subjects, 40 students, 10 guardians, 12 teachers, scores, fees, announcements, gallery, CMS
- [x] `getTenantContext`, tenant-scoped DAL, slug rules + history + 301
- [x] Own session auth (PBKDF2, cookies, CSRF, lockout, verification, reset, TOTP for admins)
- [x] RBAC matrix + server guards + data-scope helpers
- [x] Vitest: isolation (tenant A cannot read/write tenant B), RBAC, slug, grading

### Phase 3 — Marketing homepage + legal pages
- [x] Premium animated homepage (all 12 sections), reduced-motion, mobile drawer
- [x] Real credited imagery in /public/images (WebP/AVIF, srcset, blur)
- [x] Privacy, Terms, Cookies, offline page

### Phase 4 — Onboarding, school homepage, CMS
- [x] Resumable onboarding wizard with live slug check, level selection, branding, calendar, classes/subjects, invite staff
- [x] Generated branded school homepage `/s/{slug}` (levels-aware, portals, admissions CTA, news, events, gallery, staff, testimonials, contact, SEO/JSON-LD, sitemap/robots)
- [x] Public news/events/gallery/contact/admissions/apply/status pages
- [x] Admin CMS editing

### Phase 5 — Core modules
- [x] Students (profiles, guardians, medical, documents, ID card QR, CSV import/export, transfer/withdraw)
- [x] Staff (profiles, roles, assignments, staff attendance, leave requests)
- [x] Academics (classes/arms, subjects, timetable with conflict detection, assignments, lesson notes, resources, CBT)
- [x] Attendance (daily class tap UI, subject/term summaries, absence notifications)
- [x] Admissions pipeline (apply → schedule → accept/reject/waitlist → convert to student)

### Phase 6 — Assessment, results, report cards
- [x] Grading engine (weights, WAEC bands, early-years developmental, positions, averages, cumulative)
- [x] Score entry grid with validation, workflow teacher → form teacher → admin → publish/withhold
- [x] Branded PDF report cards (single + bulk) via pdf-lib, result checker PIN/scratch card
- [x] Affective/psychomotor domains, comments

### Phase 7 — Fees, payments, communication
- [x] Fee structures, discounts/sibling, invoices, partial/manual payments with proof, receipts PDF, debtors, expenses
- [x] Paystack + Flutterwave adapters + mock driver, webhook signature verification + idempotency
- [x] Announcements, parent–teacher messaging, notifications, events, broadcast adapter (email/SMS mock)

### Phase 8 — Extra modules, analytics, platform admin, billing
- [x] Library, inventory, transport, hostel, clinic, discipline (per-school toggles)
- [x] Dashboards + analytics with charts, CSV/PDF export
- [x] Platform admin: schools, plans, flags, audit, tickets, announcements, usage, billing invoices
- [x] Subscription plans, feature gating, Paystack subscription flow

### Phase 9 — Security, tests, performance, accessibility
- [x] Security headers/CSP, upload validation, signed URLs, rate limiting, Turnstile hook
- [x] Unit/integration tests + Playwright e2e + Lighthouse-minded budgets
- [x] PWA manifest, service worker, offline fallback

### Phase 10 — Deployment & QA
- [x] docs/DEPLOYMENT.md, docs/IMAGE_CREDITS.md, docs/PROGRESS.md
- [x] Final QA against Definition of Done (see PROGRESS.md)
