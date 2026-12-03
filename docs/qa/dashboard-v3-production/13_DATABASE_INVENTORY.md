# Production database inventory — 3 December 2026

Read-only SQL against Supabase project `creative-dashboard` (`swujoziqhsiwckbytxso`). Counts below are exact `count(*)` at observation time, not catalog estimates. No rows were changed. A/B/C/D mean protected, system/configuration, candidate operational reset requiring owner approval, and records created for this QC run. Empty tables are not automatically safe to reset.

| Group / tables | Count | Source and period | Dependencies, deletion impact | Class |
|---|---:|---|---|---|
| `marketing_requests` | 125 | All `external_source=sheet_2026`; received 5 Jan–25 Nov 2026 | PIC/requester/reviewer profiles; `projects.request_id` uses `SET NULL`; insert notifies, update can notify and sync a project; audit trigger. Historical dates, links and external IDs must survive. | A |
| `social_posts` | 45 | All `sumber=metricool`; published 9 Nov–1 Dec 2026 | Optional `content_item_id`; feeds performance and KPI proposals. Post metrics, thumbnail and retention columns are protected. | A |
| `social_daily`, `social_audience` | 30, 249 | Instagram/TikTok daily 9 Nov–2 Dec; Instagram audience 25 Nov–2 Dec | Analytics history; may feed KPI and trend calculations. | A |
| `follower_metrics` | 24 | All `sumber=api`; Instagram/TikTok 10–30 Nov | Follower baseline and KPI; `recorded_by` references profile. | A |
| `ads_creative_snapshots` | 2 | Imported snapshots covering 19–25 Nov | Ads reference data; `imported_by` references profile. | A |
| `auth.users`, `auth.identities`, `auth.sessions` | 11, 11, 9 | Supabase Auth; live | User deletion cascades profiles and many child records; sessions are active state. | B |
| `teams`, `profiles`, `periods`, `output_types`, `kpi_indicators` | 2, 11, 4, 11, 348 | Team configuration and KPI masters; indicators created 20 Nov | Period deletion cascades indicators and realisasi; profile deletion cascades operational records. Period insert copies targets. | B |
| `storage.buckets`, `storage.objects` | 2, 0 | `konten` private, `uploads` public; both image-only, 2 MiB limit | Keep buckets and policies. Zero objects only describes current Storage state; external URLs in records may still exist. | B / A |
| `vault.secrets`, `cron.job`, `cron.job_run_details` | 4, 3, 423 | Encrypted configuration and scheduled job history | Protect secrets and schedules; job history can establish external effects. Secret values were not read. | B / A |
| `net.http_request_queue`, `net._http_response` | 0, 360 | Outbound HTTP queue and response history | Evidence of external integration; response contents were not read. | B / A |
| `booking_private.slots`, `supabase_migrations.schema_migrations`, `realtime.messages` | 0, 30, 0 | Booking constraint, migration tracking and realtime service | Never reset migration history or service tables. | B |
| `audit_log` | 777 | Database triggers; historical | Records provenance; deleting impairs investigation and rollback evidence. | A |
| `creative_push_devices`, `creative_push_jobs`, `notifications` | 1, 1, 87 | App/push service, notifications 20 Nov–3 Dec | New notification enqueues push; push dispatch cron runs every minute. Device and job are configuration/processing state; notification ownership needs review. | B / REVIEW |
| `todos`, `daily_reports`, `projects` | 2, 0, 0 | Internal operations; todos dated 20–23 Nov | To-do and report affect KPI and notifications; project may link protected request and is guarded against deleting a linked request project. | C candidate, REVIEW before reset |
| `qc_items`, `qc_rounds` | 4, 5 | Internal QC, items 24–26 Nov | Round deletion cascades from item; insert can notify SPV. Existing provenance must be reviewed record by record. | REVIEW |
| `content_items`, `content_metrics`, `content_todo_history` | 0, 0, 0 | Calendar/editor, currently empty | Content insert/update can link social posts and create to-dos; item deletion cascades metrics/history. | C candidate |
| `kpi_realisasi`, `take_bookings`, `team_issues`, `team_issue_history` | 0 each | Internal workflows, currently empty | KPI updates can notify; issue history cascades from issue. Booking has overlap constraint/RPC. | C candidate |
| `ad_scripts`, `ad_script_comments`, `script_comments`, `social_inbox` | 0 each | Editor/collaboration/inbox, currently empty | Comment records reference author and parent; parent/script deletion cascades comments; social inbox may receive external ingestion. | REVIEW |

No QA records were created in this run. No standalone leads, equipment master, talent master, or template table appears among the 31 `public` tables. Booking people are supplied by an RPC; this is not evidence that no external master exists. External integrations and app configuration outside Postgres remain to be inventoried before reset.

The three active database cron jobs are `creative-web-push-dispatch` (every minute), `harian-0001-wib` and `pengingat-laporan-1600-wib`. No jobs were changed. Foreign keys, triggers, routine names, bucket metadata, exact counts and source/date aggregates were read from production. Full trigger body and external endpoint impact have not been proven; treat uncertainty as protected. Supabase-managed Auth/Storage/Realtime schema-migration tables and transient session tables are system data; they are excluded from the pre-launch reset candidates.
