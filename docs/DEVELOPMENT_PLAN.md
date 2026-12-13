# Development plan

Phases follow the specification. Each phase ends with: migrations applied, tests green, checklist updated, and a short report of what is implemented / tested / integrated / pending / blocked.

| # | Phase | Main deliverables | External dependencies |
|---|---|---|---|
| 1 | Architecture, DB, repo, design system | Schema (all domains), RLS, RBAC matrix, env validation, i18n, design tokens + components, docker compose | none |
| 2 | Public website + CMS | All public pages, CMS for pages/news/FAQ/policies with versioning and review, SEO (metadata, JSON-LD, sitemap from DB) | Legal policy texts must be written/approved by your lawyer |
| 3 | Country & route information system | Admin CRUD for countries, authorities, routes, versions, requirements, fees, sources; review/verify/publish workflow; source change monitor | **Official data entry by qualified editors**; nothing is pre-filled |
| 4 | Auth, organisations, permissions | Registration, login, email/phone verification, TOTP MFA, sessions, password reset, org registration + verification, staff/role admin | SMTP, SMS provider |
| 5 | Client dashboard & records | Profile, nationalities, addresses, dependants, consents, privacy settings, data export/delete requests | none |
| 6 | Cases & documents | Case lifecycle, assignments, tasks, deadlines, notes, document upload/scan/review/download, document requests | S3-compatible storage, ClamAV |
| 7 | Professional marketplace & verification | Professional onboarding, evidence upload, human verification queue, jurisdiction-scoped authorisation, public directory | Compliance staff to verify |
| 8 | Employer portal | Org dashboard, HR users, employees (consent-gated), expiry monitoring, renewal reminders, corporate invoices | Redis worker |
| 9 | Eligibility engine | Multi-step questionnaire, rule evaluation with trace, results page with sources/disclaimers, professional review CTA | Verified routes from Phase 3 |
| 10 | Payments & appointments | Zarinpal request/verify, idempotent callbacks, reconciliation job, refunds (four-eyes), invoices/receipts PDF, availability + booking, calendar (ICS) | Zarinpal merchant ID |
| 11 | AI assistants | 9 assistants, retrieval over verified sources (pgvector), injection guards, citations, review queue, logging, privacy opt-out | Reachable OpenAI-compatible model |
| 12 | Full i18n | Translation management UI, ar/fr/es/de/pt message files, translated legal disclosures | Professional translators for legal text |
| 13 | Security, compliance, testing | E2E (Playwright), a11y (axe), load tests (k6), security tests, retention jobs, incident runbook | Pen-test vendor recommended |
| 14 | Production deployment | Docker images, Nginx, backups (pgBackRest + bucket replication), monitoring (GlitchTip, Uptime Kuma, Prometheus), runbooks | Iranian VPS, domain (.ir needs IRNIC), TLS |

## Information I need from you before later phases
1. Iranian host details (VPS specs, OS, whether Docker is allowed) and the domain.
2. Payment: Zarinpal merchant account (or other IPG). Will clients abroad pay in foreign currency?
3. AI: which model endpoint is reachable from the server (self-hosted GPU, or a provider)?
4. Legal: who drafts privacy/terms/complaints/refund policies, and legal advice on cross-border/sanctions questions for foreign professionals.
5. Content: who enters and who verifies each country's immigration data.
