# Protected data register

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
