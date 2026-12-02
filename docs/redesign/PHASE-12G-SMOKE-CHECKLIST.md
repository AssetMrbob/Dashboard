# Phase 12G — Integration smoke checklist

Branch: desain/spv-v3-refinements. Status: awaiting authenticated browser verification, not a passed report.

## Safety and prerequisites

- Use a separate test environment or owner-designated test accounts and records. localhost does not imply an isolated database. Confirm database destination before any writes. Never test with ordinary staff records, reset real passwords, send real WhatsApp messages or publish actual content merely to verify a button.
- Confirm local git branch, pull, typecheck and run Vitest. Stop if typecheck/tests fail. Record actual commit, role, viewport, observed result, and redacted evidence. Do not copy credentials, personal records or tokens into test logs.
- Each operational test starts from authenticated dashboard in development with explicit mode=operasional. Default preview and fixture must never persist. Verify denied action with designated accounts and existing RLS, not just absence of UI controls.
- No new schema, RLS, auth mechanisms, formula, external provider calls or production deployment authorized by this checklist.

## Browser acceptance matrix

| ID | Role | Flow | Required outcome |
|---|---|---|---|
| N01 | SPV | Actual home → To-do → KPI target → home | Actual home remains actual, operational query retained, target management and scorecard distinct |
| N02 | Staff | Home → Daily Report → To-do → home | Own report form, own tasks only; no cross-user write |
| N03 | Leader | Team report and Laporan Harian Saya | Team overview and personal form distinct; only own report can submit |
| N04 | All | Dark/light, desktop/mobile, back and reload | Correct theme, no overflow, no inert menu; Marketing mobile Target instead of Calendar |
| N05 | Fixture | Home, To-do, supported fixture modules | No writes, no implicit actual records; unsupported modules show notice |
| T01 | Staff | Create, edit, complete To-do; reload | Actual persisted row; output/progress and deadline consistent |
| T02 | Staff | Designated overdue task → carry-over → report | Original row moved to today; no duplicate; reviewed snapshot and saved timestamp consistent |
| R01 | Staff | Tomorrow task, notes, problem, submit/update | Own saved report read back, WhatsApp text only from saved snapshot; no duplicate |
| K01 | Staff/Leader/SPV | Submit realisation → reject → resubmit → validate | Evidence, reasons and status persist; unauthorized/archived writes denied |
| K02 | SPV | Target draft weight, copy prior period, YoY fallback | 100% total, manual target preserved, linked realisations protected, archive locked |
| W01 | Staff/Leader | Create project → progress → status → archive | Actual row reloads; request-linked project remains read-only in new board |
| M01 | Marketing manager | Crosscheck → approve → schedule PIC → progress | Existing project linkage, tracking row synchronized; no duplicate project |
| Q01 | Staff/Leader/SPV | Test QC → revision → resubmit → forward → approve | Correct round, annotation and revision score; intended notification only |
| C01 | Sosmed | New script → edit → autosave → reload | Actual BlockNote content restored, no fixture data imported |
| C02 | Sosmed | Save schedule, PIC and script ACC | Existing production To-do created once; published URL validated |
| S01 | SPV | Instagram/TikTok performance by period | Compare source numbers, missing retention marked unavailable, no provider call needed |
| A01 | SPV | Edit designated account → reload, deactivate/reactivate | Existing server authorization; self-deactivation/demotion rejected |
| A02 | Test account | Avatar/password/theme | Correct own account only; distinguish successful update from failed session revocation |
| E01 | All | Stale tab and error paths | No optimistic false success; recoverable draft or explicit retry message |
| E02 | All | 390px and desktop 1440px | Modal focus/Escape, sticky bottom nav, no horizontal overflow |

## Outstanding release gates (not waived by unit tests)

- Todo custom output registration and project panel; report history and structured tomorrow plan, Team Issue storage.
- Weekly project full editor/approval/delete; verify request linkage and synchronization.
- Calendar full editor format/pillar/thumbnail/delete; shared script comments/custom properties and unsupported ad template.
- Social KPI exclusion/manual follower controls still simulation, verify actual retention data coverage and follower archive freeze.
- Account creation, admin reset and delete remain in existing admin workspace.
- Concurrency prechecks around existing RPCs are not atomic with mutation; decide whether existing business constraints suffice or schema/RPC changes require approval.
- Navigation into existing editors and direct intra-module links, unsaved draft protection, role and theme persistence must be checked in browser.
- TikTok Discovery approval is separate; do not silently turn on Trend Radar provider calls.
- Phase 13 requires final regression/security/responsive and build checks. Phase 14 requires explicit owner release approval and rollback plan. No production switch until gates resolved or explicitly accepted.

Record each matrix row as PASS / FAIL / NOT RUN with actual evidence. Unit-test success does not establish any of these browser outcomes.
