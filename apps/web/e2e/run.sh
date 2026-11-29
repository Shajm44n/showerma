#!/usr/bin/env bash
# Runs FitEat's phone (Pixel 7) end-to-end suites against a local dev server with stand-in
# Swiggy Food / Instamart MCP servers and the sample ("mock") AI. Needs a local Postgres in
# DATABASE_URL (e.g. `npx prisma dev`), migrations applied, and Playwright with Chromium.
#   apps/web$ ./e2e/run.sh            # all suites
#   apps/web$ ./e2e/run.sh voice edit # some suites
set -u
cd "$(dirname "$0")/.."
export E2E_OUT="${E2E_OUT:-$PWD/e2e/out}"
mkdir -p "$E2E_OUT"
SUITES=("$@"); [ ${#SUITES[@]} -eq 0 ] && SUITES=(features cook instamart voice edit dates ask admin)

node e2e/fake-swiggy.mjs "$E2E_OUT/swiggy-calls.log" > "$E2E_OUT/fake-swiggy.out" 2>&1 & SW=$!
APP=""
# mode "swiggy": Swiggy features on, pointed at the stand-ins; mode "prod": Swiggy off (as before approval).
start_app() {
  # npx starts next as a child process, so stop it by name; wait until the port is free.
  pkill -f "next dev -p 3100" 2>/dev/null
  while curl -s -o /dev/null http://localhost:3100/login; do sleep 1; done
  if [ "$1" = swiggy ]; then
    DATABASE_POOL_MAX=1 SIGNUP_CODE=invite123 FITEAT_AI=mock DELIVERY_MCP_AUTH=none LAB_BOOKING_URL=https://example.com/book \
      SWIGGY_FOOD_MCP_URL=http://localhost:4020/mcp SWIGGY_INSTAMART_MCP_URL=http://localhost:4030/mcp \
      npx next dev -p 3100 > "$E2E_OUT/server.log" 2>&1 & APP=$!
  else
    DATABASE_POOL_MAX=1 SIGNUP_CODE=invite123 FITEAT_AI=mock npx next dev -p 3100 > "$E2E_OUT/server.log" 2>&1 & APP=$!
  fi
  MODE=$1
  until curl -s -o /dev/null http://localhost:3100/login; do sleep 1; done
}
trap 'kill $SW ${IM:-} 2>/dev/null; pkill -f "next dev -p 3100"; pkill -f "next dev -p 3300"' EXIT
# The FitEat Admin app on :3300, reading the same database (admin suite only).
start_admin() {
  pkill -f "next dev -p 3300" 2>/dev/null
  DB=$(grep -E '^DATABASE_URL=' .env | head -1 | cut -d= -f2- | tr -d '"')
  (cd ../admin && DATABASE_URL="$DB" ADMIN_EMAILS=admin-e2e@example.com ADMIN_SECRET=e2e-admin-secret-0123456789abcdefghij \
    npx next dev -p 3300 > "$E2E_OUT/admin-server.log" 2>&1 &)
  until curl -s -o /dev/null http://localhost:3300/login; do sleep 1; done
}
MODE=""

fail=0
for s in "${SUITES[@]}"; do
  # A fresh Instamart stand-in per suite (it keeps a cart in memory).
  [ -n "${IM:-}" ] && kill "$IM" 2>/dev/null; sleep 1
  : > "$E2E_OUT/instamart-calls.log"
  node e2e/fake-instamart.mjs "$E2E_OUT/instamart-calls.log" > "$E2E_OUT/fake-instamart.out" 2>&1 & IM=$!
  sleep 1
  want=swiggy; [ "$s" = dates ] && want=prod
  [ "$MODE" != "$want" ] && start_app "$want"
  [ "$s" = admin ] && start_admin
  echo "== $s"
  node "e2e/$s.cjs" | tee "$E2E_OUT/$s.txt" | grep -E "FAIL|passed" || fail=1
  grep -q "^FAIL" "$E2E_OUT/$s.txt" && fail=1
done
exit $fail
