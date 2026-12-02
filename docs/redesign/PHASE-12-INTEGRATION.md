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
