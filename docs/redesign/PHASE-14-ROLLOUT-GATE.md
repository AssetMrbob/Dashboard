# Phase 14 — Release gate and rollback (DRAFT; NOT AUTHORIZED)

Branch: desain/spv-v3-refinements. Design baseline: SPV v3 locked. This is an evaluation and runbook, not production routing implementation or permission to deploy.

## 1. Evidence
- Owner-confirmed local RLS at cdb15d73e0642dc6681f201efe561500f13d8e3a: PostgreSQL 16.16, 28 migrations, zero failed assertions. Earlier typecheck, 425/425 unit tests, 38/38 suites, 35/35 anonymous browser, lint zero errors and production build passed. Prior 203 lint warnings tracked. See PHASE-13-RELEASE-QA.md.
- Isolated Auth bootstrap added; actual execution, authenticated browser, CRUD and production-mode QA NOT RUN. No production credentials or data accessed.

## 2. Isolated Auth QA
Start Docker Desktop locally. From a clean tracked checkout of this branch run `bash scripts/prepare-authenticated-qa.sh`. It archives only HEAD into a new private /tmp directory (no working .env.local), assigns a unique local project ID to the disposable copy, refuses occupied ports/remote Docker context, installs pinned dependencies, starts local Supabase with existing migrations and Edge Functions excluded, and checks local status URL and empty Auth/profile tables before seeding seven synthetic users. It uses existing role values super_admin, leader, member, two teams and generated passwords. Service role is confined to bootstrap. Checks password login and actual own profile readback for each account. Next launches on 127.0.0.1:3314 with fresh HOME, local anon key and provider flags off. No real records, seed account list, external provider calls, remote database reset or deploy intended. Do not use existing test:e2e (production default). The bootstrap has not been run; CLI output/config compatibility and migration compatibility with full local Supabase must be verified. Local config currently specifies PostgreSQL 17; this is distinct from the PG16 stub RLS run. On any error stop, inspect private logs locally; do not bypass the guard or point it at cloud. The CLI may download container images and npm packages.

Open /login on the isolated origin with the private accounts.private.json credentials. Use separate browser profiles/contexts for roles, no saved real sessions. SPV actual overview: /preview-dashboard/spv-live?mode=operasional; other roles use their own authenticated overview and explicit operational navigation. Fixture baseline /preview-dashboard/spv-v3 remains read-only. Test only synthetic records; manually create current/archived test period and KPI targets via existing permitted workflow if not present. Do not load the production-shaped seed/account list. Do not click WhatsApp, publish, paid AI or provider actions; simulate external destinations with test-only records or mark NOT RUN. No real Drive attachments. Use valid synthetic local/placeholder URLs where validation permits; never claim provider integration from a placeholder. Keep all credential files private; never paste logs that contain keys/tokens. Verify server destination and role before each mutation.

Follow every row of PHASE-12G-SMOKE-CHECKLIST.md. Initial status for N01–N05, T01–T02, R01, K01–K02, W01, M01, Q01, C01–C02, S01, A01–A02, E01–E02: NOT RUN. Record role, route, commit, result PASS/FAIL/NOT RUN, redacted record ID, before/after values, reload and independent readback in a new context. On forbidden action verify rejection or zero changed rows and no side effects. For stale/parallel operations use two contexts and inspect final persisted rows. A UI toast is not evidence. Use local Studio for independent read-only inspection if needed; privileged readback does not replace testing under actual user credentials. Record any data absence (e.g. retention) as unavailable, not measured zero. No provider is called to generate missing evidence. Finish desktop 1280/1440/1920 and mobile 360/390/430, both themes, keyboard/focus/navigation and direct links. Browser egress should be blocked except local origins when automating; server-side provider calls remain out of scope.

To stop, Ctrl-C Next. From printed QA directory use its own CLI: `./node_modules/.bin/supabase stop --no-backup` only after confirming project ID is the disposable mrbob-qa-* instance. Never use --all. Preserve redacted QA evidence, then delete the disposable directory manually after verifying the path. The original checkout/environment stays untouched. A failed start may leave local containers; clean only that unique project.

## 3. Parity register — proposed dispositions, not owner decisions

| Gap | Proposed disposition | Gate |
|---|---|---|
| To-do custom output registration and project panel | Preserve legacy editor/workflow; explicit authorized fallback; verify actual write/readback and navigation | Open |
| Daily report history, structured tomorrow plan | Legacy history where available; existing notes only, no simulated structured persistence; separate model approval for new fields | Open |
| Team Issue and history | Clearly unavailable for persistence; separate storage/schema/RLS approval | Open |
| Weekly full editor, approval, delete | Legacy editor; keep request-linked preview read-only until linkage and sync verified | Open |
| Calendar full editor, format/pillar/thumbnail/delete | Legacy editor with clear return path; verify script ACC-to-To-do trigger | Open |
| Shared script comments/custom props/ad template | No shared/persistent claim; disable or label local drafts; separate storage/platform enum approval | Open |
| Social exclusions/manual follower controls | Do not expose simulated save; retain authorized existing editor if equivalent; otherwise unavailable pending decision | Open |
| Retention/hook retention | Verify actual Metricool data contract and semantics; unavailable if missing; no fake metric | Open |
| YoY archive freeze | Must preserve historical scores; no silent persistence of effective targets; separate approval if model/RPC changes needed | Release blocker |
| Account creation/admin reset/delete | Existing admin workspace only; designated test account; verify permission and self-protection | Open |
| Quick login, avatar, password and theme | Quick login stays disabled in production; verify own-account persistence and session expiry limitations; verify legacy theme/system mode parity | Open |
| Stale/preflight race in target/request/QC/account RPC workflows | Exercise competing contexts and confirm business constraints; atomicity gap requires explicit risk acceptance or approved RPC change | Release blocker |
| Navigation, unsaved drafts and role isolation | Test actual intra-module links, back/reload, explicit fallback, dark/light and mobile | Release blocker |
| Trend Radar TikTok | Off, pending provider approval; no probe/scheduler/provider calls | Exclude from release unless separately approved |
| Deep Insight and public research | Existing development gates remain; no production enablement, paid calls or budget changes in this phase | Separate approval |

No gap is silently waived by technical tests. Owner must accept the exact fallback/disabled state or approve separate implementation. Do not change KPI formulas, schema, auth or RLS to close a gap without explicit approval. Quick Overview concept is deferred visual work; no change to approved UI during release QA.

## 4. Production rollout design (proposal, no code applied)
- Keep the current deployed dashboard and legacy routes authoritative. Record actual deployed commit/deployment ID, env and route inventory before release. No schema migration intended; verify production schema compatibility separately with read-only checks and designated accounts. Do not copy real data to test.
- Propose a server-only flag (default OFF), e.g. MRBOB_DASHBOARD_V3_ENABLED, enforced by server routes and mutation entrypoints, not a NEXT_PUBLIC value or URL query alone. Role/ownership/RLS remain authoritative. No production fixture mutation; no quick login. Do not simply remove NODE_ENV guards globally. Exact gate design, pilot allowlist, route mapping, fallback controls, authenticated production-mode tests and deployment configuration need owner approval before implementation. Flag OFF must prevent V3 operational writes including direct server action URLs, while old dashboard remains usable.
- Create a release candidate on this branch; compile and exercise production-mode behavior against the same isolated DB, both gate states and authorized/unauthorized roles. Verify route redirects, existing legacy editor links, no preview-only paths accidentally exposed, and no dual-write. No actual production changes.
- Gate order: authenticated matrix and evidence → parity/owner decisions → approved release gate implementation and production-mode isolated QA → final regression and build on candidate SHA → record rollback baseline and prove rollback rehearsal → explicit owner ACC for deployment → staged pilot (SPV first, Leaders then Staff only if agreed), with stop/go at each stage. Production pilot is a proposal only; no schedule or deployment now.

## 5. Rollback plan (proposal)
Trigger on unauthorized access/write, incorrect KPI/history, wrong role, failed persistence, duplicate request/project/to-do, production errors, or material navigation/availability regression. Stop further rollout; disable server gate using authorized deployment config and verify direct V3 write endpoints denied. Restore prior known-good deployment/alias if necessary; verify original routes, login, authorized reads and a designated test-record write if owner permits. Confirm both roles/teams and status dashboards. Preserve valid writes already made; never reset production DB, revert shared records blindly, or run destructive migration. Investigate affected rows using authorized read-only evidence; corrective data changes require separate approval. Record incident and deployment IDs, test rollback and obtain fresh owner ACC before reopening. Legacy routes are fallback, not an independently verified rollback until rehearsed.

## 6. Release checklist
- [x] Owner-reported local RLS zero failed; historical technical baselines recorded.
- [ ] Local full Auth stack + seven real password logins and readbacks.
- [ ] Phase 12G authenticated acceptance matrix + real persistence/negative tests.
- [ ] Resolve/explicitly accept parity and concurrency decisions; document blocked features.
- [ ] Approval of server-side release gate and fallback design; implement separately.
- [ ] Production-mode isolated gate ON/OFF, role/fixture security and final candidate regression.
- [ ] Rollback baseline, rehearsal, redacted evidence.
- [ ] Explicit owner production ACC.

Current release status: NO-GO. No production release, merge to main, schema/auth/RLS/KPI change or provider activation.


## Phase 13B — Parity remediation checkpoint (2 December 2026)
- Owner synced e8ed348; bootstrap stopped before local DB creation because Docker was unavailable. Owner declined additional installation and separate Supabase project, and delegated authenticated QC to Claude. Do not rerun Docker setup, provision another project, or run CRUD against ordinary staff records. Authenticated tests remain NOT RUN; sharing the existing database is not isolation. Any testing there requires explicitly designated synthetic records and verified side effects; do not treat delegated QC as release signoff.
- Source audit found Team Report actual page passed ISSUE_FIXTURES into its component, and Daily Report non-operational live view could display/create simulated team issues. The shared sample card already labeled examples, but mixing sample data into actual reporting was undesirable. Actual Team Report no longer imports/passes sample issue records; actual Daily Report shows shared unavailable state, no issue form. Explicit fixture mode retains the approved demo interactions. No persistence/schema changes.
- Personal report and Team Report own-report form expose the existing /laporan workflow for history instead of inert controls. Explicit anchor avoids automatic Next Link prefetch; the existing /laporan route calls carry_over_todos on entry for daily reporters, so the UI warns of existing synchronization. Do not open that fallback merely for read-only QC on actual working accounts.
- Source commits c044a72, fef97e9, 93c623d, 37fb3a0. Verify typecheck, git diff --check against e8ed348, unit tests and targeted reporting fixture/actual smoke. Runtime and authenticated tests not executed here. Team Issue storage and structured plan remain approval gates, not completed features. Other parity entries remain open.
- Next: calendar/scripts and social simulated controls audit; legacy access where confirmed safe, no fake persistence. No production rollout, schema/auth/RLS/KPI formula changes.

## Phase 13C — Calendar, Scripts and Social parity remediation
- Resumed from f1fbe18 after owner returned to original conversation. Do not repeat Docker or separate-project setup; authenticated QC remains delegated/NOT RUN until evidence. No changes to prior reporting remediation.
- Social V3 no longer offers a simulated KPI exclusion or unreachable simulated follower-save dialog. Explicit Mode Klasik links retain the selected period and use existing authorized Instagram/TikTok editors; per-row KPI link only for manager and linked post. Existing classic handlers and RLS unchanged. Manual follower is available in classic editor, not a V3 write. No Metricool/provider call; retention source verification remains pending.
- Scripts local drafts identified as local, Iklan template disabled in operational mode because no existing database platform enum; comment/discussion labels and save wording explicitly local, not shared delivery. Shared storage is still a separate approval gate. Existing editor fallback remains unchanged. No local drafts deleted.
- Calendar desktop grid now displays loaded adjacent-month posts in their visible cells. Monthly counters, table and mobile monthly list remain month-scoped. No scheduling/approval logic changed.
- Source audit only; require fresh typecheck, unit tests, lint and visual/authorized smoke evidence. No new tests added in this narrowly scoped UI cleanup. No schema/auth/RLS/KPI formula changes, release gate activation, deployment or main merge.

## Phase 13D — Retention consistency and script autosave checkpoint
- Owner verified 7456265: typecheck, 425/425 tests in 38 suites, lint quiet zero errors. No authenticated persistence evidence.
- Unified V3 report/detail peer retention reading: explicit nullable synchronized post values take precedence, Instagram hook is 100 minus valid three-second skip; positive synchronized legacy values only as fallback; zero legacy placeholders remain unavailable; valid explicit post zero preserved; TikTok skip is not interpreted as Instagram hook. Non-video rows have no retention. Seven tests added; expected 432 tests / 39 suites. No provider contract or live coverage verified, no provider calls, no schema or KPI formula changes. Duration-based retention/completion remain unavailable in this UI pending source verification.
- Script editor now shares a single in-flight flush promise and drains pending draft snapshots sequentially; metadata waits for the prior draft result instead of accepting an empty pending ref while a write is in flight. Failed drafts retain latest unsaved content for retry; no broad change to shared legacy autosave hook. Authenticated failure/concurrency/browser navigation evidence still required, including remaining unsaved metadata sidebar navigation gap.
- All new changes require local typecheck/test/lint and subsequent authenticated QC. No Docker rerun, database mutation, production activation or main merge. 
