# Pre-launch data reset plan — proposal only

**No reset is approved or executed.** Counts are exact production values observed 3 December 2026. KEEP means retain; RESET needs owner approval after record-level review; REVIEW means classification is unresolved; QA CLEANUP applies only to UUIDs created and tracked during QC.

| Data group | Table | Record count | Data source | Dependencies | Recommended action | Reason | Risk |
|---|---|---:|---|---|---|---|---|
| Marketing Request | `marketing_requests` | 125 | `sheet_2026` | projects, profiles, notifications, audit | KEEP | Imported history and dates | Sync/notifications; loss of request history |
| Social Media | `social_posts`, `social_daily`, `social_audience`, `follower_metrics` | 45, 30, 249, 24 | Metricool/API | analytics, KPI, content links | KEEP | External history | Loss of performance/baselines |
| Ads | `ads_creative_snapshots` | 2 | Imported snapshots | Ads reporting | KEEP | External provenance | Irrecoverable source snapshots |
| Identity/configuration | Auth, `profiles`, `teams`, `periods`, `kpi_indicators`, `output_types` | 11 users; 11, 2, 4, 348, 11 | System/master | Most application tables | KEEP | Required for access and KPI | Extensive cascades and formula changes |
| Audit | `audit_log` | 777 | Triggers | Investigations | KEEP | Change history | Evidence loss |
| Storage | buckets / objects | 2 / 0 | Storage | URL references, policies | KEEP | Buckets are configuration | Broken uploads or access |
| Integration/system | Vault, cron, outbound HTTP, migrations | 4 secrets, 3 jobs, 360 response logs, 30 app migrations | Supabase/integration | Push, webhooks, schedules, schema | KEEP | Security and historical evidence | External effects or broken production |
| Notifications/push | `notifications`, push device/job | 87, 1, 1 | App and scheduled push | Profile, cron | REVIEW | Could contain live member history | Push dispatch and missing history |
| Daily operations | `todos`, `daily_reports`, `projects` | 2, 0, 0 | Internal | KPI, notifications, requests | REVIEW; possible RESET of reviewed records | Potential pre-launch cleanup | KPI shifts, request-linked project loss |
| QC | `qc_items`, `qc_rounds` | 4, 5 | Internal | Cascading rounds, notifications | REVIEW | Existing items may be historical | Lost QC provenance |
| Empty workflows | content/editor, KPI realisasi, booking, issues, comments | 0 each | None currently | Future integration/trigger paths | KEEP schema; no row action | No rows to reset now | Schema/config must remain |
| Tracked QA data | `16_QA_DATA_TRACKER.md` | 0 created in this run | QA | Module-specific | QA CLEANUP only after tests | Exact UUIDs only | Cascade/notification review required |

Before any approved reset: (1) take a recoverable database backup and separately export Storage metadata/objects; (2) freeze external import and scheduled jobs only with a documented maintenance window; (3) export candidate UUIDs, source markers, child counts and aggregate baselines; (4) dry-run dependency order on an isolated restore, including triggers, RLS and KPI totals; (5) obtain the owner's final per-record/group list; (6) delete approved children before parents using explicit IDs and transaction boundaries; (7) compare KEEP counts, checksums and KPI baselines; (8) restore backup if protected data or aggregates differ. Do not run this procedure from this document alone.
