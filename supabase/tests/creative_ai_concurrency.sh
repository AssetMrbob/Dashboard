#!/usr/bin/env bash
# Transaksi sungguhan yang berjalan bersamaan. Argumen: psql, folder socket cluster sementara.
set -euo pipefail
PSQL="$1"; SOCK="$2"
q() { env -i PATH="$PATH" LC_ALL=C "$PSQL" -X -w -h "$SOCK" -p 54329 -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
q -c "grant select on public.profiles, public.teams, public.ai_settings to service_role; update public.profiles set qa_only=false where nickname='Reni';" >/dev/null
reserve() { q -c "set role service_role" -c "select public.creative_ai_reserve((select id from public.profiles where nickname='$1'),gen_random_uuid(),null,'gpt-5.4-mini-2026-03-17','chat')->>'status'"; }
# 12 tab dari satu user: tepat satu reservasi.
for i in $(seq 1 12); do reserve Mario > "$SOCK/ca-$i" & done; wait
[ "$(cat "$SOCK"/ca-* | grep -c '^reserved$')" = 1 ] || { cat "$SOCK"/ca-*; echo "concurrency per user gagal" >&2; exit 1; }
# Anggaran hanya cukup untuk 2 reservasi (@~$0.0158): 6 user bersamaan, tepat 2 lolos.
q -c "delete from public.ai_usage_events where feature='creative_ai'; update public.ai_settings set monthly_budget_usd=0.035 where feature='creative_ai';" >/dev/null
rm -f "$SOCK"/ca-*; n=0
while read -r name; do n=$((n+1)); reserve "$name" > "$SOCK/ca-$n" & done < <(q -c "select nickname from public.profiles where active and not qa_only order by nickname limit 6"); wait
[ "$(cat "$SOCK"/ca-* | grep -c '^reserved$')" = 2 ] || { cat "$SOCK"/ca-*; echo "anggaran bersamaan gagal" >&2; exit 1; }
q -c "delete from public.ai_usage_events where feature='creative_ai'; delete from public.ai_creative_budget_alerts; update public.ai_settings set monthly_budget_usd=5 where feature='creative_ai';" >/dev/null
echo "PASS: 12 request serentak -> 1 reservasi; anggaran bersama tidak terlewati."
