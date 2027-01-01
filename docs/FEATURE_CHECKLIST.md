# Feature implementation checklist

Legend: **I** implemented · **T** tested · **Int** integrated end-to-end · **P** pending · **B** blocked by external configuration.
Nothing is marked integrated or complete unless it has been run and tested.

## Phase 1 (this delivery)

| Feature | I | T | Int | P | B | Evidence |
|---|---|---|---|---|---|---|
| PostgreSQL schema, all 10 domains of the spec (+ sessions, role_permissions, user_roles, appointments, conversation_participants, platform_settings) | ✓ | ✓ | ✓ | | | `src/db/schema/*`, `drizzle/0000_init.sql` applied to PG 16 |
| UUID PKs, FKs, indexes, timestamps, CHECK constraints | ✓ | ✓ | ✓ | | | migration applied |
| Row-level security (clients, cases, documents, notes, tasks, messages, invoices, AI, consents) | ✓ | ✓ | ✓ | | | `tests/integration/tenant-isolation.test.ts` (12 tests) |
| Employer sees employee case only with consent | ✓ | ✓ | ✓ | | | same |
| Append-only, hash-chained audit log | ✓ | ✓ | ✓ | | | same |
| Route versions immutable once published, four-eyes verification | ✓ | ✓ | ✓ | | | same |
| Professional cannot be published without verification | ✓ | ✓ | ✓ | | | same |
| RBAC: 9 roles, scoped permission matrix | ✓ | ✓ | | | | `tests/unit/rbac.test.ts`; wired into handlers in Phase 4 |
| Env validation, secrets server-only, integration status | ✓ | ✓ | ✓ | | | `tests/unit/env.test.ts`, `/[locale]/status` |
| i18n: 7 locales, fa default, RTL, Jalali dates, toman | ✓ | ✓ | ✓ | | | `tests/unit/format.test.ts`, build renders `/fa` with `dir="rtl"` |
| Translations: fa, en | ✓ | ✓ | | | | key parity test |
| Translations: ar, fr, es, de, pt | | | | ✓ | | fall back to English (Phase 12) |
| Design system: tokens, Button, Card, Heading, Field, Notice, VerificationBadge | ✓ | | ✓ | | | `/fa/design-system` |
| Self-hosted fonts, strict CSP, security headers | ✓ | | ✓ | | | `next.config.ts` |
| Docker compose (Postgres, MinIO, ClamAV, Redis), Dockerfile | ✓ | | | | | not yet run in this environment (no Docker daemon used) |
| Country records (19) | ✓ | | | | | Structure only. **No legal data**: Phase 3, from official sources |

## Phase 2: public website and CMS

| Feature | I | T | Int | P | B | Evidence |
|---|---|---|---|---|---|---|
| Public pages: home, about, services (+detail), countries (+detail), employer solutions, pricing, knowledge (+detail), news (+detail), FAQs, contact, login, 5 legal policies | ✓ | ✓ | ✓ | | | `tests/e2e/cms-flow.mjs`, smoke test of every route |
| Pages render only published CMS content; otherwise an honest "being prepared" notice (noindex) | ✓ | ✓ | ✓ | | | E2E step 1 |
| CMS: create, per-language drafts, send for review, publish, return to draft, version history | ✓ | ✓ | ✓ | | | `tests/integration/cms.test.ts` (8), E2E |
| Published versions immutable (DB trigger); editing creates a new version | ✓ | ✓ | ✓ | | | integration test |
| Legal policies need a second person to publish (service + DB trigger) | ✓ | ✓ | ✓ | | | integration test |
| Content editors cannot publish; compliance/platform admins can | ✓ | ✓ | ✓ | | | integration + E2E |
| Safe markdown (no raw HTML, no `javascript:` links), safe JSON-LD | ✓ | ✓ | | | | `tests/unit/content.test.ts` |
| Every CMS action written to the hash-chained audit log | ✓ | ✓ | ✓ | | | integration test |
| Staff sign-in: argon2id, opaque session cookie (HttpOnly, SameSite), 12 h expiry, lockout after 5 failures, IP rate limit, audit of sign-ins | ✓ | ✓ | ✓ | | | `tests/integration/auth-contact.test.ts`, E2E |
| Admin area: dashboard (live DB counts), content, enquiries; per-page permission checks | ✓ | ✓ | ✓ | | | E2E steps 7–8 |
| Contact form: validation, privacy consent, honeypot, rate limit, RLS (visitors can insert, not read) | ✓ | ✓ | ✓ | | | integration + E2E |
| SEO: per-page metadata, canonical + hreflang, Organization/Article/NewsArticle/FAQPage JSON-LD, DB-driven sitemap, robots by environment | ✓ | ✓ | ✓ | | | sitemap returns 200; JSON-LD unit test |
| Pricing page reads active `pricing_plans` only | ✓ | | ✓ | | | no plans exist yet, so it shows the empty notice |
| Seed: roles, 62 permissions, role links, 14 currencies, 19 countries (structure only) | ✓ | ✓ | ✓ | | | `npm run db:seed` run twice (idempotent) |
| MFA for staff, password reset, self-registration | | | | ✓ | | Phase 4 |
| Contact enquiry email notification | | | | | ✓ | needs SMTP |
| Rate limits shared across several app instances | | | | ✓ | | Redis store, Phase 13 |
| Actual page text (about, services, legal policies, FAQs) | | | | | ✓ | written by you / your lawyer and entered in the CMS |

## Phase 3: country and immigration route database

| Feature | I | T | Int | P | B | Evidence |
|---|---|---|---|---|---|---|
| Immigration tables readable by everyone, writable only by content/compliance staff (RLS) | ✓ | ✓ | ✓ | | | `drizzle/0003_intelligence_security.sql`, `tests/integration/intelligence.test.ts` |
| Country profiles per language; editing a verified profile sends it back to review | ✓ | ✓ | ✓ | | | integration test |
| Country verification and "advice enabled" switch (advice only for verified countries, DB check) | ✓ | ✓ | ✓ | | | integration test |
| Official authorities (https only, government-domain check per country, verification) | ✓ | ✓ | ✓ | | | `tests/unit/official-domains.test.ts`, integration test |
| Routes with versioned content (10 sections × 7 languages), requirements, fees, sources | ✓ | ✓ | ✓ | | | integration + `tests/e2e/intel-flow.mjs` |
| Publishing needs a second person, at least one verified source, every source verified, every fee citing a source (service + DB triggers) | ✓ | ✓ | ✓ | | | integration + E2E steps 4–6 |
| Published versions frozen, including their requirements, fees and rules (DB trigger); new version copies the old one | ✓ | ✓ | ✓ | | | integration + E2E step 8 |
| Public route page: content, requirements, fees with source and effective date, sources with check dates, version, disclaimer, JSON-LD citations | ✓ | ✓ | ✓ | | | E2E step 7 |
| Country page links published routes and shows the verified profile summary | ✓ | ✓ | ✓ | | | E2E step 7 |
| Sitemap lists verified published routes | ✓ | | ✓ | | | `src/app/sitemap.ts` |
| Source monitor: fetches official pages, detects changes by hash, marks source and route "needs re-verification", audit entry | ✓ | ✓ | | | | unit-tested with a fake fetcher; weekly job `ops/jobs.mjs sources` |
| Source monitor scheduled on the server | | | | | ✓ | needs a cron job and a host that can reach foreign government sites (many are blocked from Iran) |
| Eligibility rules editor | | | | ✓ | | Phase 5 (eligibility engine) |
| Actual country and route data | | | | | ✓ | entered by qualified editors and verified by a compliance reviewer; no data is invented |

## Phase 4: accounts, organisations and permissions

| Feature | I | T | Int | P | B | Evidence |
|---|---|---|---|---|---|---|
| Client sign-up with privacy consent record, no account enumeration (same answer for existing emails; owner is emailed instead) | ✓ | ✓ | ✓ | | | `tests/integration/accounts.test.ts`, `tests/e2e/accounts-flow.mjs` steps 1–2 |
| Email confirmation with single-use, hashed, expiring tokens (24 h); link opens a confirm button so mail scanners can't use it | ✓ | ✓ | ✓ | | | integration + E2E step 3 |
| Password reset (60 min token, single use, signs out every session, clears lockout) | ✓ | ✓ | ✓ | | | integration + E2E step 4 |
| Password change (needs current password, signs out other devices); password rules (12+ characters, not the email name) | ✓ | ✓ | ✓ | | | integration |
| Active sessions list with sign-out per device | ✓ | ✓ | ✓ | | | integration |
| Two-step sign-in with authenticator apps (RFC 6238 TOTP, no SMS or internet needed), secret encrypted with AES-256-GCM, codes usable once, QR drawn on our server | ✓ | ✓ | ✓ | | | `tests/unit/crypto.test.ts` (RFC test vectors), integration, E2E step 5 |
| 10 single-use recovery codes (stored hashed), regenerate with password | ✓ | ✓ | ✓ | | | integration + E2E step 5 |
| Two-step sign-in required for all staff (`STAFF_MFA_REQUIRED`, on by default); enforced on staff pages and staff actions | ✓ | ✓ | ✓ | | | E2E step 7 |
| Organisation registration (employer, law firm), verification by staff; the registrant can't verify their own | ✓ | ✓ | ✓ | | | integration + E2E steps 6, 8 |
| Verified employer: owner gets `employer_admin` scoped to that organisation; suspension removes it. Database refuses org-scoped roles for unverified organisations | ✓ | ✓ | ✓ | | | integration |
| Staff and role management: search users, grant/remove staff roles, suspend/reactivate; nobody changes their own access; only a super admin handles super/platform admin roles; last super admin can't be removed | ✓ | ✓ | ✓ | | | integration + E2E step 9 |
| The same role rules enforced by a database trigger, so a bug in the app can't bypass them | ✓ | ✓ | ✓ | | | integration ("database refuses self-promotion…") |
| Removing a role or suspending a user signs them out everywhere | ✓ | ✓ | ✓ | | | integration |
| Every account and role event written to the audit log | ✓ | ✓ | ✓ | | | integration |
| Email sending through any SMTP server (nodemailer); delivery log without message bodies | ✓ | | | | ✓ | needs `SMTP_URL`. Until then sign-up and password reset show "email not connected yet" in production; development writes emails to `DEV_MAIL_DIR` |
| Phone number verification and SMS codes | | | | | ✓ | needs Kavenegar or SMS.ir account |
| Inviting HR staff and employees to an organisation; employee consent screen | | | | ✓ | | Phase 7 (employer portal) |
| Professional sign-up and licence verification | | | | ✓ | | Phase 6 (marketplace) |
| Rate limits shared across several app instances | | | | ✓ | | in-memory today; Redis store in Phase 13 |

## Phase 5: client dashboard and records

| Feature | I | T | Int | P | B | Evidence |
|---|---|---|---|---|---|---|
| Client dashboard with live counts (nationalities, addresses, family members, organisations) | ✓ | ✓ | ✓ | | | `tests/e2e/client-records-flow.mjs` step 1 |
| Personal details: date of birth, country of residence, marital status, occupation | ✓ | ✓ | ✓ | | | `tests/integration/client-records.test.ts`, E2E |
| Nationalities with passport number encrypted (AES-256-GCM) and only shown masked; one main nationality | ✓ | ✓ | ✓ | | | integration + E2E |
| Addresses (home, postal, previous) and family members, add and remove | ✓ | ✓ | ✓ | | | integration + E2E |
| Row-level security: a client sees and changes only their own records, also when the service is bypassed | ✓ | ✓ | ✓ | | | integration |
| Clients can't link themselves to an employer or edit staff notes (database trigger) | ✓ | ✓ | ✓ | | | integration |
| Optional consents (marketing, AI processing): give and withdraw with full history; consent records can't be deleted or rewritten (database trigger) | ✓ | ✓ | ✓ | | | integration + E2E step 2 |
| Data download (JSON) of everything held about the person, without security secrets; recorded as a completed request | ✓ | ✓ | ✓ | | | integration + E2E step 3 |
| Data requests (erasure, correction, restriction, objection, access) with a 30-day due date; one open request per type; people can't change their own requests (database trigger) | ✓ | ✓ | ✓ | | | integration + E2E step 4 |
| Compliance queue: identity check, in progress, complete or decline with a written note, overdue highlighted; nobody handles their own request | ✓ | ✓ | ✓ | | | integration + E2E step 5 |
| Erasure: refused under a legal hold or while a case is open; deletes personal details, closes the account, keeps cases, invoices and audit log | ✓ | ✓ | ✓ | | | integration + E2E steps 5–6 |
| Email to the person when their request is answered | | | | | ✓ | needs SMTP |
| Phone number on the profile | | | | ✓ | | with SMS verification (needs SMS provider) |

## Phase 6: cases and documents

| Feature | I | T | Int | P | B | Evidence |
|---|---|---|---|---|---|---|
| Staff open a case for a registered client (readable reference GI-YYYY-XXXXXX, destination, optional route, priority); only case managers can, enforced in the database too | ✓ | ✓ | ✓ | | | `tests/integration/cases-documents.test.ts`, `tests/e2e/cases-documents-flow.mjs` step 1 |
| Assign caseworkers or immigration professionals; they see only cases they are actively assigned to; ending an assignment removes access | ✓ | ✓ | ✓ | | | integration + E2E steps 1–2 |
| Case stages with allowed moves only (11 stages, hold and close need a reason); history can't be edited or deleted | ✓ | ✓ | ✓ | | | integration + E2E step 2 |
| Tasks (optionally shown to the client), deadlines (statutory flag, overdue highlighted), internal notes and messages to the client | ✓ | ✓ | ✓ | | | integration + E2E steps 2–3 |
| Internal notes and hidden tasks never reach the client, also when the service is bypassed (row-level security) | ✓ | ✓ | ✓ | | | integration + E2E step 3 |
| Client case pages: stage, what is needed, next steps, dates, messages, history, with a "no outcome is guaranteed" note | ✓ | ✓ | ✓ | | | E2E steps 3, 5, 7 |
| Document requests from staff; client uploads against a request; rejection with a reason reopens it; new file versions; acceptance locks the document | ✓ | ✓ | ✓ | | | integration + E2E steps 3–5 |
| Upload checks: real file type from content (PDF, JPG, PNG), 20 MB limit, safe file names | ✓ | ✓ | ✓ | | | `tests/unit/files.test.ts`, integration, E2E step 3 |
| Files encrypted before storage (AES-256-GCM, bound to the storage path); nothing stored if the record can't be written | ✓ | ✓ | ✓ | | | unit + integration |
| Virus scanning with ClamAV before storing; infected files refused; scanner errors never count as clean | ✓ | ✓ | | | ✓ | unit tests against a fake scanner; needs ClamAV on the server |
| S3-compatible storage (MinIO, ArvanCloud and similar) | ✓ | | | | ✓ | needs a bucket and keys; development uses a local folder |
| Downloads only for people allowed to see the document, always as an attachment in a sandbox, every attempt logged (allowed or refused) | ✓ | ✓ | ✓ | | | integration + E2E step 6 |
| Without storage or scanner the upload form says so honestly; in development files can be stored unscanned and are marked "not scanned" | ✓ | ✓ | ✓ | | | integration |
| Email or SMS to the client when a document is requested or a stage changes | | | | | ✓ | needs SMTP / SMS provider |
| Professional portal (professionals who are not staff) | | | | ✓ | | Phase 8 |
| Employer view of sponsored employees' cases | | | | ✓ | | Phase 7 |

## Phase 7: professional directory and verification

| Feature | I | T | Int | P | B | Evidence |
|---|---|---|---|---|---|---|
| Any signed-in person can start a professional profile: Persian and English description, areas of work, languages, qualifications | ✓ | ✓ | ✓ | | | `tests/integration/professionals.test.ts`, `tests/e2e/professionals-flow.mjs` steps 0–1 |
| Licences with regulator, number, country, expiry and a link to the regulator's public register (https only) | ✓ | ✓ | ✓ | | | integration + E2E step 1 |
| Destination countries requested per licence; each one approved separately by compliance, with an optional end date | ✓ | ✓ | ✓ | | | integration + E2E steps 1, 4 |
| Evidence uploads (identity, licence, qualification, insurance) through the same scanned and encrypted storage as client documents; replacing makes a new version | ✓ | ✓ | ✓ | | | integration + E2E step 2 |
| Sending for review only when everything required is present; profile frozen while being checked | ✓ | ✓ | ✓ | | | integration + E2E step 2 |
| Compliance queue: accept or reject each piece of evidence (reason required), approve countries, verify, reject, suspend; nobody reviews themselves | ✓ | ✓ | ✓ | | | integration + E2E step 4 |
| Database refuses verification unless identity and licence checks were passed by a reviewer; professionals can't change their own status, publication, approvals or checks | ✓ | ✓ | ✓ | | | integration |
| Verification grants the professional role; rejection or suspension removes it, hides the profile and ends every case assignment | ✓ | ✓ | ✓ | | | integration + E2E step 7 |
| Public directory with filters (country, language, area); only verified and listed professionals; only approved countries and checked licences shown | ✓ | ✓ | ✓ | | | integration + E2E step 5 |
| Professionals can only be assigned to cases in countries they are approved for (database rule); they see only their assigned cases and no staff pages | ✓ | ✓ | ✓ | | | integration + E2E step 6 |
| Two-step sign-in required for professionals, like staff | ✓ | | ✓ | | | `src/lib/server/session.ts` |
| Automatic reminder when a licence or approval is about to expire | | | | | ✓ | needs the background worker (Redis) |
| Professional services, prices and booking | ✓ | ✓ | ✓ | | | Phase 10: weekly hours and booking (`tests/e2e/booking-payment-assistant-flow.mjs`) |
| Changing your name on the account | | | | ✓ | | name comes from sign-up; edit form to follow |

## Phase 8: employer portal

| Feature | I | T | Int | P | B | Evidence |
|---|---|---|---|---|---|---|
| HR dashboard for verified employers: employees, permits, shared cases, invoices | ✓ | ✓ | | | | `tests/integration/employer.test.ts` |
| Invitations by email (HR admin, HR viewer, employee); accept, revoke, change role, remove, leave | ✓ | ✓ | | | | integration |
| Right-to-work permits with expiry tracking; reminders at 90/60/30/7/0 days, each sent once | ✓ | ✓ | | | | integration; daily job `ops/jobs.mjs` (cron in `deploy/setup.sh`) |
| Employees choose whether HR sees their case (consent); HR sees nothing without it | ✓ | ✓ | | | | integration (RLS `clients_employer_read`) |
| Corporate invoices, visible to HR once issued | ✓ | ✓ | | | | integration |
| Reminder emails delivered | | | | | ✓ | SMTP relay |

## Phase 9: eligibility check

| Feature | I | T | Int | P | B | Evidence |
|---|---|---|---|---|---|---|
| Rules per route version (AND within a group, OR across groups, advisory rules), editable only on drafts | ✓ | ✓ | ✓ | | | `tests/unit/eligibility.test.ts`, `tests/integration/eligibility.test.ts` |
| Public questionnaire, anonymous checks tied to a browser cookie, results with the reason for each rule | ✓ | ✓ | ✓ | | | integration; production build |
| Results pinned to the exact route version and disclaimer version | ✓ | ✓ | | | | integration |

## Phase 10: payments and appointments

| Feature | I | T | Int | P | B | Evidence |
|---|---|---|---|---|---|---|
| Zarinpal v4 gateway (request, redirect, verify); idempotent callback; card data never stored | ✓ | ✓ | ✓ | | | `tests/integration/payments-appointments.test.ts`; E2E with the local test gateway |
| Real payments | | | | | ✓ | Zarinpal merchant ID |
| Foreign-currency invoices paid by bank transfer and recorded by finance | ✓ | ✓ | | | | integration |
| Finance desk: create and issue client invoices, record payments | ✓ | ✓ | | | | integration |
| Weekly hours, 30-minute slots in Tehran time, booking without double booking, confirm with meeting link, cancel, complete, no-show | ✓ | ✓ | ✓ | | | integration + E2E |
| Refunds with two-person approval | ✓ | ✓ | ✓ | | | `operations.test.ts`, `tests/e2e/operations-flow.mjs` |

## Phase 11: AI assistant

| Feature | I | T | Int | P | B | Evidence |
|---|---|---|---|---|---|---|
| Retrieval only from verified, published route versions with verified sources | ✓ | ✓ | ✓ | | | `tests/integration/ai-assistant.test.ts` |
| Mandatory citations; uncited answers hidden and sent to review | ✓ | ✓ | | | | integration |
| Prompt-injection and personal-number guards; rate limit | ✓ | ✓ | | | | `tests/unit/ai-guards.test.ts` |
| Sources-only mode without a model | ✓ | ✓ | ✓ | | | integration + E2E |
| Written answers | ✓ | ✓ | | | ✓ | OpenAI-compatible endpoint (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`) |
| Staff review queue (approve, correct, reject, escalate); visitor feedback | ✓ | ✓ | | | | integration |

## Phase 12: languages

| Feature | I | T | Int | P | B | Evidence |
|---|---|---|---|---|---|---|
| Persian and English complete (same keys, checked by test) | ✓ | ✓ | ✓ | | | `tests/unit/format.test.ts` |
| Other languages switched off until translated | ✓ | ✓ | | | | `LOCALE_CODES` |

## Phase 13: security and testing

| Feature | I | T | Int | P | B | Evidence |
|---|---|---|---|---|---|---|
| Dependencies upgraded; `npm audit --omit=dev` clean (development tools still carry moderate notices through drizzle-kit) | ✓ | ✓ | | | | 2027-01-01 |
| Review fixes: meeting link only set by the professional, busy times only for listed professionals, CSP allows only Zarinpal as a form target | ✓ | ✓ | | | | migration 0014, integration |
| Unit and integration tests; production build; browser E2E of booking, payment and assistant | ✓ | ✓ | ✓ | | | |
| Shared rate limits across several app instances | | | | ✓ | | Redis store |

## Phase 14: deployment

| Feature | I | T | Int | P | B | Evidence |
|---|---|---|---|---|---|---|
| One-command server setup (PostgreSQL, Nginx, HTTPS, service, backups, reminders) | ✓ | ✓ | | | | release tested on a fresh database in production mode |
| Repeatable release build | ✓ | ✓ | | | | `scripts/build-release.sh` |
| Live deployment | | | | | ✓ | cloud server and web address |

## Completed after comparing the build with the original plan (2027-01-01)

Found missing or partly done, and built. I = implemented, T = tested against PostgreSQL, Int = used in a real browser.

| Feature | I | T | Int | Evidence |
|---|---|---|---|---|
| Secure messages: case, support, question to an adviser, employer; unread counts, notices, attachments from the case | ✓ | ✓ | ✓ | `operations.test.ts`, `operations-flow.mjs` |
| Staff desk with live work queue; clients, documents, sources, appointments across all cases | ✓ | ✓ | ✓ | `operations.test.ts`, `all-pages.mjs` |
| Refunds, commissions, tax records, service catalogue and price plans, subscriptions, exchange rates, payment matching | ✓ | ✓ | ✓ | same |
| Printable invoice and receipt; calendar file; adviser's own services with price and length; billing a consultation | ✓ | ✓ | ✓ | same |
| Reports with Excel export (staff and employers) | ✓ | ✓ | ✓ | same |
| Audit log page with chain check, security page, server error log, email log | ✓ | ✓ | ✓ | same |
| Compliance: incidents with 72-hour clock, legal holds, retention rules, reviews | ✓ | ✓ | ✓ | same |
| Settings (contact details, notice, open/close booking and sign-up, rates), texts and translation with approval | ✓ | ✓ | ✓ | same |
| Nine assistants: public, route research, eligibility explanation, document checklist, document completeness, translation, case summary, letter drafts, employer | ✓ | ✓ | ✓ | same; written answers need an AI endpoint |
| Eligibility: goal, nationality, residence, occupation; checks by HR for employees | ✓ | ✓ | ✓ | `jobs.test.ts` |
| Scheduled jobs: unread messages, appointment, permit and licence reminders, subscriptions, retention, payments, official sources | ✓ | ✓ | | `jobs.test.ts` |
| New design for the public site and signed-in areas; anonymous page counts | ✓ | ✓ | ✓ | `all-pages.mjs` |
| Accessibility (WCAG 2.1 AA, automatic checks), security and speed checks | ✓ | | ✓ | `quality.mjs` |
| Guides: operations and incidents, security, addresses, staff guide in Persian | ✓ | | | `docs/` |

Deliberately not done: the other languages of the plan (Vahid: Persian and English for now), a shared rate-limit store (only needed with several servers), SMS (needs a provider account), an outside penetration test.

## Waiting for someone outside the code

| Feature | Blocker |
|---|---|
| Online payments | Zarinpal merchant ID (and a lawful route for foreign-currency payments) |
| AI written answers | Reachable OpenAI-compatible model endpoint |
| Email / SMS / MFA by SMS | SMTP relay, Kavenegar or SMS.ir account |
| Document storage, malware scan (built; waiting for setup) | MinIO/S3-compatible bucket, ClamAV on the server |
| Country legal content | Qualified editors + compliance reviewer |
| Regulated advice per destination | Compliance confirmation of professional coverage and legality |
| Legal policies | Approved texts from your lawyer |
