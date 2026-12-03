# Regression and feature parity

Continuation evidence: a source search found no literal “Cek di klasik”, “Lihat di klasik”, “Buka versi klasik”, or “Gunakan dashboard klasik” in `src`. Production Staff KPI showed current indicator data but labeled its scorecard “Simulasi lokal”; production write parity is not established. KPI source has save/submit/validate code gated by `V3_OPERATIONAL_ENABLED`, so removing a message would not resolve the deployed read-only behavior. The branch was not deployed; B001/B003/B004/B005 remain browser-unverified. A navigation transition showed a temporary old-page state after the URL/title changed, but black frames were not captured and no root cause is claimed.

The later local navigation patch keeps V3 theme tokens through preview child route changes. A fixture browser regression assertion passed and checked the dark document canvas. Full preview fixture checks passed (69 cases); authenticated route checks timed out because this worktree has no local Supabase configuration, and the suite was stopped. This does not verify a five-role authenticated transition or production black-flicker resolution.

KPI detail source audit found the previous B004 local fix still redirected to the classic `/target-kpi` route. The latest local change loads live indicator/realisasi rows directly in the SPV/Leader dialog with the authenticated Supabase client and links only to `/preview-dashboard/kpi-v3`. The read is scoped to the current period and selected user IDs; database RLS remains the authorization boundary. No browser verification is claimed for this change.

Final local code: 479/479 Vitest tests, ESLint `--quiet`, TypeScript typecheck, local RLS runner, and Next.js production build (65/65 generated pages) passed.

Live SPV/Leader timeline regression B001, SPV team detail crash B003, Leader KPI fixture leak B004, and Leader insight crash B005 were confirmed against production. The classic dashboard and full V3 feature parity were not compared in browser. E2E suite was not run because no safe test target was supplied. No claim is made for production behavior of the local fixes.
