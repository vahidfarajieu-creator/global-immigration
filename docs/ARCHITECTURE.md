# GLOBAL IMMIGRATION: Architecture

Status: Phase 1 (architecture, database, repository, design system). Last updated 2026-12-13.

## 1. Hosting constraints (decisive)

The website is **Persian-first** and will be **hosted on a server in Iran**. That changes several choices in the original spec:

| Spec item | Constraint in Iran | Decision |
|---|---|---|
| Next.js on a managed cloud | Vercel/AWS/GCP are not usable for Iranian hosting | `output: "standalone"` Node server in Docker on the Iranian VPS, Nginx in front for TLS |
| Private cloud object storage | AWS S3 is unavailable | Any **S3-compatible** store: self-hosted MinIO with SSE, or an Iranian S3-compatible provider (e.g. ArvanCloud Object Storage). Code uses the S3 API only |
| Payment provider | Stripe/PayPal do not serve Iran; Iranian gateways only accept Iranian (Shetab) cards in IRR | **Zarinpal** first (redirect-based, no card data touches us). Provider interface allows adding others (IDPay, Pay.ir, bank IPGs). Foreign-currency payment from clients abroad is **blocked by external configuration** until a lawful provider is chosen |
| OpenAI API | OpenAI blocks Iranian IPs/accounts | AI layer talks to any **OpenAI-compatible endpoint** (`AI_BASE_URL`). Options: self-hosted open-weight model (vLLM/Ollama) on the Iranian server, or a provider reachable from it. Until configured, AI features show "pending integration" |
| Email | Some foreign SMTP services block Iran | Generic SMTP (`SMTP_URL`); local SMTP relay recommended |
| SMS / MFA | International SMS unreliable | Iranian SMS providers (Kavenegar / SMS.ir) + TOTP authenticator apps (work offline) |
| Fonts/CDNs | Google Fonts and many CDNs are blocked or throttled | All fonts self-hosted via `@fontsource` (Vazirmatn, Inter, Playfair Display). CSP allows `'self'` only |
| Error monitoring/analytics | Sentry SaaS/GA may be blocked | Self-hosted GlitchTip (Sentry-compatible) and Umami/Matomo |
| npm/Docker Hub at build time | Often blocked/throttled from Iran | Build images **outside** Iran in CI, push to a registry reachable from the server, or use an Iranian mirror |

**Legal note (needs your confirmation, not code):** serving clients in Iran while working with professionals regulated in the US, UK, EU, Canada, Australia, etc. can raise sanctions and licensing questions for those professionals and for payments. The platform enforces "no regulated advice in a destination until compliance enables it" (`countries.advice_enabled`), but whether a given foreign adviser may lawfully serve Iranian residents is a decision for legal counsel.

## 2. Logical architecture

```
            Nginx (TLS 1.2+, HSTS, rate limit)          Iranian VPS / Docker
                         │
            Next.js app (standalone Node)  ──── Worker process (jobs: email, SMS, scans, reminders, AI indexing)
            ├─ /[locale]/…  public site + portals (RSC)         │
            ├─ /api/…       route handlers (REST, JSON)         │
            └─ server actions                                   │
                         │                                      │
        ┌────────────────┼──────────────────────┬───────────────┘
   PostgreSQL 16     Redis (queue, rate     MinIO / S3-compatible     ClamAV
   (RLS, pgvector*)  limits, sessions cache) (private, SSE-KMS)       (clamd)
                                                                  
   External (optional, configured per env): Zarinpal · SMTP · SMS · OpenAI-compatible LLM
```
`*` pgvector is added in Phase 11 for retrieval.

### Module boundaries (`src/modules/*`)
Each module owns its tables, service functions, validators (zod) and permission checks. Modules call each other through exported service functions only, never through each other's tables.

| Module | Owns |
|---|---|
| identity | users, sessions, profiles, MFA, consents |
| organisations | organisations, members, employer consent |
| rbac | roles, permissions, `can()`/`assertCan()` |
| intelligence | countries, jurisdictions, authorities, routes, versions, requirements, rules, fees, sources, reviews |
| content | articles, versions, translations, CMS |
| clients | clients, addresses, nationalities, dependants |
| eligibility | assessments, answers, results, rules engine |
| cases | cases, participants, assignments, status history, notes, tasks, deadlines |
| documents | documents, versions, requests, reviews, storage, scanning |
| professionals | professionals, qualifications, registrations, jurisdictions, services, languages, availability, verification, appointments |
| messaging | conversations, messages, attachments, notifications, email logs |
| billing | catalogue, plans, subscriptions, invoices, payments, refunds, commissions, currencies, FX, tax |
| ai | assistants, retrieval, guards, logging, review queue |
| compliance | audit/access logs, data requests, retention, legal holds, incidents, reviews |

## 3. Security model (defence in depth)

1. **Application RBAC**: `src/lib/rbac/permissions.ts`. 9 roles, ~70 scoped permissions (`own` / `assigned` / `org` / platform). Every route handler calls `assertCan`.
2. **Database RLS**: the app connects as `gi_app` (no table ownership, `NOBYPASSRLS`). `withRequestContext()` sets `app.user_id` and `app.roles` transaction-locally; policies in `drizzle/0001_security_rls.sql` restrict clients to their own rows, professionals to **actively assigned** cases, employers to employees who **consented**. Proven by `tests/integration/tenant-isolation.test.ts`.
3. **Roles come only from the server session**, never from request input (the DB trusts `app.roles`).
4. **Integrity constraints in SQL**: published route versions immutable and require a second person to verify (four-eyes); professionals cannot be published without verification; refund approver ≠ requester; audit log append-only and hash-chained.
5. **Files**: scanned by ClamAV (INSTREAM, nothing written to disk) before storage, type detected from content, 20 MB limit; encrypted by the app (AES-256-GCM, key derived from `FIELD_ENCRYPTION_KEY`, storage path as associated data) before reaching a private S3-compatible bucket; only object keys in the database; downloads stream through the app after row-level security allows them, as attachments with a sandbox CSP, and every attempt is written to `access_logs`.
6. **Secrets**: env vars validated by zod at startup (`src/lib/env/server.ts`), server-only module; nothing without `NEXT_PUBLIC_` reaches the browser. Field-level AES-256-GCM for passport numbers and MFA secrets.
7. **Sessions**: opaque random token in `HttpOnly; Secure; SameSite=Lax` cookie, SHA-256 stored server-side, rotation on privilege change, MFA required for all staff roles.
8. **Headers**: strict CSP (`'self'` only), HSTS, frame-deny, nosniff (see `next.config.ts`).

### Accounts and access (Phase 4)
- Passwords: argon2id. Session, email and reset tokens: 256-bit random, only SHA-256 hashes stored. Recovery codes: hashed.
- Two-step sign-in uses authenticator-app codes (TOTP), because SMS delivery is unreliable and costly and works without any foreign service. Secrets are encrypted with AES-256-GCM (`FIELD_ENCRYPTION_KEY`). A session only counts as signed in after the code is entered; staff must have it turned on.
- Identity tables (`users`, `sessions`, `user_roles`, `organisations`) have no row-level security, because sign-in has to read them before anyone is known. They are only reached through server code. Role changes are additionally checked by a database trigger (`guard_user_roles`): no self-changes, only super admins handle top-level roles, employer roles only for verified organisations, and anonymous requests may only add the `client` role.

### Cases and documents (Phase 6)
- Database triggers decide who may write: only platform staff open cases and assign people; staff assigned to a case can progress it but never move it to another client; status history and document reviews can't be changed; clients can only mark a request fulfilled with their own document on the same case, and can't set review decisions.
- Soft deletion of a document goes through `app_soft_delete_document()`, because row-level security hides deleted rows from a normal update.

### Professionals (Phase 7)
- `professionals` and its detail tables have row-level security: the public sees only verified and listed profiles, and only approved countries; evidence and review results are visible to the professional and platform staff only.
- Triggers (`drizzle/0009_professionals.sql`): professionals cannot change their status, listing, approvals or check results; verifying needs passed identity and licence checks recorded by a reviewer; reviewers can't act on their own profile; the `immigration_professional` role can only be held by a verified professional; case assignment of a professional needs an approved, unexpired country matching the case.
- Platform admins can no longer verify professionals; that is compliance work.

## 4. Immigration information integrity

- Country rows hold structure only. Requirements, fees and pathways live in **versioned** `route_versions` with `route_sources` (official URLs, content hash, retrieval date).
- Lifecycle: `draft → in_review → published → superseded`. Only `verified` content is shown as authoritative; everything else carries a visible "not yet verified" badge.
- **Nothing is invented**: seed data contains ISO codes and regions only. Legal content is entered by editors from official sources in Phase 3 and verified by compliance.
- Publishing is enforced twice, in the service and in PostgreSQL triggers: a second person must verify, the version needs at least one verified source, every source must be verified, and every fee must cite a source. Requirements, fees and rules of a published version cannot be changed; a new version is started instead.
- Authority and source URLs must be https. A per-country list of government domains (`official-domains.ts`) warns reviewers about URLs outside it; it is a warning, not proof.
- Source monitor (`npm run sources:check`) re-fetches source URLs, compares a normalised content hash and marks the source and its published version `outdated` ("needs re-verification") with an audit entry. Public pages then show a warning and the route drops out of the sitemap until re-verified.
  - Run it from cron (for example daily) with `MONITOR_USER_ID` set to a dedicated compliance service account.
  - Many foreign government sites are unreachable from Iranian networks and some block Iranian IPs. Run the monitor from a host that can reach them, or expect "unreachable" results rather than change detection.

## 5. Eligibility engine (Phase 9 design)
Rules (`eligibility_rules`) are data, evaluated by a pure function: AND within a group, OR across groups. Each evaluation writes `assessment_results` with the **route_version_id**, a per-rule trace, missing answers, verification date and disclaimer version. Outcomes are exactly: *potentially meets recorded criteria*, *more information required*, *does not appear to meet recorded criteria*.

## 6. AI design (Phase 11)
- Retrieval only over **verified** sources and the caller's own tenant scope; citations stored in `ai_sources` with verification dates.
- Guards: prompt-injection classifier on inputs and retrieved chunks, output check that every legal claim has a citation, refusal of outcome guarantees, escalation to `ai_review_queue`.
- AI never submits anything; drafting assistants produce drafts that a verified professional must approve.

## 7. Internationalisation
- Locales: `fa` (default, RTL, Solar Hijri dates, Persian digits, toman display), `en`, `ar` (RTL), `fr`, `es`, `de`, `pt`. Adding a language = one entry in `src/i18n/locales.ts` + one JSON file.
- URLs: `/fa/...`, `/en/...` with `hreflang` alternates and per-locale sitemap entries.
- Money stored in major units as `numeric(18,2)` with ISO currency; IRR shown as toman where appropriate.

## 8. Environments
`development` (docker compose locally), `staging` and `production` (separate databases, buckets, keys, and payment sandbox vs live). `APP_ENV` controls robots and payment mode.
