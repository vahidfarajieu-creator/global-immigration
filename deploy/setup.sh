#!/usr/bin/env bash
# GLOBAL IMMIGRATION: one-time server setup and upgrades on Ubuntu 22.04 / 24.04.
#   sudo bash setup.sh --domain example.ir --email you@example.ir [--with-clamav] [--no-https]
# Run it from inside the unpacked release folder. Running it again installs the new release and keeps data and secrets.
set -euo pipefail

DOMAIN=""; EMAIL=""; WITH_CLAMAV=0; HTTPS=1
while [ $# -gt 0 ]; do
  case "$1" in
    --domain) DOMAIN="$2"; shift 2;;
    --email) EMAIL="$2"; shift 2;;
    --with-clamav) WITH_CLAMAV=1; shift;;
    --no-https) HTTPS=0; shift;;
    *) echo "unknown option $1"; exit 1;;
  esac
done
[ "$(id -u)" = 0 ] || { echo "Run with sudo."; exit 1; }
[ -n "$DOMAIN" ] || { echo "--domain is required"; exit 1; }
SRC="$(cd "$(dirname "$0")/.." && pwd)"
[ -f "$SRC/server.js" ] || { echo "Run from the unpacked release (server.js not found in $SRC)"; exit 1; }

APP=/opt/gi; ENVF=/etc/gi/gi.env; DATA=/var/lib/gi; DB=gi_prod
step() { echo; echo "==> $*"; }

step "System packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y postgresql nginx certbot python3-certbot-nginx openssl curl ca-certificates xz-utils cron
systemctl enable --now postgresql nginx cron

step "Service user and folders"
id gi >/dev/null 2>&1 || useradd --system --home "$APP" --shell /usr/sbin/nologin gi
install -d -o gi -g gi -m 750 "$APP" "$APP/releases" "$DATA" "$DATA/files"
install -d -o root -g gi -m 750 /etc/gi
install -d -o postgres -g postgres -m 750 /var/backups/gi

step "Secrets (created once, kept on upgrades)"
if [ ! -f "$ENVF" ]; then
  OWNER_PW=$(openssl rand -hex 24); APP_PW=$(openssl rand -hex 24)
  umask 077
  cat > "$ENVF" <<ENV
APP_ENV=production
APP_URL=https://$DOMAIN
NODE_ENV=production
PORT=3000
HOSTNAME=127.0.0.1
DATABASE_URL=postgres://gi_app:$APP_PW@127.0.0.1:5432/$DB
DATABASE_MIGRATION_URL=postgres://gi_owner:$OWNER_PW@127.0.0.1:5432/$DB
SESSION_SECRET=$(openssl rand -base64 48 | tr -d '\n')
FIELD_ENCRYPTION_KEY=$(openssl rand -base64 32 | tr -d '\n')
LOCAL_STORAGE_DIR=$DATA/files
STAFF_MFA_REQUIRED=true
MAIL_FROM="GLOBAL IMMIGRATION <no-reply@$DOMAIN>"
# Fill in later, then: sudo systemctl restart gi
SMTP_URL=
SMS_PROVIDER=none
# Online payments: your Zarinpal merchant ID (leave empty to keep online payment off)
PAYMENT_PROVIDER=zarinpal
ZARINPAL_MERCHANT_ID=
ZARINPAL_SANDBOX=false
# AI assistant: any OpenAI-compatible endpoint. Empty = "official sources" mode (no model)
AI_BASE_URL=
AI_API_KEY=
AI_MODEL=
ENV
  chown root:gi "$ENVF"; chmod 640 "$ENVF"
  NEW_DB=1
else
  echo "keeping existing $ENVF"; NEW_DB=0
fi
set -a; . "$ENVF"; set +a
OWNER_PW=$(echo "$DATABASE_MIGRATION_URL" | sed -E 's#.*gi_owner:([^@]+)@.*#\1#')
APP_PW=$(echo "$DATABASE_URL" | sed -E 's#.*gi_app:([^@]+)@.*#\1#')

step "Database"
if ! sudo -u postgres psql -tAc "select 1 from pg_database where datname='$DB'" | grep -q 1; then
  sudo -u postgres psql -v ON_ERROR_STOP=1 -v owner_pw="'$OWNER_PW'" -v app_pw="'$APP_PW'" -v db="$DB" -f "$SRC/deploy/bootstrap-db.sql"
fi

step "Install release"
REL="$APP/releases/$(date +%Y%m%d%H%M%S)"
cp -a "$SRC" "$REL"
chown -R gi:gi "$REL"
cd "$REL"
sudo -u gi env DATABASE_MIGRATION_URL="$DATABASE_MIGRATION_URL" ./node/bin/node ops/migrate.mjs
sudo -u gi env DATABASE_MIGRATION_URL="$DATABASE_MIGRATION_URL" ./node/bin/node ops/seed.mjs
ln -sfn "$REL" "$APP/current"
# keep the last 3 releases
ls -1dt "$APP"/releases/* | tail -n +4 | xargs -r rm -rf

step "Optional virus scanner"
if [ "$WITH_CLAMAV" = 1 ]; then
  apt-get install -y clamav-daemon clamav-freshclam
  grep -q '^TCPSocket' /etc/clamav/clamd.conf || printf 'TCPSocket 3310\nTCPAddr 127.0.0.1\n' >> /etc/clamav/clamd.conf
  systemctl enable --now clamav-freshclam clamav-daemon || true
  systemctl restart clamav-daemon || true
  grep -q '^CLAMAV_HOST=' "$ENVF" || echo "CLAMAV_HOST=127.0.0.1" >> "$ENVF"
else
  echo "skipped: without ClamAV, document uploads stay switched off (add --with-clamav on a server with 3 GB RAM or more)"
fi

step "Site service"
install -m 644 "$REL/deploy/gi.service" /etc/systemd/system/gi.service
systemctl daemon-reload
systemctl enable gi
systemctl restart gi
for i in $(seq 1 30); do curl -fs http://127.0.0.1:3000/api/health >/dev/null && break; sleep 1; done
curl -fs http://127.0.0.1:3000/api/health && echo " app is up" || { echo "app did not start: journalctl -u gi -n 80"; exit 1; }

step "Nginx"
sed "s/__DOMAIN__/$DOMAIN/g" "$REL/deploy/nginx.conf" > /etc/nginx/sites-available/gi
ln -sfn /etc/nginx/sites-available/gi /etc/nginx/sites-enabled/gi
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

if [ "$HTTPS" = 1 ]; then
  step "HTTPS certificate (Let's Encrypt)"
  if certbot --nginx --non-interactive --agree-tos ${EMAIL:+-m "$EMAIL"} ${EMAIL:+--no-eff-email} ${EMAIL:---register-unsafely-without-email} -d "$DOMAIN" -d "www.$DOMAIN" --redirect \
     || certbot --nginx --non-interactive --agree-tos ${EMAIL:+-m "$EMAIL"} ${EMAIL:---register-unsafely-without-email} -d "$DOMAIN" --redirect; then
    echo "HTTPS is on"
  else
    echo "!! Certificate failed. Check that the domain's DNS A record points to this server, then run:"
    echo "   sudo certbot --nginx -d $DOMAIN -d www.$DOMAIN --redirect"
  fi
fi

step "Daily backup"
install -m 750 "$REL/deploy/backup.sh" /usr/local/bin/gi-backup
install -m 750 "$REL/deploy/create-admin.sh" /usr/local/bin/gi-create-admin
install -m 750 "$REL/deploy/restore.sh" /usr/local/bin/gi-restore
echo "30 3 * * * root /usr/local/bin/gi-backup >> /var/log/gi-backup.log 2>&1" > /etc/cron.d/gi-backup
rm -f /etc/cron.d/gi-reminders
install -m 755 "$REL/deploy/run-job.sh" /usr/local/bin/gi-job
cat > /etc/cron.d/gi-jobs <<'CRON'
# Server time. hourly: unread-message and appointment emails; daily: expiry reminders, subscriptions, retention,
# payment matching; sources: checks the official immigration pages for changes.
7 * * * *  gi /usr/local/bin/gi-job hourly
15 5 * * * gi /usr/local/bin/gi-job daily
40 1 * * 0 gi /usr/local/bin/gi-job sources
CRON
install -d -o gi -g gi -m 750 /var/log/gi
cat > /etc/logrotate.d/gi <<'ROT'
/var/log/gi/*.log /var/log/gi-backup.log {
  monthly
  rotate 6
  compress
  missingok
  notifempty
}
ROT
/usr/local/bin/gi-backup

step "Firewall"
if command -v ufw >/dev/null; then ufw allow OpenSSH >/dev/null; ufw allow 'Nginx Full' >/dev/null; ufw --force enable >/dev/null; ufw status | head -5; fi

echo
echo "Done. Site: https://$DOMAIN"
[ "$NEW_DB" = 1 ] && echo "Next: create your admin account:  sudo gi-create-admin you@example.com"
