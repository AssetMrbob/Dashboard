# Layanan AI terpusat (server-only)

Dipakai Deep Insight sekarang; disiapkan untuk Meeting AI dan fitur AI berikutnya.
Branch asal: `claude/openai-deep-insight-prod` (Claude Code, 13 Des 2026).

## Komponen

| Lapisan | Lokasi | Isi |
|---|---|---|
| Credential | `src/lib/insight-credentials.ts` | `resolveInternalInsightKey()` — `OPENAI_INTERNAL_API_KEY`, fallback legacy `OPENAI_API_KEY`; tidak pernah memakai `OPENAI_PUBLIC_API_KEY`. |
| Klien OpenAI | `src/lib/ai/openai.ts` | `callResponses(body)` ke Responses API, `store:false`, timeout 45 dtk, **tanpa retry otomatis**. Error dipetakan ke kode aman: `insufficient_credit`, `rate_limit`, `timeout`, `auth`, `provider_error`, `incomplete`, `invalid_output`, `network`, `not_configured`. |
| Orkestrasi | `src/lib/ai/service.ts` | `runAiJson(db, {feature, scopeKey, hashParts, model, estimatedUsd, body, validate})` → begin (DB) → OpenAI → finish (DB). `aiAllowedScope()`, `aiErrorMessage()`, `aiRequestHash()`. |
| Database | `supabase/migrations/20261213083540_ai_core_usage_cache.sql` | `ai_settings`, `ai_usage_events`, `ai_response_cache`; RPC `ai_allowed_scope`, `ai_begin`, `ai_finish`, `ai_settings_update`, `ai_usage_summary`. |
| Fitur | `src/lib/ai/deep-insight.ts` | Prompt, schema output, validasi, scope Deep Insight. |
| Monitoring | `/preview-dashboard/ai-usage` | SPV saja: biaya estimasi, request berbayar, cache, per user/role/tim/fitur, pengaturan. |

## Kontrak `runAiJson`

- `db` = Supabase client dengan sesi pengguna (JWT pemanggil). RPC memakai `auth.uid()`; **tidak perlu service role key**.
- `scopeKey` wajib berasal dari `aiAllowedScope(db, feature)`; `ai_begin` menolak (`forbidden`) bila berbeda dari scope yang dihitung database.
- `hashParts` = semua input yang menentukan hasil (data, periode, versi prompt). Hash = sha256 dari fitur+scope+model+hashParts. Cache hanya dipakai bila **scope dan hash identik**, sehingga hasil tidak pernah berpindah antar tim/scope.
- `validate` dipanggil untuk hasil baru **dan** hasil cache. `null` = tidak valid (tidak di-cache).
- Return: `{ok:true,data,model,cached}` atau `{ok:false,error,detail?}`. Tampilkan pesan lewat `aiErrorMessage()`.

## Penjaga biaya (di `ai_begin`, atomik per fitur+bulan WIB)

1. Saklar `ai_settings.enabled` (fitur dan `global`) + env `AI_FEATURES_ENABLED=0`.
2. Cache bersama (status `cached`, tanpa biaya, tetap tercatat sebagai `cache_hit`).
3. Request ganda: hash sama sedang `pending` < 2 menit → `in_progress`.
4. Rate limit per user: `user_hourly_limit`, `user_daily_limit`.
5. Kuota bulanan `monthly_request_cap` dan anggaran `monthly_budget_usd` (fitur dan global). Biaya = max(reservasi, biaya token). Tidak ada refund untuk error/timeout.
6. Reservasi `pending` → `ai_finish` mencatat token, biaya, status, dan cache.

Anggaran aplikasi **bukan** batas tagihan OpenAI. Batas keras tetap diatur di dashboard OpenAI (usage limits).

Default saat migration: `global` tanpa anggaran USD (menunggu keputusan owner); `deep_insight` 100 request berbayar/bulan (batas uji lokal yang sudah disetujui), 6/jam dan 20/hari per user, cache 7 hari.

## Akses Deep Insight (keputusan owner 13 Des 2026)

| Role | Scope | Catatan |
|---|---|---|
| SPV (`super_admin`) | `division` | Seluruh data divisi sesuai permission existing. |
| Leader tim Sosmed | `team:<team_id>` | Data akun sosial tim Sosmed (tim yang dipimpinnya). |
| Leader Marketing | ditolak | Halaman Social Performance memang bukan permission existing tim Marketing; tidak diperluas. |
| Staff | ditolak | Tetap Smart Insight. |
| Akun QA-only / nonaktif | ditolak | |

Role dan tim dibaca dari `profiles`/`teams` di database; tidak ada nama orang yang di-hardcode.

## Integrasi untuk Meeting AI (Codex, PR #123)

Tanpa mengubah file Meeting AI di PR ini. Saat PR #123 dilanjutkan:

1. Tambah cabang `meeting_ai` di `public.ai_allowed_scope` lewat migration baru (mis. scope `meeting:<meeting_id>` setelah `can_view_meeting`/`can_edit_meeting`), dan baris `ai_settings('meeting_ai', …)`. Batas $5 untuk uji Meeting AI hanya dipasang bila owner mengonfirmasi.
2. Ganti `call()` di `src/lib/meeting-ai/openai.ts` dengan `callResponses()` (teks) dan pertahankan pemanggilan transkripsi sendiri sampai `openai.ts` punya helper audio; catat pemakaian transkripsi lewat `ai_begin/ai_finish` dengan `estimatedUsd` per menit audio.
3. PR #123 menghapus `meeting_ai_usage`/`meeting_ai_reservations` dari migration yang belum diterapkan dan memperluas ledger `ai_usage_events` lewat migration additive `20261214010500_meeting_ai_shared_ledger.sql`.
4. Retry otomatis di Meeting AI sebaiknya tidak dipakai untuk request berbayar kecuali idempotensi provider terjamin.

## Environment (nama saja)

`OPENAI_INTERNAL_API_KEY` (Sensitive, Production + Preview), opsional `AI_FEATURES_ENABLED`, `AI_DEEP_INSIGHT_MODEL`, `AI_PRICE_INPUT_USD_PER_MTOK`, `AI_PRICE_OUTPUT_USD_PER_MTOK`. Jangan isi `OPENAI_PUBLIC_API_KEY` dengan key yang sama.

## Batasan yang diketahui

- Metrik untuk Deep Insight dikirim dari halaman (agregat yang sudah dihitung sistem) lalu divalidasi ketat oleh schema; server belum menghitung ulang metrik dari database. Akibatnya pengguna yang berwenang dapat mengirim angka lain, tetapi hanya untuk scope miliknya, dibatasi kuota, dan tidak dapat membaca data scope lain.
- Pengguna berwenang secara teori dapat memanggil `ai_finish` sendiri untuk reservasi miliknya; hasil itu hanya masuk cache scope miliknya dan tetap divalidasi schema saat dibaca.
