# Dashboard V3 QC — checkpoint

- Current phase: one confirmed live data bug repaired locally; final local tests passed; authenticated module QC remains pending.
- Baseline: production deployment `dpl_6hjfVJm6vdhvHEujmTAaDfgkqjAG`, commit `b35d728e2068c70a59169fe90be9154f0bc412ec` (3 December 2026); branch `fix/v3-comprehensive-qc` starts at the same commit.
- Existing work: eight modified UI files on `codex/rebranding` were left untouched. This worktree has five changed application files plus QA documents.
- Completed checks: Vercel deployment and aliases; main CI; Supabase migration list and public-table RLS metadata; booking RPC and exclusion constraint presence; anonymous login redirect, preview 404, public request required-field validation; SPV overview and To-do page plus member filter; local typecheck, lint, unit tests, RLS runner, and build.
- Pending: authenticated browser workflows for both Leaders and both Staff roles; safe staging mutations and database readback; owner visual and responsive QC; browser retest of local fix after safe deployment.
- Identified bugs: B001 live SPV timeline used fixture data (fixed locally, browser verification pending). B002 migration version discrepancy (`20261203015944` local booking file versus `20261203021009` production history) requires environment reconciliation.
- Verified fixes: none by browser; B001 has passed local tests and build.
- Blockers: a real SPV session was found in Chrome, but no other role sessions or staging target supplied. Production mutations avoided to protect operational records.
- Last successful tests on final code: typecheck; ESLint `--quiet`; 477/477 Vitest; local RLS runner exit 0; Next.js production build 65/65 routes. Initial parallel typecheck raced build artifact regeneration; sequential rerun passed.
- Next steps: obtain authorized QA sessions and staging; run role matrix and safe CRUD readback; reproduce and fix confirmed defects; rerun affected tests and final suite; document release candidate.
