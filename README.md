# GLOBAL IMMIGRATION

International immigration business platform: verified immigration information, eligibility engine, professional marketplace, and client / professional / employer / admin portals. Persian-first (RTL), designed for self-hosting on an Iranian server.

**Current state: Phase 2 of 14.** See [docs/FEATURE_CHECKLIST.md](docs/FEATURE_CHECKLIST.md) for exactly what is implemented, tested and pending.

## Stack
Next.js 16 (App Router, standalone) · React 19 · TypeScript · Tailwind CSS 4 · PostgreSQL 16 + Drizzle ORM · next-intl · zod · Vitest

## Getting started
```bash
npm install
cp .env.example .env.local         # fill SESSION_SECRET and FIELD_ENCRYPTION_KEY
docker compose up -d               # postgres, minio, clamav, redis
psql -h localhost -U postgres -v owner_pw="'devowner'" -v app_pw="'devapp'" -v db=gi_dev -f scripts/bootstrap-db.sql
npm run db:migrate
npm run db:seed                    # roles, permissions, currencies, countries
STAFF_PASSWORD='choose-a-long-one' npx tsx scripts/create-user.ts you@example.com super_admin
npm run content:countries -- drafts@example.com   # country drafts for review, never published: docs/COUNTRY_CONTENT.md
npm run dev                        # http://localhost:3000/fa
```

## Tests
```bash
npm test                                    # unit tests
TEST_DATABASE_MIGRATION_URL=postgres://gi_owner:devowner@localhost:5432/gi_test \
TEST_DATABASE_URL=postgres://gi_app:devapp@localhost:5432/gi_test npm test   # + RLS integration tests
```

## End-to-end test
```bash
npm run build && node .next/standalone/server.js   # or: npx next start
BASE_URL=http://localhost:3000 EDITOR_PW=... COMPLIANCE_PW=... node tests/e2e/cms-flow.mjs
BASE_URL=http://localhost:3000 EDITOR_PW=... COMPLIANCE_PW=... node tests/e2e/intel-flow.mjs   # creates clearly-labelled test routes: dev/test DB only
BASE_URL=http://localhost:3000 DEV_MAIL_DIR=/tmp/gi-mail COMPLIANCE_PW=... node tests/e2e/client-records-flow.mjs   # STAFF_MFA_REQUIRED=false
BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PW=... CW_EMAIL=... CW_PW=... node tests/e2e/cases-documents-flow.mjs   # server needs LOCAL_STORAGE_DIR, DEV_SKIP_VIRUS_SCAN=true, DEV_MAIL_DIR; a platform admin and a caseworker
BASE_URL=http://localhost:3000 COMPLIANCE_EMAIL=... COMPLIANCE_PW=... ADMIN_EMAIL=... ADMIN_PW=... node tests/e2e/professionals-flow.mjs   # same server settings as cases-documents-flow
BASE_URL=http://localhost:3000 DEV_MAIL_DIR=/tmp/gi-mail ADMIN_PW=... node tests/e2e/accounts-flow.mjs   # server needs DEV_MAIL_DIR and STAFF_MFA_REQUIRED=true; platform admin admin-e2e@example.test
```
`cms-flow` needs a freshly seeded database (it checks the About page before it is published). The first three need STAFF_MFA_REQUIRED=false on a dev server and staff users `editor@example.test` (content_editor) and `compliance@example.test` (compliance_admin, platform_admin).

## Structure
```
docs/                 architecture, development plan, feature checklist
drizzle/              SQL migrations (0000 schema, 0001 RLS/triggers/grants)
scripts/              bootstrap-db.sql, migrate.ts
messages/             translations (fa, en; others fall back to en)
src/app/[locale]/     routes per language (/fa, /en, /ar, ...)
src/components/ui/    design system components
src/config/brand.ts   configurable brand
src/db/schema/        Drizzle schema by domain
src/db/context.ts     per-request RLS context
src/i18n/             locales, routing, formatting (Jalali dates, toman)
src/lib/rbac/         roles and permission matrix
src/lib/env/          validated server-only configuration
src/modules/          domain modules (filled from Phase 2 on)
tests/                unit + integration
```
