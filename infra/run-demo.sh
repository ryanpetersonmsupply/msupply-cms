#!/usr/bin/env bash
# Optional wrapper around `docker compose up -d --build` that waits for the seed and prints the links (macOS or Linux, Docker running).
#   bash infra/run-demo.sh           start (builds the first time: a few minutes)
#   bash infra/run-demo.sh stop      stop, keep the data
#   bash infra/run-demo.sh reset     stop and delete all demo data (next start seeds again)
# Seeds the existing Marcone Appliance Parts assets automatically (SEED_DEMO defaults to true).
set -euo pipefail
cd "$(dirname "$0")/.."
COMPOSE=(docker compose)

command -v docker >/dev/null || { echo "Docker is not installed or not on PATH. Install Docker Desktop first."; exit 1; }
docker info >/dev/null 2>&1 || { echo "Docker is installed but not running. Start Docker Desktop and try again."; exit 1; }

case "${1:-start}" in
  stop)  "${COMPOSE[@]}" down; exit 0 ;;
  reset) "${COMPOSE[@]}" down -v; echo "Demo data removed."; exit 0 ;;
  start) ;;
  *) echo "usage: $0 [start|stop|reset]"; exit 1 ;;
esac

# .env is optional: compose has demo defaults for everything
[ -f .env ] && { set -a; . ./.env; set +a; }
PUBLIC_SITE_URL="${PUBLIC_SITE_URL:-http://localhost:8080}"
SEED_ADMIN_EMAIL="${SEED_ADMIN_EMAIL-test@msupply.com}"
SEED_ADMIN_PASSWORD="${SEED_ADMIN_PASSWORD-Password123}"

"${COMPOSE[@]}" up -d --build

echo "Waiting for the API (the first start takes a few minutes while images build and Strapi sets up)..."
for i in $(seq 1 120); do
  if curl -fsS "${PUBLIC_SITE_URL}/api/brands" >/dev/null 2>&1; then break; fi
  sleep 5
done

echo "Waiting for the seed to finish loading assets..."
for i in $(seq 1 60); do
  n=$(curl -fsS "${PUBLIC_SITE_URL}/api/brands/marcone-appliance-parts/assets?status=active,archived" 2>/dev/null | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).meta.total)}catch(e){console.log(0)}})" 2>/dev/null || echo 0)
  [ "${n:-0}" -ge 10 ] && break; sleep 5
done

cat <<EOF

Ready.
  Marcone Appliance Parts  ${PUBLIC_SITE_URL}/brand/marcone-appliance-parts   (${n:-0} assets seeded)
  Marcone Plumbing         ${PUBLIC_SITE_URL}/brand/marcone-plumbing           (the Plumbmaster facility brochure and the GE guide; its own PDFs go in seed/marcone-plumbing)
  Admin (Strapi)           ${PUBLIC_SITE_URL}/admin    login: ${SEED_ADMIN_EMAIL:-create the first admin on the page}  password: ${SEED_ADMIN_PASSWORD:-}
  File storage console     not exposed in the demo (files are served at ${PUBLIC_SITE_URL}/media/...)

PDF page images render in the background: open an asset in a minute or two to see the flip-through viewer.
Check everything:  bash infra/smoke-test.sh      Stop:  bash infra/run-demo.sh stop      Wipe:  bash infra/run-demo.sh reset
EOF
