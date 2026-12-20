#!/usr/bin/env bash
# Runs the unit tests of administration.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

# Files changed by the containers belong to the current user.
DEV_UID="$(id -u)"
export DEV_UID

exec docker compose -f docker-compose.dev.yml run --rm --no-deps --build admin npm run test -- "$@"
