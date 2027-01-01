#!/usr/bin/env bash
# Puts a backup back. The current database is kept under another name, so a mistaken restore can be undone.
#   sudo gi-restore                       lists the backups
#   sudo gi-restore 20270110-0330         restores the database and documents of that backup
set -euo pipefail
D=/var/backups/gi; TS="${1:-}"
[ "$(id -u)" = 0 ] || { echo "Run with sudo."; exit 1; }
if [ -z "$TS" ]; then ls -1 "$D" | sed -n 's/^db-\(.*\)\.dump$/\1/p'; exit 0; fi
[ -f "$D/db-$TS.dump" ] && [ -f "$D/files-$TS.tar.gz" ] || { echo "No complete backup $TS in $D"; exit 1; }
read -r -p "Replace the live site's data with the backup of $TS? Type yes: " A
[ "$A" = yes ] || exit 1
NOW=$(date +%Y%m%d%H%M%S)
systemctl stop gi
sudo -u postgres createdb -O gi_owner gi_restore
if ! sudo -u postgres pg_restore --exit-on-error -d gi_restore "$D/db-$TS.dump"; then
  sudo -u postgres dropdb gi_restore; systemctl start gi; echo "Restore failed; nothing was changed."; exit 1
fi
sudo -u postgres psql -qc "select pg_terminate_backend(pid) from pg_stat_activity where datname = 'gi_prod'" >/dev/null
sudo -u postgres psql -qc "alter database gi_prod rename to gi_before_$NOW" -c "alter database gi_restore rename to gi_prod"
mv /var/lib/gi/files "/var/lib/gi/files-before-$NOW"
tar -xzf "$D/files-$TS.tar.gz" -C /var/lib/gi
chown -R gi:gi /var/lib/gi/files
systemctl start gi
for _ in $(seq 1 30); do curl -fs http://127.0.0.1:3000/api/health >/dev/null && { echo "Restored $TS. The old data is kept as gi_before_$NOW."; exit 0; }; sleep 1; done
echo "The site did not answer: journalctl -u gi -n 80"; exit 1
