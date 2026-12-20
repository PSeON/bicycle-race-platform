#!/usr/bin/env bash
# Generates frontend/shared/apiTypes.d.ts from the API. Run it after changing the API.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

# Files changed by the containers belong to the current user.
DEV_UID="$(id -u)"
export DEV_UID

docker compose -f docker-compose.dev.yml run --rm --no-deps --build api python write_openapi.py
exec docker compose -f docker-compose.dev.yml run --rm --build api-types
