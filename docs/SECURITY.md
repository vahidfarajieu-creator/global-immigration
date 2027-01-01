# Security

## Who can see what
Access is checked twice: in the code (`src/lib/rbac/permissions.ts`) and again in the database with row-level security, so a mistake in a page cannot open another person's file. The site connects as `gi_app`, which owns nothing and cannot switch the rules off.

- **Client:** own records only. **Employer HR:** own organisation, and an employee's case only while that employee agrees. **Adviser and caseworker:** assigned cases only. **Finance:** money, no case files. **Compliance:** verification, audit, data requests.
- A refund needs two people. An adviser cannot verify themselves. Nobody can change or delete the audit log; each entry is chained to the one before, and the chain can be checked from the staff area.
- Opening a client's file is logged.

## Measures
| Area | Measure |
|---|---|
| Passwords | Argon2id, at least 12 characters, common ones refused |
| Sessions | Random token, only its hash stored, HttpOnly + Secure + SameSite cookie, sign-out everywhere |
| Two-step sign-in | Required for staff and advisers |
| Sensitive fields | Passport numbers and MFA secrets encrypted with AES-256-GCM |
| Documents | Type checked by content, virus scan, encrypted at rest, private, download needs permission and is logged |
| Browser | Strict CSP without third parties, HSTS, no framing, `nosniff` |
| Forged requests | Server actions accept the site's own origin only; payment callback is verified with Zarinpal, never trusted |
| Abuse | Rate limits on sign-in, sign-up, messages, checks, assistant, payments (kept in memory: correct for one app process; use a shared store before running several) |
| AI | Answers only from verified published passages with sources; personal numbers removed; case text goes to a model only with the client's consent; drafts wait for a person |
| Logs | Server errors are stored without query values, emails, ids or tokens |
| Page statistics | Path, language and count per day. No cookie, no IP address, nothing about the visitor |

## Tests
`npm test` (access rules against a real PostgreSQL), and against a running build: `tests/e2e/all-pages.mjs` (every page, every role), `tests/e2e/operations-flow.mjs` (daily work), `tests/e2e/quality.mjs` (WCAG 2.1 AA, headers, closed areas, forged requests, speed).

An outside penetration test has **not** been done. Plan one before real client files are stored.
