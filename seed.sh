#!/usr/bin/env bash
# Load the demo content into a running stack.  ./seed.sh
#
# Separate from building and running on purpose: `docker compose up --build` never touches content. Run this whenever
# you want, as often as you like. It is idempotent: nothing is created twice, and anything an earlier run missed is
# filled in. To wipe the content and load it again, use ./reset.sh instead.
set -euo pipefail
cd "$(dirname "$0")"

if ! docker compose ps --status running --services 2>/dev/null | grep -qx cms; then
  echo "The stack is not running. Start it first:  docker compose up --build -d"
  exit 1
fi

echo "Loading content from seed/ ..."
docker compose run --rm seed
echo
echo "Done. The PDFs are read in the background (pages, text, part numbers), which takes a minute or two."
echo "Open http://localhost:8080"
