#!/usr/bin/env bash
# Menjalankan semua migrasi + uji RLS di Postgres lokal sementara.
# Butuh binary Postgres 15/16 (initdb, pg_ctl) di PATH atau /usr/lib/postgresql/*/bin.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="$(dirname "$(command -v initdb 2>/dev/null || ls -d /usr/lib/postgresql/*/bin/initdb | tail -1)")"
TMP="$(mktemp -d)"
AS=()
if [ "$(id -u)" = "0" ]; then chown postgres "$TMP"; AS=(runuser -u postgres --); fi
trap '"${AS[@]}" "$PGBIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"' EXIT
"${AS[@]}" "$PGBIN/initdb" -D "$TMP/data" -U postgres -A trust >/dev/null
"${AS[@]}" "$PGBIN/pg_ctl" -D "$TMP/data" -o "-k $TMP -p 54329 -c listen_addresses=''" -l "$TMP/log" -w start >/dev/null
cd "$ROOT"
PSQL=(psql -h "$TMP" -p 54329 -U postgres -d postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -f "$ROOT/supabase/tests/_local_stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "migrasi: $(basename "$f")"
  "${PSQL[@]}" -f "$f"
done
# Hak akses default Supabase untuk role authenticated
"${PSQL[@]}" -c "grant usage on schema public to authenticated; grant all on all tables in schema public to authenticated; grant all on all sequences in schema public to authenticated;"
"${PSQL[@]}" -f "$ROOT/supabase/tests/rls_test.sql"
