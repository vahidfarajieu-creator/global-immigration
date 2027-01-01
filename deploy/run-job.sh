#!/usr/bin/env bash
# Runs one scheduled job (hourly | daily | sources) with the site's settings. Only one of each kind runs at a time.
set -euo pipefail
cd /opt/gi/current
set -a; . /etc/gi/gi.env; set +a
exec flock -n "/tmp/gi-job-$1.lock" ./node/bin/node ops/jobs.mjs "$1" >> /var/log/gi/jobs.log 2>&1
