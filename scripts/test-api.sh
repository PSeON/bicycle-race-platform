#!/usr/bin/env bash
# Runs the tests of the API. They use their own database, next to the development one.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

# Files changed by the containers belong to the current user.
DEV_UID="$(id -u)"
export DEV_UID

exec docker compose -f docker-compose.dev.yml run --rm --build api pytest "$@"
