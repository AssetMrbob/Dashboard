# Phase 13 — Release readiness QA

## Evidence so far

Owner terminal at 042b48584031ca54eaa49c08b7784c45897907d0: TypeScript passed; 38/38 suites, 425/425 unit tests passed. Authenticated browser, persistence, deployed RLS and production build are not established by this evidence.

## Local release checks (no deployment)

Stop the dev server before regenerating Next route types. Run:
```sh
npx next typegen
npm run typecheck
npm test
npm run lint
npm run build
```

Build checks compilation only; it does not deploy. Existing CI uses dummy Supabase variables for build. Do not use the existing test:e2e command without reviewing its test environment: playwright.config.ts defaults to the deployed application and existing E2E specs include authenticated flows. No production E2E is authorized.

For read-only browser QA, install the project-pinned Playwright Chromium if absent:
```sh
npx playwright install chromium
npm run dev
```
From another terminal in the repository:
```sh
npm run test:preview
```
The new command targets a local HTTP origin only, fresh anonymous browser contexts, five public fixture routes at 390/1440px in both themes, one fixture navigation check and fourteen authenticated route guards (35 checks total). Non-local browser network requests and mutating browser requests are blocked; no stored login, real account data or screenshots. This does not test authenticated CRUD or server-side network behavior. If using PREVIEW_BASE_URL, it must be a localhost origin. Ensure localhost is configured normally for login redirect checks. Failures are reported by check name; no sensitive browser details are printed.

Existing npm run test:rls applies repository migrations to a temporary local Postgres instance using the stub, not the connected Supabase service. It needs initdb, pg_ctl and psql installed. This is a separate local check; deployed policies still need designated-account verification.

## Release blockers

1. All source, lint, build and browser checks must pass. Resolve any regressions.
2. Execute the authenticated smoke matrix in PHASE-12G-SMOKE-CHECKLIST.md against isolated test data and record actual persistence/role outcomes; a localhost server may point at production. No account changes or notifications on ordinary staff records.
3. Resolve or explicitly accept the documented parity gaps. No silent simulation on a production-facing control. In particular, shared comments, Team Issue and structured tomorrow plan require separately approved storage; YoY archive freezing needs separate decision. Existing editors may remain only with explicit, clearly labeled fallback.
4. Current write modes intentionally require NODE_ENV=development. A production cutover requires its own authorized server-side feature gate/routing plan, protection for fixtures, rollback path, and authenticated testing of production-mode behavior. A successful next build does not enable these modes.
5. TikTok discovery stays off until provider approval. No schema/RLS/auth mechanism changes, main merge, deployment or release in Phase 13.

All new checks are NOT RUN until real output is recorded.

## Browser QA checkpoint — 2 December 2026
Owner reported 34/35 checks passing at 89c101b: all 20 fixture viewport/theme checks and all 14 anonymous route guards passed. Single fixture navigation check timed out; original output did not identify failing stage. Added hydration readiness wait before clicking, bounded destination wait and stage-level failure reporting without sensitive output. Hypothesis: SSR button may be visible before React handler hydration; not yet confirmed. Run `npm run test:preview -- --navigation-only` for targeted check, then full `npm run test:preview`. No assertion removed, no application write logic changed. Final browser signoff, lint/build and authenticated CRUD still pending evidence.

## Browser QA verified — 2 December 2026
Owner terminal after fast-forward to a465619a1b3e661ff892ad4be5ac5852305eb39f:
- Targeted navigation: 1 passed / 0 failed.
- Full anonymous browser smoke: 35 passed / 0 failed (20 viewport/theme checks, one fixture navigation check and 14 protected-route checks).
- This confirms the smoke suite passes on the owner's local environment; the hydration diagnosis remains a hypothesis, not proof of root cause.
- Last confirmed application typecheck and unit baseline: 042b485, 38 suites / 425 tests. Subsequent code changes were the reporting fixture guard and browser QA scripts; final lint/build/typecheck/unit evidence for current application revision still required.
- Authenticated CRUD, deployed RLS, release-mode enablement, documented parity decisions, rollback and explicit owner release approval remain open. No production deployment authorized.

## Final build checkpoint — 2 December 2026
Owner at 58198f0: route type generation, typecheck and 38 suites / 425 tests passed. ESLint reported 1 error (react-hooks/immutability in InteractionDonut, content-detail.tsx) and 203 warnings. The chained production build did not execute. Replaced mutable SVG arc offset in JSX with derived lengths and prefix sums before render, preserving arc geometry and colors. No lint rule suppressed; remaining warnings are tracked technical debt, not asserted harmless. Re-run typecheck, tests, lint and build; authenticated persistence and release gates remain open.

## Production build verified — 2 December 2026
Owner terminal at 2d7860a18f682ad4800d8aebbbe197cd113ea830: typecheck passed; 38/38 Vitest suites, 425/425 tests; eslint . --quiet exited successfully; Next.js 15.5.29 production build completed, compiled in 17.2s and generated 59/59 static pages. No deployment. Webpack cache serialization warnings (116 and 272 KiB) were non-blocking; previous 203 ESLint warnings are not resolved by --quiet. Prior anonymous browser suite passed 35/35 at a465619; authenticated social-content details were not covered by that suite.

## Next verification sequence
1. Run the repository's existing `npm run test:rls`. Inspected scripts/test-rls.sh: initializes a temporary Postgres cluster, connects through its private Unix socket on port 54329 with no TCP listener, applies migration files and local auth stubs, runs supabase/tests/rls_test.sql, then shuts down and removes that temporary cluster. It does not use the linked Supabase project or .env.local. PostgreSQL client/server binaries must be in PATH on macOS. Do not run a remote database reset or legacy production-default E2E as a substitute. Record result, not assumed pass.
2. Prepare isolated authenticated test environment before any CRUD smoke checks. Use synthetic users for SPV, both team leaders and staff; do not copy production credentials, send real notifications or use staff work records. Validate the acceptance matrix and record persistence and denied-role outcomes. Local stub RLS tests are not deployed-policy or full Supabase Auth verification.
3. Keep existing production routes and development-only writes unchanged until a release candidate has a separately approved server-side rollout gate, legacy fallback routes, and an explicit rollback procedure. Unresolved schema/feature parity gates require owner decision. No release, main merge, new migration or production write authorized by the successful build.

## RLS runner portability checkpoint
Owner at b7fbbd5: local test did not start; initdb not found and empty AS array failed under macOS Bash. Runner now checks matching binaries before creating a cluster, recognizes Homebrew and Linux paths, avoids empty arrays, uses a private short socket path and a clean libpq environment; no SQL migration/test changes. Use Homebrew PostgreSQL 16 (without starting a persistent service) if needed. RLS results remain NOT RUN pending actual test output.

## RLS verified — 2 December 2026 (owner-reported)
Owner confirmed successful `npm run test:rls` at cdb15d73e0642dc6681f201efe561500f13d8e3a: PostgreSQL 16.16, 28/28 repository migrations applied, 0 failed RLS assertions. Total assertion count and raw terminal transcript were not supplied in this handover. Local stub only; not evidence of Supabase Auth, Storage, PostgREST or deployed RLS. Prior 425/425 tests, 38/38 suites, 35/35 anonymous smoke, zero lint errors and successful build remain recorded historical evidence; 203 prior lint warnings remain tracked. No need to repeat closed checks solely for this documentation checkpoint.

Next: [isolated authenticated QA and Phase 14 gate](./PHASE-14-ROLLOUT-GATE.md). All Phase 12G authenticated rows are NOT RUN until evidenced. No deployment, main merge, production write or UI redesign authorized.
