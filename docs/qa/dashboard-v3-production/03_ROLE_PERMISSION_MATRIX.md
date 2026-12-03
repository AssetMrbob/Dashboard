# Role permission matrix

`?` means **not verified**; it does not mean denied. `V` means a view was observed. Create/edit/delete/approve/assign/export are not verified for any role.

| Role | Overview | Public request | Other modules | API/RPC/RLS impersonation |
|---|---|---|---|---|
| Anonymous | Redirect observed | V, empty submit validation | ? | ? |
| SPV | V, timeline bug B001, team detail crash B003 | ? | Read-only views in functional matrix | ? |
| Leader Marketing | V, timeline bug B001 | ? | To-do and Target KPI selectors showed only Marketing; Team Report Sosmed tab disabled | ? |
| Leader Sosmed | V, timeline bug B001, insight crash B005 | ? | To-do and Target KPI selectors showed only Sosmed; Team Report Marketing tab disabled; member KPI fixture leak B004 | ? |
| Staff Marketing | V, personal Marketing KPI indicators | ? | Personal To-do and Daily Report form loaded; no submission | ? |
| Staff Sosmed | V, personal Sosmed KPI indicators | ? | Personal Daily Report form loaded; no submission | ? |

Production metadata shows RLS enabled on every inspected `public` table, but that alone does not prove role isolation. Local RLS test runner passed. The observed Leader UI scope is only a UI check; direct URL, API, and object-ID probes remain unverified. Production mutations require disposable records or staging.

3 Dec update: Staff Marketing (Alin) — Daily Report create/persist PASS; Leader/SPV dashboards denied (UI gate); Team Report Sosmed tab disabled. Leader Sosmed — To-do CRUD PASS. Leader Marketing — public Request create PASS; cross-user KPI URL ignored. Update/approve/assign/export and API-level checks remain unverified.
Staff Sosmed (Cindy), prod `e3c97b2`: `kpi-v3?u=<Alin id>` shows only own KPI (isolation PASS); `kpi-management-v3` redirects to own KPI; `leader-v3` and `spv-live` show access-denied page; nav menu has no Leader/SPV entries. To-do create/edit passed earlier (Codex).

## RLS-level test, Staff Marketing (Alin) JWT, 2026-12-03
Metode: transaksi `set local role authenticated` + `request.jwt.claims` sub=Alin, semua di-rollback (tidak ada perubahan; counts utuh).
| Aksi | Hasil | Status |
|---|---|---|
| UPDATE kpi_indicators (semua baris) | 0 baris | PASS |
| UPDATE todos milik user lain | 0 baris | PASS |
| UPDATE marketing_requests (semua) | 0 baris | PASS |
| DELETE social_posts | permission denied | PASS |
| UPDATE kpi_realisasi -> valid (semua) | 0 baris | PASS |
| SELECT notifications user lain | 0 baris | PASS |
| UPDATE profiles user lain | 0 baris | PASS |
| DELETE audit_log | 0 baris | PASS |
Catatan: UI gate Staff untuk leader-v3/spv-live didukung RLS untuk tabel di atas. Belum diuji: Leader lintas tim, anon (tanpa login).

## RLS-level test, anon dan Leader Sosmed (Dewi), 2026-12-03 (semua di-rollback)
| Aksi | Hasil | Status |
|---|---|---|
| anon SELECT marketing_requests | permission denied | PASS |
| anon SELECT creative_push_devices | permission denied | PASS |
| anon SELECT kpi_indicators / profiles / notifications | 0 baris | PASS |
| anon UPDATE todos | 0 baris | PASS |
| Dewi UPDATE todos Alin (tim Marketing) | 0 baris | PASS |
| Dewi validate kpi_realisasi Alin | 0 baris | PASS |
| Dewi UPDATE kpi_indicators | 152 baris, seluruhnya tim Sosmed (180 total Sosmed; tidak ada baris Marketing) | PASS (scope tim) |
| Dewi SELECT notifications user lain | 0 | PASS |
| Dewi DELETE marketing_requests | 0 | PASS |
| Dewi UPDATE profiles user lain | 0 | PASS |
Catatan: 152 dari 180 indikator Sosmed bisa ditulis Dewi (28 sisanya mungkin milik leader sendiri/status tertentu); tidak ada kebocoran lintas tim.
Counts setelah semua tes: marketing_requests 125, kpi_indicators 348, social_posts 45, notifications 87, todos 2, kpi_realisasi 0.
