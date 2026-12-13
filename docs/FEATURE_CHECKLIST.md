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

## Later phases
All other spec features are **P (pending)**. External blockers already known:

| Feature | Blocker |
|---|---|
| Online payments | Zarinpal merchant ID (and a lawful route for foreign-currency payments) |
| AI assistants | Reachable OpenAI-compatible model endpoint |
| Email / SMS / MFA by SMS | SMTP relay, Kavenegar or SMS.ir account |
| Document storage, malware scan | MinIO/S3-compatible bucket, ClamAV on the server |
| Country legal content | Qualified editors + compliance reviewer |
| Regulated advice per destination | Compliance confirmation of professional coverage and legality |
| Legal policies | Approved texts from your lawyer |
