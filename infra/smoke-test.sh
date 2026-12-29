#!/usr/bin/env bash
# End-to-end check of a running stack (demo profile with SEED_DEMO=true).
#   infra/smoke-test.sh [base-url]        default http://localhost:8080
# Needs curl and node (for JSON). Exits non-zero on the first failed check.
set -uo pipefail
BASE="${1:-http://localhost:8080}"
BRAND="marcone-appliance-parts"
FAIL=0
ok()   { echo "  ok    $*"; }
bad()  { echo "  FAIL  $*"; FAIL=1; }
json() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const j=JSON.parse(s);console.log(($1)??'')}catch(e){console.log('')}})"; }

echo "== waiting for the API"
for i in $(seq 1 90); do
  n=$(curl -fsS "$BASE/api/brands" 2>/dev/null | json 'j.data.length')
  [ -n "$n" ] && break; sleep 5
done
[ "${n:-0}" -ge 4 ] && ok "brands: $n" || bad "expected 4 brands, got '${n:-none}'"

echo "== brand page data"
b=$(curl -fsS "$BASE/api/brands/$BRAND" | json 'j.data.slug + " countries=" + j.data.countries.length + " attrs=" + j.data.attributes.length')
[[ "$b" == "$BRAND countries="* ]] && ok "$b" || bad "brand $BRAND: '$b'"
curl -fsS "$BASE/api/brands/marcone-plumbing" | json 'j.data.slug' | grep -q marcone-plumbing && ok "plumbing brand present" || bad "plumbing brand missing"

echo "== seeded assets (Appliance Parts)"
for i in $(seq 1 60); do
  total=$(curl -fsS "$BASE/api/brands/$BRAND/assets" | json 'j.meta.total')
  [ "${total:-0}" -ge 10 ] && break; sleep 5
done
[ "${total:-0}" -ge 10 ] && ok "assets (active + archived): $total" || bad "expected >= 10 seeded assets, got '${total:-0}'"

echo "== PDF processing (worker)"
SLUG="2026-install-flyer"
for i in $(seq 1 90); do
  pc=$(curl -fsS "$BASE/api/brands/$BRAND/assets/$SLUG/pages" | json 'j.data.pageCount')
  [ "${pc:-0}" -ge 1 ] && break; sleep 5
done
[ "${pc:-0}" -ge 1 ] && ok "$SLUG pages rendered: $pc" || bad "$SLUG not processed after 7.5 minutes"
img=$(curl -fsS "$BASE/api/brands/$BRAND/assets/$SLUG/pages" | json 'j.data.pages[0].src')
[ -n "$img" ] && curl -fsI "$img" >/dev/null && ok "page 1 image reachable" || bad "page image not reachable: $img"

echo "== search (page text + exact part number)"
t=$(curl -fsS "$BASE/api/brands/$BRAND/search?q=install" | json 'j.meta.total')
[ "${t:-0}" -ge 1 ] && ok "search 'install': $t result(s)" || bad "search 'install' returned nothing"
h=$(curl -fsS "$BASE/api/brands/$BRAND/search?q=111032" | json 'j.data.length + " result(s), first hit page " + (j.data[0] && j.data[0].hits ? j.data[0].hits[0].page : "n/a")')
echo "  info  part number 111032 (R600a flyer): $h"

echo "== verticals, vendors and a file with a vendor and a brand"
c=$(curl -fsS "$BASE/api/categories" | json 'j.data.length')
[ "${c:-0}" -ge 2 ] && ok "verticals: $c" || bad "expected 2 verticals, got '${c:-0}'"
v=$(curl -fsS "$BASE/api/vendors" | json 'j.data.map(x=>x.slug).join(",")')
echo "  info  vendors: ${v:-none}"
for i in $(seq 1 30); do
  pt=$(curl -fsS "$BASE/api/categories/plumbing/assets" | json 'j.meta.total')
  [ "${pt:-0}" -ge 3 ] && break; sleep 5
done
[ "${pt:-0}" -ge 3 ] && ok "plumbing vertical lists $pt files across its brands and vendors" || bad "plumbing vertical: expected >= 3 files, got '${pt:-0}'"
gt=$(curl -fsS "$BASE/api/vendors/ge-plumbing/assets" | json 'j.meta.total')
[ "${gt:-0}" -ge 1 ] && ok "vendor page (GE Plumbing): $gt file(s)" || bad "vendor GE Plumbing has no files"
ga=$(curl -fsS "$BASE/api/assets/2026-ge-electric-water-heater-product-guide" | json 'j.data.vendors.map(x=>x.name).join(",") + " brands=" + j.data.brands.map(x=>x.slug).join(",")')
[[ "$ga" == "GE Plumbing brands=marcone-plumbing" ]] && ok "the GE guide shows under its vendor and Marcone Plumbing" || bad "the GE guide looks wrong: '$ga'"

sb=$(curl -fsS "$BASE/api/assets/plumbmaster-facility-brochure" | json 'j.data.brands.map(x=>x.slug).sort().join(",")')
[[ "$sb" == "marcone-plumbing,plumbmaster,wolverine-brass" ]] && ok "the Plumbmaster brochure shows under all three brands" || bad "Plumbmaster brochure brands: '$sb'"

echo "== departments and tags"
dp=$(curl -fsS "$BASE/api/brands/$BRAND/assets" | json 'j.meta.facets.departments.map(x=>x.value).join(",")')
[[ ",$dp," == *",Branch,"* ]] && ok "departments: $dp" || bad "expected the Branch department, got '${dp:-none}'"

echo "== product phrases from the PDFs (keywords)"
kw=$(curl -fsS "$BASE/api/vendors/ge-plumbing/search?q=water%20heater" | json 'j.meta.total')
[ "${kw:-0}" -ge 1 ] && ok "search 'water heater' on the vendor page: $kw result(s)" || bad "keyword search found nothing"

echo "== admin access (test@ sees everything, Ryan only Appliance)"
login() { curl -s -X POST "$BASE/admin/login" -H 'content-type: application/json' -d "{\"email\":\"$1\",\"password\":\"${SEED_ADMIN_PASSWORD:-Password123}\"}" | json 'j.data.token ?? j.data.accessToken'; }
admin() { curl -s -H "authorization: Bearer $1" "$BASE/content-manager/collection-types/$2"; }
TA=$(login test@msupply.com); TR=$(login ryan.peterson@marcone.com)
br=$(admin "$TR" "api::brand.brand?pageSize=100" | json 'j.results.map(x=>x.slug).join(",")')
[ "$br" = "$BRAND" ] && ok "Ryan sees one brand: $br" || bad "Ryan should see only $BRAND, got '${br:-nothing}'"
own=$(admin "$TR" "api::asset.asset?pageSize=100" | json 'j.results.map(x=>x.slug+"="+x.documentId).join(" ")')
[[ "$own" == *"$SLUG="* && "$own" != *plumbmaster* && "$own" != *water-heater* ]] && ok "Ryan sees only Appliance files" || bad "Ryan's files look wrong: '$own'"
doc() { tr ' ' '\n' | sed -n "s/^$1=//p"; }
o=$(admin "$TR" "api::asset.asset/$(echo "$own" | doc "$SLUG")" | json 'j.data.slug')
[ "$o" = "$SLUG" ] && ok "Ryan can open an Appliance file" || bad "Ryan cannot open $SLUG"
all=$(admin "$TA" "api::asset.asset?pageSize=100" | json 'j.results.map(x=>x.slug+"="+x.documentId).join(" ")')
p=$(admin "$TR" "api::asset.asset/$(echo "$all" | doc plumbmaster-facility-brochure)" | json 'j.error.status')
[ "$p" = 403 ] && ok "Ryan cannot open a Plumbing file" || bad "a Plumbing file should be refused for Ryan, got '${p:-opened}'"
ga="$(admin "$TA" "api::brand-access.brand-access" | json 'j.pagination.total')/$(admin "$TR" "api::brand-access.brand-access" | json 'j.error.status')"
[[ "$ga" == [1-9]*/403 ]] && ok "only the admin can open Brand access" || bad "Brand access (admin/Ryan): '$ga'"

echo "== not-found and brand isolation"
code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/api/brands/marcone-plumbing/assets/$SLUG")
[ "$code" = "404" ] && ok "an Appliance Parts asset is not served under Plumbing (404)" || bad "expected 404 under plumbing, got $code"

echo
[ "$FAIL" = 0 ] && echo "SMOKE TEST PASSED" || { echo "SMOKE TEST FAILED"; exit 1; }
