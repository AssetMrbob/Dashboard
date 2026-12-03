# Protected data register

## Pre-change integrity snapshot (3 December 2026)

Read-only `count(*)` and ordered row JSON MD5, for comparison after any QA/deploy. Hashes are integrity sentinels, not backups. No row values or user IDs are exposed here.

| Table | Count | Snapshot MD5 |
|---|---:|---|
| `marketing_requests` | 125 | `d060eb390248990dcaf5e88dd82f58b0` |
| `kpi_indicators` | 348 | `56f4a35885174fb0400271db8941b96c` |
| `periods` | 4 | `2603a15ed20cd04fdeaef75ebe1ea31b` |
| `kpi_realisasi` | 0 | `d41d8cd98f00b204e9800998ecf8427e` |
| `social_posts` | 45 | `3b102041a10c54db405e7a0116098ae4` |
| `social_daily` | 30 | `e89f0daca66e0b2a99850425c0d9722b` |
| `social_audience` | 249 | `142905ca96b1a91b273075e5cec0c6a4` |
| `follower_metrics` | 24 | `d4cc81c6c98f63a7a969bf2653f5bc29` |

Snapshot: 3 December 2026, production read-only audit. **A** means never mutate existing rows during QC or reset. **B** means retain operational configuration. A table with mixed origins requires record-level classification.

| Data | Protection | Evidence and reason |
|---|---|---|
| 125 Marketing Requests | A | All imported from `sheet_2026`; received dates 5 Jan–25 Nov. Keep historical dates, attachments/URLs, PIC, external IDs and audit history. Insert/update triggers can notify or sync project status. |
| 45 Metricool social posts; 30 social daily; 249 audience; 24 API follower metrics | A | Imported/external history feeds analytics and KPI. Preserve platform, post keys, metrics, thumbnails, growth and retention fields. |
| 2 Ads creative snapshots | A | Imported snapshots; preserve source rows until ownership and import provenance are confirmed. |
| 777 audit entries | A | Historical change evidence. |
| 11 Auth users and identities; 11 profiles; 2 teams | B | Live accounts and role/team mapping; profile deletion can cascade to many operational records. Do not use real member accounts as disposable QA identities. |
| 4 periods, 348 KPI indicators, 11 output types | B | KPI configuration and formula inputs; period deletion cascades targets and realisasi. |
| `konten` and `uploads` buckets | B | Bucket settings and storage RLS must remain. `storage.objects` currently has 0 rows, but record URL references need separate review. |
| 4 Vault secrets, 3 cron jobs, 30 app migration records | B | Integration credentials/schedules/schema history. Secret values were not read; never reset these. |
| 360 outbound HTTP response logs, 423 cron run records | A | Historical evidence of external effects; protect pending source review. |
| 1 push device, 1 push job, 87 notifications | B / REVIEW | Push dispatch runs every minute. Existing notifications can be user-facing or historical; do not erase by table name. |
| 4 QC items and 5 rounds, 2 todos | REVIEW | Existing authorship and dependencies are not classified at record level. Protect until owner classification. |

Foreign keys alone do not capture side effects: Marketing Request, To-do, KPI, QC, content, project and notification triggers may create notifications, push jobs, synced projects, audit rows or derived work. No production QA mutation should start until recipients and external effects are isolated for the selected record and role.

## Baseline checksum sebelum batch final (3 Des 2026 22:15 WIB)
Metode: `md5(string_agg(row::text,'|' order by id))` per tabel (tabel tanpa id: order by konstanta). Gunakan untuk membandingkan setelah migrasi/deploy.
| Tabel | Baris | md5 |
|---|---|---|
| marketing_requests | 125 | 87c5471fa78179ba77954b215d63a356 |
| kpi_indicators | 348 | cc971908a43fbdd56cc0503852e73857 |
| periods | 4 | bf093f566ea567084d9411fa6687b80e |
| kpi_realisasi | 0 | - |
| social_posts | 45 | 026084d018e3f37fcaa84921d867fc4d |
| social_daily | 30 | 77c67be3070560eda245354528effefb |
| follower_metrics | 24 | 381cec374b98b845e03d8b54a1aedf54 |
| profiles | 11 | ef17be6025dac9423499b6181e5f8939 |
| teams | 2 | f6b093aa2d27baef643d264068eca02a |
| ads_creative_snapshots | 2 | 2a39b4f2b348dcb1deabc551465825a9 |
Backup/rollback: perubahan batch ini hanya skema (fungsi, view grants, tabel baru, policy); file rollback di `supabase/rollback/`. Tidak ada UPDATE/DELETE pada tabel di atas.
