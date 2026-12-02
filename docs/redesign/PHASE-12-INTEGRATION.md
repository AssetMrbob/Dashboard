# Phase 12 — Operational integration
Branch: desain/spv-v3-refinements. Design authority: approved SPV V3 (AGENTS.md).
Status: integration plan, not a completed implementation or test report. Based on HANDOVER.md and the latest settings layout commit 3883056.

## Integration sequence
| Phase | Scope | Acceptance |
|---|---|---|
| 12A | Foundation and navigation | Typecheck/test current branch; enumerate existing handlers and role guards; distinguish actual data, fixtures and simulations; prevent live writes from fixtures. Audit SPV live vs default fixture navigation, staff/leader To-do and reporting routes. |
| 12B | To-do and Daily Report | Existing create/edit/complete/carry-over and report submit/snapshot/WhatsApp workflows reused. Real persistence verified by reload. Existing reporting date and scope restrictions unchanged. |
| 12C | KPI and Weekly Target | Existing realization, evidence, submit, reject, validation, target edits/copy and weekly project handlers. Preserve official formulas, validation locks and role restrictions. Verify effective YoY follower target consistency and archive freezing separately. |
| 12D | Marketing Request and QC | Existing review/assign/schedule/status, public tracking and QC submit/review/resubmit/forward. Preserve DriveAnnotator and request/project linkage. Confirm real persistence and denied actions. |
| 12E | Calendar, Scripts and Social | Existing content CRUD and BlockNote autosave, existing Metricool ingestion and performance reads. Retain authorized media and calendar workflows. Shared comments and external discovery are separate approval gates. |
| 12F | Anggota and Pengaturan | Existing authorized account administration, avatar upload and password update/sign-out-other-sessions. Preview settings layout locked single column max 640px (3883056). Keep existing system theme preference available. |
| 12G | End-to-end integration signoff | Verify read/write outcomes, refresh/reload, error and loading states, role isolation, and theme/navigation. No production cutover here. |

## Explicit gates
- Team Issue Report and history, persistent collaborative script comments, structured tomorrow-plan storage: model/schema/RLS proposals and separate owner authorization before migration. Do not present fixtures/local drafts as shared records.
- Follower YoY archive freeze: verify stored targets and permitted historical access before production. Do not silently change scoring or historic grades.
- TikTok Discovery: pending provider approval and verified actual API contract/terms. No scheduler or provider calls until authorized.
- Settings password and avatar mutations: test with designated account/fixtures in isolated environment; no real password change or reset merely for smoke testing.
- Do not change schema, RLS, auth, KPI formula or production routes without separate authorization. No main merge or deployment. Do not expose secrets or copy real personal data into tests.
- No fixture-to-live mutation path. Existing server authorization is authoritative; hiding controls is not authorization.

## Verification baseline
Owner runs on checked-out development branch:
```sh
git pull --ff-only
npm run typecheck
npm test
```
Record actual outcomes. Then check each module using intended role and explicitly designated test records. Prefer existing mutation handlers and narrow regression tests rather than rewriting business rules. Failed checks are blockers for that integration step, not claims of success.

Phase 13: final regression, role security, responsive/dual-theme QA. Phase 14: owner-approved release/rollback plan and cutover, only after acceptance.

## Baseline checkpoint — 2 December 2026
Owner terminal confirms fast-forward to aa7f5865625ca908295a56ace17607aecf96c164, npm run typecheck passed, Vitest 31/31 suites and 388/388 tests passed. Prior JSX import-analysis failure resolved by JSX-free social icon rendering. The owner's Git version does not support git branch --show-current; use git rev-parse --abbrev-ref HEAD instead. This is a unit/typecheck baseline only, not authenticated browser, persistence, RLS or production signoff. Phase 12B may proceed after auditing existing action handlers and scope; no live writes or deployment in this checkpoint.

## Phase 12B.1 — To-do operational integration checkpoint
- Authenticated /preview-dashboard/todo-v3 now supports Staff own data as well as Leader/SPV; default read-only. Explicit ?mode=operasional is enabled only in Next development, with real-database warning. Fixture stays read-only and cannot navigate its date/archive into live queries. Staff/Leader dashboard fixture flags now guide To-do nav; live Staff no longer forced into fixture. No GET carry-over mutation: the own-account, today-only "Sinkron tugas sebelumnya" button invokes existing carry_over_todos RPC.
- Board connects existing authenticated Supabase CRUD patterns for add/edit/progress/completion/delete/ACC; selected target/date filters, actual returned rows, friendly error, confirmation before delete, one in-flight mutation, no optimistic success claim. UI scope checks use actual profile, existing RLS remains enforcement. Loader limits Leader members/pending to their own authorized team and surfaces errors. Only database-registered output types offered in write mode; custom output registration and project panel parity still pending. No database schema, RLS, auth or production route modifications.
- Added five pure tests for actual opt-in and scope helpers. No runtime execution or actual database mutation was performed by ChatGPT. Owner must run typecheck and tests, then smoke with designated test data; do not alter ordinary staff tasks solely to test. Check reload, error behavior and role isolation. Explicit local mode may connect to real database (not automatically a sandbox).
- Daily Report existing submit/WhatsApp and design-reference flow audited, not connected yet. Tomorrow-plan atomic persistence and Team Issue model remain separate gates. Proceed to reporting integration after To-do verification; do not label all of Phase 12B complete.

## Phase 12B.2 — Daily Report local integration
- Owner terminal confirms eb28546 typecheck passed and 32/32 suites, 393/393 tests passed. This is not a live CRUD/RLS verification.
- Authenticated Staff/Leader who fills_daily can explicitly open /preview-dashboard/reporting-v3?mode=operasional in development. Default preview and fixtures cannot write. SPV remains in separate read-only/fixture views; no impersonation. Uses existing authenticated daily_reports insert/update pattern, own user/date filters, unchanged server snapshot/timestamp/discipline triggers; preserves existing extras and Marketing design-reference checkbox. Duplicate insert and stale date handled, reviewed To-do data rechecked before save (not transactional against concurrent edits). Save success uses returned row; WhatsApp opened explicitly with existing formatter and saved snapshot, no automatic external message. Browser refresh reloads saved record.
- Overdue unfinished tasks require existing explicit carry-over from operational To-do before submit. Tomorrow tasks are managed through actual To-do tomorrow link, not written as a multi-table side effect. Structured plan snapshot, atomic report/plan persistence, history parity and Team Issue storage remain pending. Leader operational view does not present fixture issues as actual records.
- No schema, RLS, auth, formula or production route changes. Source updated via GitHub; new changes require local typecheck/tests, authenticated browser and designated test-account persistence checks. No live write executed by ChatGPT. Keep 12B open until actual CRUD/report checks and parity gaps are resolved.

## Phase 12C.1 — KPI Scorecard and validation
- Owner confirmed 7c09b13 fast-forward, typecheck passed and 32/32 suites, 393/393 tests passed (Daily Report checkpoint); no browser persistence or RLS verification inferred.
- /preview-dashboard/kpi-v3?mode=operasional and /preview-dashboard/kpi-management-v3?mode=operasional are explicit development-only operational paths. Queue Review/Detail links and return navigation retain mode. Fixtures/default preview cannot persist; operational scorecard writes only for selected active period and existing authorized user scope. Existing Supabase session, RLS and guard triggers unchanged; no provider/service key or database migration.
- Realization submission reuses existing columns and DB defaults, checks active period, validates value/evidence URL, never resubmits valid records, confirms actual writes, uses insert for new rows and conditional updates with returned version and status checks for existing rows. Multi-row submission is sequential, not atomic; stops on failure and reports exact successful count. Review requires unchanged persisted submitted record, confirms approval/rejection, preserves reason requirement, selects returned row. Existing validation permissions (including super_admin exception) preserved. Scorecard operational provisional scores reflect edited/submitted realization rather than replacing it with a fresh automatic suggestion; scoring formulas unchanged. The period recheck is not an atomic period lock.
- Five new pure tests exercise actual mode, period, valid lock, submission and review guards. Source inspected, not executed locally. No actual mutation by ChatGPT. Target management remains explicitly simulation: preserve manual stored follower target when later using save_kpi_indicators RPC, audit archive freeze before release. Weekly Target integration pending. Remaining 12B gaps remain open.

## Phase 12C.2 — Target KPI management
- Owner confirms 6df0aa1 after local generated route type cleanup: next typegen, typecheck and all 33/33 suites, 398/398 tests passed. No source/config patch needed for generated .next types.
- /preview-dashboard/kpi-management-v3?tab=target&mode=operasional (development-only opt-in) uses existing save_kpi_indicators RPC atomically for selected user/period. Existing Leader/SPV role scope, archived period read-only, explicit confirmation and validated payload (weight total 100%, numeric precision, unique names, field lengths). Copy previous targets creates new IDs. Default mode remains simulation.
- Editor holds stored manual targets; follower YoY effective target is derived for display, with manual fallback input explicitly labeled. Never silently persist calculated YoY value or copy it instead of manual source. Archive freezing remains a separate release gate.
- To protect realisation history from existing RPC replacement/cascade, local operational UI locks indicators with any realisation; preflight checks current period and full target list, detects changed data, rechecks linked rows before RPC. Existing RPC transaction is atomic, but the preflight and RPC are not a single transaction; concurrent writes may still race. This is a local test path, not a final concurrency/security guarantee. Use only designated test data; no schema/RLS/auth/formula change and no actual database write executed by ChatGPT. Deletion/edit of existing linked indicators requires separate business rule review.
- Six new pure tests cover payload, manual fallback, copy, weight, numeric validation, linked row protection and fingerprint. Not executed locally by ChatGPT; target 404 tests across 34 suites. Next Phase 12C.3 Weekly Target. Runtime/persistence/role checks and remaining 12B gaps still open.

## Phase 12C.3 — Weekly Target
- Owner confirmed e4aae5b fast-forward, typecheck passed and 34/34 suites, 404/404 tests passed. Missing parenthesis in target test fixed; no business logic changes.
- Explicit development-only /preview-dashboard/weekly-target-v3?mode=operasional enables project creation (existing user/status/title/deadline), progress, status move and archive/unarchive for existing authorized scope. Uses authenticated existing CRUD and database-normalized returned rows; conditional updates check project version and null request link. Default preview and fixture stay simulation. Actual writes require confirmation; progress has explicit save instead of per-keystroke writes.
- Request-linked projects locked in this preview until Phase 12D confirms synchronization; existing editor remains available for document, other fields, approval and deletion subject to existing permissions. No database/RLS/auth/KPI formula/production changes. No actual database mutation executed by ChatGPT. Local typecheck and unit tests plus designated browser/persistence tests required. Existing editor migration and To-do project panel parity remain tracked for 12G.
