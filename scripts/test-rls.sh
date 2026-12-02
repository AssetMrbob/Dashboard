#!/usr/bin/env bash
# Menjalankan semua migrasi + uji RLS di Postgres lokal sementara (macOS/Linux).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
has_pg() { [ -x "$1/initdb" ] && [ -x "$1/pg_ctl" ] && [ -x "$1/psql" ]; }
if [ -z "${PGBIN:-}" ]; then
  PGBIN=""
  if command -v initdb >/dev/null 2>&1; then
    candidate="$(dirname "$(command -v initdb)")"
    if has_pg "$candidate"; then PGBIN="$candidate"; fi
  fi
  if [ -z "$PGBIN" ]; then
    for candidate in /opt/homebrew/opt/postgresql@16/bin /usr/local/opt/postgresql@16/bin /opt/homebrew/opt/postgresql@15/bin /usr/local/opt/postgresql@15/bin /usr/lib/postgresql/*/bin; do
      if has_pg "$candidate"; then PGBIN="$candidate"; fi
    done
  fi
fi
if [ -z "$PGBIN" ] || ! has_pg "$PGBIN"; then
  echo "PostgreSQL server/client binaries not found (initdb, pg_ctl, psql)." >&2
  echo 'macOS: brew install postgresql@16; then export PATH="$(brew --prefix postgresql@16)/bin:$PATH".' >&2
  echo "Linux: install postgresql; or set PGBIN to the full PostgreSQL bin directory." >&2
  exit 1
fi
PGBIN="$(cd "$PGBIN" && pwd)"
# Avoid empty-array expansion under Bash 3.2 + nounset on macOS.
run_pg() {
  if [ "$(id -u)" = "0" ]; then runuser -u postgres -- "$@"; else "$@"; fi
}
if [ "$(id -u)" = "0" ]; then
  if ! command -v runuser >/dev/null 2>&1 || ! id postgres >/dev/null 2>&1; then
    echo "Run as a non-root user or provide the Linux postgres account/runuser." >&2; exit 1
  fi
fi
# Short socket path for macOS; never use the existing PostgreSQL data directory.
TMP="$(mktemp -d /tmp/mrbob-rls.XXXXXX)"
cleanup() {
  if [ -f "$TMP/data/postmaster.pid" ]; then
    if ! run_pg "$PGBIN/pg_ctl" -D "$TMP/data" -m immediate -w stop >/dev/null 2>&1; then
      echo "Could not stop temporary cluster; retained $TMP for inspection." >&2; return 1
    fi
  fi
  rm -rf -- "$TMP"
}
trap cleanup EXIT
if [ "$(id -u)" = "0" ]; then chown postgres "$TMP"; fi
echo "RLS QA: $("$PGBIN/psql" --version); temporary local cluster only."
run_pg "$PGBIN/initdb" -D "$TMP/data" -U postgres -A trust >/dev/null
run_pg "$PGBIN/pg_ctl" -D "$TMP/data" -o "-k $TMP -p 54329 -c listen_addresses=''" -l "$TMP/log" -w start >/dev/null
cd "$ROOT"
# Ignore inherited libpq variables/services and psqlrc; connect only via the private socket.
psql_local() {
  env -i PATH="$PATH" LC_ALL=C "$PGBIN/psql" -X -w -h "$TMP" -p 54329 -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"
}
psql_local -f "$ROOT/supabase/tests/_local_stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "migrasi: $(basename "$f")"
  psql_local -f "$f"
done
# Hak akses default Supabase untuk role authenticated
psql_local -c "grant usage on schema public to authenticated; grant all on all tables in schema public to authenticated; grant all on all sequences in schema public to authenticated;"
psql_local -f "$ROOT/supabase/tests/rls_test.sql"

# Candidate is tested only in the disposable local cluster; not a production migration.
psql_local -f "$ROOT/supabase/drafts/v3-booking-notifications.sql"
psql_local -f "$ROOT/supabase/tests/booking_candidate_test.sql"
