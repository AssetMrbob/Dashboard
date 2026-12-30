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
# RLS_TMP/RLS_KEEP/RLS_STOP: dipakai scripts/creative-ai-local/run.sh agar cluster sementara bisa diuji lewat HTTP.
if [ -n "${RLS_TMP:-}" ]; then TMP="$RLS_TMP"; mkdir -p "$TMP"; else TMP="$(mktemp -d /tmp/mrbob-rls.XXXXXX)"; fi
cleanup() {
  if [ -f "$TMP/data/postmaster.pid" ]; then
    if ! run_pg "$PGBIN/pg_ctl" -D "$TMP/data" -m immediate -w stop >/dev/null 2>&1; then
      echo "Could not stop temporary cluster; retained $TMP for inspection." >&2; return 1
    fi
  fi
  rm -rf -- "$TMP"
}
if [ -n "${RLS_STOP:-}" ]; then cleanup; exit 0; fi
[ -n "${RLS_KEEP:-}" ] || trap cleanup EXIT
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
  # Test legacy QC broadcast cleanup before applying the recorded migration.
  [ "$(basename "$f")" = "20261211080725_qc_notification_recipients.sql" ] && continue
  [ "$(basename "$f")" = "20261214011807_meeting_ai.sql" ] && continue
  [ "$(basename "$f")" = "20261214011814_meeting_ai_shared_ledger.sql" ] && continue
  [ "$(basename "$f")" = "20261215013701_meeting_ai_normalized_transcript.sql" ] && continue
  [ "$(basename "$f")" = "20261215031751_marketing_calendar_plans.sql" ] && continue
  # Credit balance policies require the QA-only profile flag loaded below.
  [ "$(basename "$f")" = "20261215035808_ai_credit_balance.sql" ] && continue
  [ "$(basename "$f")" = "20261215041224_ai_admin_usage_reliability.sql" ] && continue
  # Creative AI depends on the QA-only flag and the shared AI ledger loaded below.
  [ "$(basename "$f")" = "20261215082523_creative_ai.sql" ] && continue
  [ "$(basename "$f")" = "20261215085910_dashboard_realtime_invalidation.sql" ] && continue
  # Requires ad_scripts and ad_script_comments from v3_final_collaboration.
  [ "$(basename "$f")" = "20261217011957_manual_page_refresh.sql" ] && continue
  [ "$(basename "$f")" = "20261217020114_move_project_specifications_to_document.sql" ] && continue
  # Foto komentar memerlukan ad_script_comments dari v3_final_collaboration.
  [ "$(basename "$f")" = "20261228074500_komentar_naskah_foto.sql" ] && continue
  # Notifikasi revisi sekali memerlukan script_revision_private dari draft pelacakan revisi.
  [ "$(basename "$f")" = "20261229030500_notif_revisi_naskah_sekali.sql" ] && continue
  # Komentar QC memerlukan guard foto dan qc_activity_private; revisi susulan memakai qc_can_review dari sana.
  [ "$(basename "$f")" = "20261229102000_qc_revisi_susulan.sql" ] && continue
  [ "$(basename "$f")" = "20261229021500_qc_komentar.sql" ] && continue
  [ "$(basename "$f")" = "20261218063144_qc_delete_pending_with_r2.sql" ] && continue
  # Apply collaboration after baseline tests to preserve its column-level grants.
  [ "$(basename "$f")" = "20261203075801_v3_final_collaboration.sql" ] && continue
  # Apply these only after the existing draft dependencies, below.
  [[ "$(basename "$f")" =~ ^(20261210160[012]00_qa_|20261211070633_todo_future_output_guard|20261211072150_todo_skip_new_manual_approval|20261224020500_todo_link_sama_judul_beda) ]] && continue
  # Bobot request memerlukan skema KPI fase 2 dari draft di bawah.
  [ "$(basename "$f")" = "20261222031200_kpi_request_todo_weight.sql" ] && continue
  # Migrasi recovery dan migrasi yang merujuk ad_scripts bergantung pada v3_final; dipasang setelahnya (lihat bawah).
  [[ "$(basename "$f")" =~ _(project_assign_notify|request_tracking_email|public_booking_delete_restore|script_shares|script_share_public_access|konten_read_referenced|ad_scripts_pic|request_docs|youtube_marketing|script_mentions|script_inline_mentions|project_mentions)\.sql$ ]] && continue
  echo "migrasi: $(basename "$f")"
  psql_local -f "$f"
done
# Hak akses default Supabase untuk role authenticated
psql_local -c "grant usage on schema public to authenticated; grant all on all tables in schema public to authenticated; grant all on all sequences in schema public to authenticated;"
psql_local -f "$ROOT/supabase/tests/rls_test.sql"

# QC recipient routing and narrowly scoped cleanup (disposable database only).
psql_local -f "$ROOT/supabase/tests/qc_notification_recipients_test.sql"
psql_local -f "$ROOT/supabase/migrations/20261211080725_qc_notification_recipients.sql"

# Booking assertions run against the official migration already applied above.
psql_local -f "$ROOT/supabase/tests/booking_candidate_test.sql"

# Real simultaneous transactions. The first connection holds the slot while the
# second tries to reserve the same device, using different synthetic accounts.
cat > "$TMP/booking-a.sql" <<'SQL'
select test.login('Mario');
set role authenticated;
begin;
select public.save_take_booking(null,null,'QA','QA concurrent A',((public.today_wib()+5)::text||'T09:00:00+07:00')::timestamptz,((public.today_wib()+5)::text||'T10:00:00+07:00')::timestamptz,array['iphone-15'],array[test.uid('Mario')],'booked');
select pg_sleep(5) /* booking_qa_hold */;
commit;
SQL
cat > "$TMP/booking-b.sql" <<'SQL'
\set VERBOSITY verbose
select test.login('Reni');
set role authenticated;
select public.save_take_booking(null,null,'QA','QA concurrent B',((public.today_wib()+5)::text||'T09:30:00+07:00')::timestamptz,((public.today_wib()+5)::text||'T10:30:00+07:00')::timestamptz,array['iphone-15'],array[test.uid('Reni')],'booked');
SQL
psql_local -f "$TMP/booking-a.sql" > "$TMP/booking-a.log" 2>&1 &
booking_pid=$!
ready=0
for attempt in $(seq 1 40); do
  if [ "$(psql_local -At -c "select count(*) from pg_stat_activity where pid<>pg_backend_pid() and wait_event='PgSleep' and query like '%booking_qa_hold%'")" = "1" ]; then ready=1; break; fi
  sleep 0.1
done
if [ "$ready" != "1" ]; then wait "$booking_pid" || true; cat "$TMP/booking-a.log"; echo "Concurrent QA did not reach the barrier" >&2; exit 1; fi
rc=0
psql_local -f "$TMP/booking-b.sql" > "$TMP/booking-b.log" 2>&1 || rc=$?
wait "$booking_pid" || { cat "$TMP/booking-a.log"; exit 1; }
if [ "$rc" = "0" ] || ! grep -q '23P01' "$TMP/booking-b.log"; then cat "$TMP/booking-b.log"; echo "Concurrent collision was not correctly rejected" >&2; exit 1; fi
[ "$(psql_local -At -c "select count(*) from public.take_bookings where purpose like 'QA concurrent %'")" = "1" ] || { echo "Concurrent persistence check failed"; exit 1; }
echo 'PASS: concurrent bookings — only one transaction committed; SQLSTATE 23P01 for overlapping device.'

# V3 final: only the disposable local cluster, never production.
psql_local -f "$ROOT/supabase/migrations/20261203075801_v3_final_collaboration.sql"
psql_local -f "$ROOT/supabase/tests/v3_collaboration_test.sql"
psql_local -f "$ROOT/supabase/tests/v3_shared_editor_test.sql"
echo "PASS: V3 collaboration and shared editor RLS."

# Recovery 8 Des dan perubahan yang bergantung pada ad_scripts: pasang berurutan setelah v3_final, lalu uji.
for f in "$ROOT"/supabase/migrations/*.sql; do
  [[ "$(basename "$f")" =~ _(project_assign_notify|request_tracking_email|public_booking_delete_restore|script_shares|script_share_public_access|konten_read_referenced|ad_scripts_pic|request_docs|youtube_marketing|script_mentions|script_inline_mentions|project_mentions)\.sql$ ]] || continue
  echo "migrasi: $(basename "$f")"
  psql_local -f "$f"
done
psql_local -f "$ROOT/supabase/tests/recovery_8des_test.sql"
echo "PASS: recovery 8 Des (notifikasi project, tracking email, hapus/pulihkan booking, bagikan naskah)."
psql_local -f "$ROOT/supabase/tests/youtube_marketing_test.sql"
echo "PASS: naskah YouTube untuk tim Marketing (RLS konten, komentar, bagikan, PIC)."
psql_local -f "$ROOT/supabase/tests/meta_ingest_test.sql"
psql_local -f "$ROOT/supabase/tests/meta_promote_test.sql"
echo "PASS: ingestion Meta (anon tanpa EXECUTE, akun ingestion khusus, secret, in_scope)."

# Request-only candidate: execute after existing tests without altering their expectations.
psql_local -f "$ROOT/supabase/drafts/request_project_single_source.sql"
psql_local -f "$ROOT/supabase/tests/request_project_single_source_test.sql"
echo "PASS: Request / Project single source candidate."

# Follow-up to P0: all-status deletion, retaining the previous regression suite.
psql_local -f "$ROOT/supabase/drafts/request_delete_all_statuses.sql"
psql_local -f "$ROOT/supabase/tests/request_delete_all_statuses_test.sql"
echo "PASS: Request deletion in all statuses."

# Personal Notion category preferences; no existing data is removed.
psql_local -f "$ROOT/supabase/drafts/todo_category_options.sql"
psql_local -f "$ROOT/supabase/tests/todo_category_options_test.sql"

# Work link metadata: existing rows are retained and legacy KPI periods unchanged.
psql_local -f "$ROOT/supabase/drafts/todo_work_links.sql"

# QC review -> Naskah status and revision count, in the same transaction.
psql_local -f "$ROOT/supabase/drafts/qc_naskah_single_source.sql"
psql_local -f "$ROOT/supabase/tests/qc_naskah_single_source_test.sql"

# Shared IG fallback target, active/future periods only.
psql_local -f "$ROOT/supabase/drafts/kpi_shared_ig_target.sql"

# Scoped personal category management. Existing owner-only tests remain intact.
psql_local -f "$ROOT/supabase/drafts/todo_category_scope.sql"
psql_local -f "$ROOT/supabase/tests/todo_category_scope_test.sql"

# Script revision tracking and direct reviewer approval, tested in disposable database only.
psql_local -f "$ROOT/supabase/drafts/script_revision_tracking.sql"
psql_local -f "$ROOT/supabase/tests/script_revision_tracking_test.sql"
psql_local -f "$ROOT/supabase/migrations/20261229030500_notif_revisi_naskah_sekali.sql"
psql_local -f "$ROOT/supabase/tests/script_revision_tracking_test.sql"
psql_local -f "$ROOT/supabase/tests/notif_revisi_naskah_test.sql"
echo "PASS: notifikasi revisi naskah sekali."

# Foto di komentar naskah: kepemilikan file dan akses baca.
psql_local -f "$ROOT/supabase/migrations/20261228074500_komentar_naskah_foto.sql"
psql_local -f "$ROOT/supabase/tests/komentar_naskah_foto_test.sql"
echo "PASS: foto komentar naskah."

# QC activity, contextual notification links and immutable submission snapshots.
psql_local -f "$ROOT/supabase/drafts/qc_activity_context_history.sql"
psql_local -f "$ROOT/supabase/tests/qc_activity_context_history_test.sql"

# Candidate: canonical project task tree progress and editor task blocks.
psql_local -f "$ROOT/supabase/drafts/editor_task_progress.sql"
psql_local -f "$ROOT/supabase/tests/editor_task_progress_test.sql"

# Linked winning creative candidate; test schema only on the disposable cluster.
psql_local -f "$ROOT/supabase/drafts/kpi_fresh_ads.sql"
psql_local -f "$ROOT/supabase/tests/kpi_fresh_ads_test.sql"
psql_local -f "$ROOT/supabase/drafts/kpi_campaigns.sql"
psql_local -f "$ROOT/supabase/tests/kpi_campaigns_test.sql"
psql_local -f "$ROOT/supabase/tests/kpi_phase2_definitions_test.sql"
psql_local -f "$ROOT/supabase/drafts/kpi_request_weights.sql"
psql_local -f "$ROOT/supabase/tests/kpi_request_weights_test.sql"
psql_local -f "$ROOT/supabase/drafts/kpi_ads_api_links.sql"
psql_local -f "$ROOT/supabase/drafts/kpi_winning_target_sync.sql"
psql_local -f "$ROOT/supabase/tests/kpi_winning_target_sync_test.sql"

# Shared versioned invalidation receipts; no raw data added to ranking scope.
psql_local -f "$ROOT/supabase/drafts/kpi_stale_validation.sql"
psql_local -f "$ROOT/supabase/tests/kpi_stale_validation_test.sql"

# To-do production source and prospective output guard.
psql_local -f "$ROOT/supabase/drafts/kpi_todo_production.sql"
psql_local -f "$ROOT/supabase/migrations/20261211070633_todo_future_output_guard.sql"
psql_local -f "$ROOT/supabase/tests/kpi_todo_production_test.sql"
psql_local -f "$ROOT/supabase/migrations/20261224020500_todo_link_sama_judul_beda.sql"
psql_local -f "$ROOT/supabase/tests/todo_link_sama_judul_beda_test.sql"
psql_local -f "$ROOT/supabase/migrations/20261222031200_kpi_request_todo_weight.sql"
psql_local -f "$ROOT/supabase/tests/kpi_request_todo_weight_test.sql"

# QA wrapper needs QC activity functions loaded by the draft above.
for f in "$ROOT"/supabase/migrations/20261210160[012]00_qa_*.sql; do
  psql_local -f "$f"
done

# Marketing Calendar depends on QA-only functions loaded above.
psql_local -f "$ROOT/supabase/migrations/20261215031751_marketing_calendar_plans.sql"

# QC is the review workspace; new To-do outputs no longer request manual ACC.
psql_local -f "$ROOT/supabase/migrations/20261211072150_todo_skip_new_manual_approval.sql"
psql_local -f "$ROOT/supabase/tests/todo_skip_new_manual_approval_test.sql"

# Meeting AI depends on the QA-only account guard loaded above.
psql_local -f "$ROOT/supabase/migrations/20261214011807_meeting_ai.sql"
psql_local -f "$ROOT/supabase/migrations/20261214011814_meeting_ai_shared_ledger.sql"
psql_local -f "$ROOT/supabase/migrations/20261215013701_meeting_ai_normalized_transcript.sql"
psql_local -f "$ROOT/supabase/tests/meeting_ai_test.sql"

# Credit snapshot depends on QA account isolation; preserve baseline RLS fixtures.
psql_local -f "$ROOT/supabase/migrations/20261215035808_ai_credit_balance.sql"
psql_local -f "$ROOT/supabase/tests/ai_credit_balance_test.sql"
echo "PASS: AI credit balance SPV-only RLS."

# Provider snapshot and nullable manual baseline depend on credit table.
psql_local -f "$ROOT/supabase/migrations/20261215041224_ai_admin_usage_reliability.sql"
psql_local -f "$ROOT/supabase/tests/ai_admin_usage_reliability_test.sql"

# Content Calendar atomic group movement: apply candidate only to disposable QA cluster.
psql_local -f "$ROOT/supabase/drafts/content_calendar_bulk_move.sql"
psql_local -f "$ROOT/supabase/tests/content_calendar_bulk_move_test.sql"

# Creative AI: private workspaces, atomic equal quota, monthly budget.
psql_local -f "$ROOT/supabase/migrations/20261215082523_creative_ai.sql"
psql_local -f "$ROOT/supabase/tests/creative_ai_test.sql"
bash "$ROOT/supabase/tests/creative_ai_concurrency.sh" "$PGBIN/psql" "$TMP"
echo "PASS: Creative AI isolation, quota, budget and concurrency."

# Realtime needs all module tables and the QA flag; test after earlier migrations.
psql_local -1 -f "$ROOT/supabase/migrations/20261215085910_dashboard_realtime_invalidation.sql"
psql_local -f "$ROOT/supabase/tests/dashboard_realtime_test.sql"
echo "PASS: dashboard realtime trigger, revision workflow, and private topic RLS."

# The manual refresh marker depends on V3 collaboration tables.
psql_local -1 -f "$ROOT/supabase/migrations/20261217011957_manual_page_refresh.sql"

# Production legacy technical_outputs column predates the source-controlled document migration.
# Reconstruct only the missing column on the disposable cluster, after collaboration schema.
psql_local -c "alter table public.projects add column if not exists technical_outputs jsonb default '[]'::jsonb"
psql_local -f "$ROOT/supabase/migrations/20261217020114_move_project_specifications_to_document.sql"

# Pending QC withdrawal: disposable-only candidate; verify owner/status/score protection.
psql_local -f "$ROOT/supabase/migrations/20261218063144_qc_delete_pending_with_r2.sql"
psql_local -f "$ROOT/supabase/tests/qc_delete_pending_test.sql"

# Role extension is applied only after verifying the original owner-only contract.
psql_local -f "$ROOT/supabase/drafts/qc_delete_pending_role_scope.sql"
psql_local -f "$ROOT/supabase/tests/qc_delete_pending_role_scope_test.sql"

# Komentar, foto, dan ACC per komentar di QC; anotasi serta skor tidak boleh berubah.
psql_local -f "$ROOT/supabase/migrations/20261229021500_qc_komentar.sql"
psql_local -f "$ROOT/supabase/tests/qc_komentar_test.sql"
echo "PASS: komentar QC."
psql_local -f "$ROOT/supabase/migrations/20261229102000_qc_revisi_susulan.sql"
psql_local -f "$ROOT/supabase/tests/qc_revisi_susulan_test.sql"
echo "PASS: revisi susulan QC."
