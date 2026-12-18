#!/usr/bin/env bash
# Nightly backup: database dump and the encrypted document folder, kept for 14 days.
# Copy /var/backups/gi to a second place (another server or an S3 bucket) as well: a backup on the same disk
# does not survive losing the server.
set -euo pipefail
D=/var/backups/gi; TS=$(date +%Y%m%d-%H%M)
sudo -u postgres pg_dump -Fc gi_prod > "$D/db-$TS.dump"
tar -czf "$D/files-$TS.tar.gz" -C /var/lib/gi files
cp /etc/gi/gi.env "$D/env-$TS" && chmod 600 "$D/env-$TS"
chown postgres:postgres "$D"/*-"$TS"* ; chmod 600 "$D"/*-"$TS"*
find "$D" -type f -mtime +14 -delete
echo "$(date -Is) backup ok: $D/db-$TS.dump"
