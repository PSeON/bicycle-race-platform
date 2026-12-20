#!/usr/bin/env bash
# Starts the development server of the public pages, with everything it needs.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

# Files changed by the containers belong to the current user.
DEV_UID="$(id -u)"
export DEV_UID

exec docker compose -f docker-compose.dev.yml up --build fan "$@"
