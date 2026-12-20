#!/usr/bin/env bash
# Fixes and formats the code of the public pages, then checks its types and build.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

# Files changed by the containers belong to the current user.
DEV_UID="$(id -u)"
export DEV_UID

exec docker compose -f docker-compose.dev.yml run --rm --no-deps --build fan npm run lint "$@"
