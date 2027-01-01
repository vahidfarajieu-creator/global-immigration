# Addresses for machines

The site is server-rendered; forms use server actions, which are internal and change with each release. These addresses are stable:

| Address | Method | Who | Purpose |
|---|---|---|---|
| `/api/health` | GET | anyone | `{"ok":true}` when the app and database answer. For monitoring |
| `/api/payments/callback` | GET | Zarinpal | `Authority`, `Status`, `locale`. The result is always asked from Zarinpal; the values in the address are not trusted. Safe to repeat |
| `/api/view` | POST | the site's own pages | Body: path. Counts a page view; always 204 |
| `/{locale}/files/{id}` | GET | signed in, permission per file | Document download, logged |
| `/{locale}/account/appointments/{id}/ics` | GET | client or adviser of the appointment | Calendar file |
| `/{locale}/account/employer/{orgId}/export?kind=permits\|team\|cases\|invoices` | GET | HR of that organisation | CSV (UTF-8 with BOM, opens in Excel) |
| `/{locale}/admin/reports/export?key=…&from=YYYY-MM-DD&to=YYYY-MM-DD` | GET | staff with report access | CSV of one report |
| `/sitemap.xml`, `/robots.txt` | GET | anyone | Search engines |

Outgoing connections: Zarinpal v4, SMTP, an OpenAI-compatible endpoint (`AI_BASE_URL`), the official immigration sites in the source list, and ClamAV or S3-compatible storage when configured. Nothing else.
