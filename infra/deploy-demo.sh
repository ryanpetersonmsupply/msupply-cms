#!/usr/bin/env bash
# Runs ON the demo VPS (jimbo-vps, ~/msupply-cms). See docs/demo-site.md.
#
#   infra/deploy-demo.sh deploy    pull main, rebuild, restart, wait until healthy (the default)
#   infra/deploy-demo.sh seed      load seed/ (idempotent: creates only what is missing)
#   infra/deploy-demo.sh reset     wipe the library content and load seed/ again
#   infra/deploy-demo.sh status    commit, containers, disk
#   infra/deploy-demo.sh logs      last 100 lines from cms and worker
#
# The GitHub Actions workflow "Deploy demo" logs in with a key that can only run this script: the key's line in
# ~/.ssh/authorized_keys forces this command, and the action comes from SSH_ORIGINAL_COMMAND.
set -euo pipefail
cd "$(dirname "$0")/.."

# demo only: the UI icon on the home page that opens /brand/standards (exported, so it wins over .env)
export SHOW_UI_LINK=true

ACTION="${1:-${SSH_ORIGINAL_COMMAND:-deploy}}"
ACTION="${ACTION%% *}"   # first word only; nothing else from the caller is used

wait_healthy() {
  echo "Waiting for Strapi to report healthy..."
  for _ in $(seq 1 90); do
    s="$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q cms)" 2>/dev/null || true)"
    if [ "$s" = healthy ]; then echo "cms is healthy"; return 0; fi
    sleep 5
  done
  echo "cms did not become healthy in time"; docker compose logs --tail 60 cms; return 1
}

case "$ACTION" in
  deploy)
    git fetch --quiet origin main
    if ! git merge --ff-only --quiet origin/main; then
      echo "The VPS checkout has local commits or edits and cannot fast-forward to origin/main:"; git status --short; exit 1
    fi
    echo "Now at $(git log --oneline -1)"
    docker compose up -d --build --remove-orphans
    wait_healthy
    docker image prune -f >/dev/null
    ;;
  seed)
    wait_healthy
    docker compose run --rm seed
    ;;
  reset)
    wait_healthy
    docker compose run --rm reset
    ;;
  status)
    git log --oneline -1
    docker compose ps --format '{{.Service}}\t{{.Status}}'
    df -h / | tail -1
    ;;
  logs)
    docker compose logs --tail 100 cms worker
    ;;
  *)
    echo "Unknown action '$ACTION'. Use deploy, seed, reset, status or logs."; exit 2
    ;;
esac
