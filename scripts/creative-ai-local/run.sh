#!/usr/bin/env bash
# Uji Creative AI ujung-ke-ujung di mesin lokal: Postgres sementara + PostgREST + Next.js production build.
# OpenAI diganti openai-mock.mjs (tanpa panggilan keluar/biaya). Tidak menyentuh Supabase mana pun.
# Butuh: PostgreSQL 15+, dan PostgREST (POSTGREST_BIN=/path/postgrest).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
: "${POSTGREST_BIN:?Isi POSTGREST_BIN dengan path binary PostgREST}"
export CAI_DIR="$(mktemp -d /tmp/cai.XXXXXX)"; chmod 755 "$CAI_DIR"
export CAI_JWT="$(node -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')"
pids=()
cleanup() { for p in "${pids[@]:-}"; do [ -n "$p" ] && kill "$p" 2>/dev/null || true; done; RLS_STOP=1 RLS_TMP="$CAI_DIR/pg" bash "$ROOT/scripts/test-rls.sh" >/dev/null 2>&1 || true; }
trap cleanup EXIT
RLS_KEEP=1 RLS_TMP="$CAI_DIR/pg" bash "$ROOT/scripts/test-rls.sh" > "$CAI_DIR/db.log" 2>&1 || { tail -20 "$CAI_DIR/db.log"; exit 1; }
psql -X -h "$CAI_DIR/pg" -p 54329 -U postgres -d postgres -v ON_ERROR_STOP=1 -q -f "$HERE/seed.sql" >/dev/null
cat > "$CAI_DIR/pgrst.conf" <<CONF
db-uri = "postgres://postgres@/postgres?host=$CAI_DIR/pg&port=54329"
db-schemas = "public"
db-anon-role = "anon"
jwt-secret = "$CAI_JWT"
server-port = 54331
db-pool = 20
CONF
"$POSTGREST_BIN" "$CAI_DIR/pgrst.conf" > "$CAI_DIR/pgrst.log" 2>&1 & pids+=($!)
node "$HERE/gateway.mjs" & pids+=($!)
sign() { (cd "$HERE" && node -e "import('./lib.mjs').then(m=>console.log(m.jwt({role:'$1'})))"); }
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY="$(sign anon)" SUPABASE_SERVICE_ROLE_KEY="$(sign service_role)" OPENAI_INTERNAL_API_KEY=local-mock
cd "$ROOT"; npx next build > "$CAI_DIR/build.log" 2>&1 || { tail -30 "$CAI_DIR/build.log"; exit 1; }
NODE_OPTIONS="--import $HERE/openai-mock.mjs" node node_modules/next/dist/bin/next start -p 3100 -H 127.0.0.1 > "$CAI_DIR/next.log" 2>&1 & pids+=($!)
for _ in $(seq 1 40); do curl -s -o /dev/null http://127.0.0.1:3100/login && break; sleep .5; done
node "$HERE/http-test.mjs"
[ -z "${CAI_UI:-}" ] || node "$HERE/ui-test.mjs"   # CAI_UI=1: uji browser (npx playwright install chromium, atau CHROME=/path)
[ -z "${CAI_HOLD:-}" ] || { echo "Server tetap jalan di http://127.0.0.1:3100 (Ctrl+C untuk berhenti)"; wait; }
