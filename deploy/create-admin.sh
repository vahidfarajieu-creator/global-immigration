#!/usr/bin/env bash
# Creates the first administrator. Asks for the password without showing it; it is never written to disk or history.
#   sudo gi-create-admin you@example.com
set -euo pipefail
[ -n "${1:-}" ] || { echo "usage: sudo gi-create-admin <email>"; exit 1; }
set -a; . /etc/gi/gi.env; set +a
read -r -s -p "Password (at least 12 characters, mixed): " PW; echo
read -r -s -p "Repeat password: " PW2; echo
[ "$PW" = "$PW2" ] || { echo "Passwords differ"; exit 1; }
cd /opt/gi/current
sudo -u gi env STAFF_PASSWORD="$PW" DATABASE_MIGRATION_URL="$DATABASE_MIGRATION_URL" ./node/bin/node ops/create-user.mjs "$1" super_admin
echo "Sign in at $APP_URL/fa/login. You will be asked to set up two-step sign-in (an authenticator app) first."
