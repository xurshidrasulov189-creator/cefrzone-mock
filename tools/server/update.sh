#!/usr/bin/env bash
# CEFRprep auto-update: takes the latest main from GitHub. Cron (every 5 min):
#   */5 * * * * /var/www/cefrprep/tools/server/update.sh >/dev/null 2>&1
set -euo pipefail
cd /var/www/cefrprep
git fetch -q --depth 1 origin main
git reset -q --hard origin/main
