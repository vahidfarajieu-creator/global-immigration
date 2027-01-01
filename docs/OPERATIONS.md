# Running the site: backup, maintenance, incidents

All commands run on the server. The site is the systemd service `gi`; its settings are in `/etc/gi/gi.env`.

## Backup and restore
- Every night at 03:30 `gi-backup` saves the database, the encrypted documents and the settings file to `/var/backups/gi`
  and keeps 14 days. Run `sudo gi-backup` before any risky change.
- **Copy this folder to a second place** (another server or an S3 bucket). The settings file contains
  `FIELD_ENCRYPTION_KEY`; without it, passport numbers and documents in a backup cannot be read. Keep the copy private.
- Restore: `sudo gi-restore` lists the backups, `sudo gi-restore 20270110-0330` restores one. The data that was live is kept
  as `gi_before_<time>` and `/var/lib/gi/files-before-<time>`; delete those once you are sure.
- Practise a restore on a spare server every three months. A backup nobody has restored is only a hope.

## Scheduled jobs
`/etc/cron.d/gi-jobs`, log in `/var/log/gi/jobs.log` (one line per job, `error` when it failed). Run one by hand: `sudo -u gi gi-job daily`.

| When | What |
|---|---|
| Hourly | Email about unread messages (never the text), reminder 24 hours before a consultation |
| Daily 05:15 | Permit and licence expiry reminders, subscription periods, retention rules, matching unfinished online payments |
| Sunday 01:40 | Official immigration pages: a changed page marks the source and its routes "needs checking" |

## Maintenance
| How often | What |
|---|---|
| Daily | Staff desk: overdue deadlines, unanswered messages, failed emails |
| Weekly | Security page: failed sign-ins, server errors, staff without two-step sign-in. Finance: payments to match, unbilled consultations |
| Monthly | `sudo apt update && sudo apt upgrade`, restart if asked. Free disk space: `df -h`. Audit log → "Check the chain" |
| Every 3 months | Restore practice. Staff list: remove roles nobody needs. Review retention rules |
| Every release | Backup, then `setup.sh` from the new release folder. It keeps data and secrets |

Going back to the previous release (only if it brought no database change):
`sudo ln -sfn /opt/gi/releases/<older> /opt/gi/current && sudo systemctl restart gi`. With a database change, restore the backup taken before it.

## When something is wrong
| Sign | First look |
|---|---|
| Site does not open | `systemctl status gi nginx postgresql`, `journalctl -u gi -n 100`, `df -h` |
| Emails do not arrive | Staff → Emails shows the error; check `SMTP_URL` |
| Online payment fails | Staff → Payment matching; check `ZARINPAL_MERCHANT_ID` |
| Uploads are refused | `systemctl status clamav-daemon`. Without the virus scanner uploads stay off on purpose |

## Security incident
1. **Contain.** Block the account (Staff → Users) and sign out its sessions. If the server itself may be open, `sudo systemctl stop gi`. Do not delete anything.
2. **Keep the evidence.** `sudo gi-backup`, then copy the backup, `/var/log/nginx` and `journalctl -u gi` away from the server.
3. **Record it.** Staff → Compliance → new incident: what, when, whose data. It starts a 72-hour clock for deciding about notice to authorities and people concerned. A lawyer decides which law applies.
4. **Change the secrets that may be known:** database passwords, SMTP, Zarinpal, AI key in `/etc/gi/gi.env`, then restart. A new `SESSION_SECRET` is harmless. **Never simply replace `FIELD_ENCRYPTION_KEY`:** existing data could no longer be read.
5. **Find out.** Audit log (who did what), security page (refused access, failed sign-ins), nginx log.
6. **Repair, reopen, write down** the cause and what changes, and close the incident.
