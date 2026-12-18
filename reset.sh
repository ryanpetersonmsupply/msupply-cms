#!/usr/bin/env bash
# Start the content over.  ./reset.sh [--yes]
#
# Deletes every asset, user request, tag, vendor, asset type, brand access row, brand and vertical, clears the search
# tables, then loads seed/ again. The database, the admin user and the uploaded files stay, so it is much quicker than
# `docker compose down -v` (use that when the database schema itself changed).
set -euo pipefail
cd "$(dirname "$0")"

if ! docker compose ps --status running --services 2>/dev/null | grep -qx cms; then
  echo "The stack is not running. Start it first:  docker compose up --build -d"
  exit 1
fi

if [ "${1:-}" != "--yes" ]; then
  read -r -p "This deletes ALL library content and loads seed/ again. Continue? [y/N] " answer
  case "$answer" in [yY]*) ;; *) echo "Nothing was deleted."; exit 0 ;; esac
fi

docker compose run --rm reset
echo
echo "Content reset. Open http://localhost:8080"
