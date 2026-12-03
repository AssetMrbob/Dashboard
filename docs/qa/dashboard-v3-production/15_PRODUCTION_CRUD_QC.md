# Production CRUD QC — current evidence

## 3 December continuation

**Leader Sosmed To-do CRUD — PASS** (built-in browser, prod `38d84ba`): create via UI + SQL readback (`QA_V3_TODO_20261203_LEADER_SOSMED`), update (done=true) readback, hard reload shows the row with no blank screen (B007 blank refresh did not reproduce here), delete via UI (needs `confirm()`; the pane suppresses native dialogs, so confirm was stubbed in the tab) + readback 0 rows. No notification rows were created. Not yet covered: cross-role visibility, forbidden-role attempt, other modules.

Staff Sosmed To-do create/edit passed UI action and SQL readback for `8bc3e556-c391-4b83-a589-16c7d8bec4fe`. Hard refresh did not render the page in the tested Chrome tab, so UI persistence remains unverified; a new KPI tab rendered normally. The QA row was removed by exact ID/title and zero matching rows remain. No other production CRUD workflow passed. Protected-table snapshot hashes all matched after cleanup.

The original checkpoint below predates this authorized test.

Production mutation is authorized only for separately marked QA records. **No mutation was performed in this checkpoint.** Exact inventory and dependency review found triggers that can notify real members, enqueue push jobs, or sync project/request state. Existing five-role sessions are real members, not isolated QA recipients. The production V3 write path also depends on private `V3_OPERATIONAL_ENABLED`; its deployed value has not been confirmed here. Using service-role SQL would not test role permission and is excluded.

| Workflow | Read-only evidence | Production CRUD / persistence / forbidden-role result |
|---|---|---|
| KPI, Target management and validation | Live pages load actual periods, indicators and realisasi; source includes save/submit/validate paths and RLS checks | NOT RUN; creating/validating can notify real users. No QA period/indicator is isolated. |
| Marketing Request | 125 imported rows protected; insert/update notification and sync triggers confirmed | NOT RUN; request QA row could notify/sync; no safe recipient route confirmed. |
| To-do, Daily Report, QC, Project, Calendar, scripts, comments, booking, issue report, notifications | Schema/trigger inventory and prior read-only browser matrix | NOT RUN; effects and QA identities not isolated. |
| Social Media, Ads, Leads/external data | External-origin records identified | READ ONLY; no external write or platform publication attempted. |

For each future test: record `QA_V3_<module>_<timestamp>` and UUID, baseline aggregates, authenticated role/session, recipient list, related rows and storage keys; use the UI; read back with that role; refresh/navigate/relogin; test a forbidden role; clean only recorded UUIDs; verify protected counts and aggregate baseline. Do not mark any workflow PASS before this sequence is complete.

Current blocker is **recipient isolation and deployed write-gate verification**, not the absence of staging. A local or preview build with a separate database and five QA identities remains the safe route for notifications, web push and cross-role lifecycles. Production tests may proceed module by module only after confirming a particular action has no protected-data or real-recipient side effect.

Environment check: this worktree has no local Supabase config; `supabase` CLI and Docker are unavailable. The main checkout has an `.env.local` with E2E variable names, but the admin/password values needed for the existing Playwright login flow were absent in the local process. Two attempts stopped at environment validation before an authenticated route was opened. The temporary PostgreSQL RLS runner succeeds but does not emulate Supabase Auth/Storage or serve the five-role app UI.
