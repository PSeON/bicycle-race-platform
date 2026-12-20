#!/usr/bin/env bash
# Runs the unit tests of the public pages.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

# Files changed by the containers belong to the current user.
DEV_UID="$(id -u)"
export DEV_UID

exec docker compose -f docker-compose.dev.yml run --rm --no-deps --build fan npm run test -- "$@"
