# راه‌اندازی روی سرور ابری / Server setup

## آنچه لازم است / What you need
1. یک سرور ابری (Ubuntu 22.04 یا 24.04، دست‌کم ۲ هسته، ۴ گیگابایت رم، ۴۰ گیگابایت دیسک). برای بررسی ویروس مدارک، ۳ گیگابایت رم یا بیشتر آزاد لازم است.
2. یک نشانی وب، مثلاً `app.amitisazar.com`، که رکورد A آن به IP سرور اشاره کند.
3. (اختیاری) شناسهٔ پذیرندهٔ زرین‌پال، نشانی SMTP برای ایمیل، و کلید یک سرویس هوش مصنوعی سازگار با OpenAI.

## نصب / Install
```bash
scp gi-release.tar.gz root@SERVER:/root/
ssh root@SERVER
tar -xzf gi-release.tar.gz
sudo bash gi-release/deploy/setup.sh --domain app.amitisazar.com --email you@example.com   # add --with-clamav on 3 GB+ RAM
sudo gi-create-admin you@example.com
```
The script installs PostgreSQL, Nginx and HTTPS (Let's Encrypt), creates all secrets once in `/etc/gi/gi.env`,
runs the database migrations, starts the `gi` service, and sets up a nightly backup (03:30) and the scheduled jobs
(`/etc/cron.d/gi-jobs`: hourly, daily, and the weekly check of the official immigration pages). Running it again with a newer release upgrades the site and keeps data and secrets.

## تنظیمات بعدی / Settings to fill in later
Edit `/etc/gi/gi.env`, then `sudo systemctl restart gi`:

| Setting | What it turns on |
|---|---|
| `SMTP_URL=smtps://user:pass@mail.example.ir:465` | Emails (sign-up, password reset, invitations, reminders) |
| `ZARINPAL_MERCHANT_ID=…` | Online payment of Rial invoices. Keep `ZARINPAL_SANDBOX=false` for real payments |
| `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` | Written answers in the assistant. Without them it shows the matching verified passages |

## بررسی / Checks
- `curl -s http://127.0.0.1:3000/api/health` on the server → `ok`
- Logs: `journalctl -u gi -n 100`
- Scheduled jobs: `/var/log/gi/jobs.log`
- Backups: `/var/backups/gi`, see [OPERATIONS.md](OPERATIONS.md)

## Building a release
`bash scripts/build-release.sh /tmp/gi-build` → `/tmp/gi-build/gi-release.tar.gz` (Next.js standalone server, migrations,
deploy scripts, bundled ops scripts and a Node runtime; nothing to install with npm on the server).
