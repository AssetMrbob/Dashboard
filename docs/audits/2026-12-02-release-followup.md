# Release follow-up — 2 December 2026

- PR #25 remains a QA candidate. Do not cut over to V3, open production writes, migrate the production database, or activate providers before independent QA and explicit release decision.
- B-01: Blueprint and seed define Avg Views ≥17k as a percentage indicator with target 100. Correct the proposal unit at the shared automatic KPI adapter; preserve official score formula and stored targets/realisations. Combined indicator uses documented IG 60% / TikTok 40%; both platforms must have observations. Unknown percentage benchmark produces no automatic proposal. Historic stored realisations require separate read-only reconciliation; do not rewrite them automatically.
- B-02: Quick Login is disabled server-side in production, including direct login/switch actions and the legacy production override flag. Manual authentication remains unchanged.
- Owner update (2 December 2026): TikTok Apps approved. This supersedes the earlier pending-approval status, based on owner report; exact granted scopes, credentials, provider API access and integration readiness remain unverified. Trend Radar/TikTok provider activation, production configuration and integration testing are separate work after QA. Do not activate automatically.
- Claude's local test evidence is historical. Latest branch CI and authenticated browser verification must be recorded separately. CRUD/readback, actual deployed RLS, historical KPI reconciliation and parity remain release gates.

## Independent review follow-up
- Explicit viewsAvailable flag prevents missing calendar metric rows and null views from becoming valid zero in Avg Views proposals; both classic and V3 adapters use it. No stored values are changed. Source records with default zero still require reconciliation against upstream observations.
- KPI table scroll container now has explicit width constraints and keyboard focus. Added synthetic browser regression for last-column reachability. Actual authenticated KPI tables on deployment remain unverified until browser QA.
- TikTok integration and V4 redesign are deferred; no provider, schema, permissions, or write gate changed.

## Final browser QA follow-up
- Add logout using existing POST /auth/logout (CSRF guard retained) in authenticated-style V3 desktop rail, mobile More menu and focus navigation. Fixture navigation does not offer logout. Actual logout round-trip remains to be verified.
- Restricted social, member-directory, calendar and SPV denial-return navigation stays in V3 role home instead of classic root; existing classic login/operational carry-over behavior is unchanged. New role-home regression test. Normal login still redirects to classic home; do not claim all authentication flows are read-only.
- Claude's final report contains conflicting staging-vs-production evidence after preview environment changes. Treat carry-over database attribution as unverified; no corrective database mutations performed.

## V3 operational cutover preparation (owner scope: desktop-first, V3 only)
- Added private server flag V3_OPERATIONAL_ENABLED=true as an explicit, default-off release gate. Deployed modules that already use todoOperationalEnabled share it; fixtures stay disabled. When enabled, classic root redirects by role before the legacy carry-over path, and existing QC/account wrappers honor the same gate. Existing RLS/role checks are unchanged.
- Added SPV reset-password action/UI using the existing super-admin RPC. The generated temporary password is shown only in the requesting admin UI; no bulk reset or account deletion was performed. Staff report CTA reflects operational access.
- This is cutover preparation, NOT evidence of operational parity. Flag is NOT set in Vercel. Preview PR currently uses production data: do not enable write mode there or run write tests on actual staff. Require isolated test records/environment and verification of all saves, readbacks, cross-team denial and rollback first. Remaining gaps: account creation/deletion, personal report history, Team Issue persistence, legacy links/workflows, complete classic parity and actual RLS. No schema changes or provider calls. Keep classic implementation until parity is proven; do not delete it yet.

## V3 landing and parity follow-up
- Independent server-side V3_DEFAULT_ENABLED landing switch. Branch preview only set true; writes remain disabled. Login still uses existing authentication but root redirects into role-specific V3 without legacy carry-over when landing enabled. Unit test added.
- Implemented V3 create account, unique generated initial password, and guarded deletion (must be inactive, not self, explicit confirmation) using existing super-admin actions. No account mutations executed. Added own latest 15 report history to V3 with existing session/RLS scope. All changes require fresh CI and targeted functional QA.
- Remaining limitations: Team Issue has no live persistence, not introduced here; classic paths still exist for rollback and unverified parity. No migration, provider activation, or production cutover. Existing preview references actual database, so do not enable write flag there for synthetic tests.
