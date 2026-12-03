# Remaining work and release procedure

1. B002 production equivalence is verified and the local filename now matches production history. If a separate staging database is introduced, compare its migration history before applying booking DDL.
2. Provide safe staging or disposable QA records and authorized sessions for five roles. Run UI, direct URL, API/RPC, persistence, and cross-team tests for all modules in `02_FUNCTIONAL_QC.md`.
3. Deploy this branch to a nonproduction preview with staging Supabase; browser retest B001 in SPV and both Leader roles, B003 team detail, B004 live KPI detail navigation, and B005 Leader insight detail.
4. Complete owner visual QC and responsive light/dark matrix. Fix only reproduced defects, then rerun relevant tests and final full suite.
5. Review diff and release candidate; merge/deploy only after owner approval. Postdeploy smoke must confirm the new SHA, current-day timeline, and working team detail. Rollback to production deployment `dpl_6hjfVJm6vdhvHEujmTAaDfgkqjAG` if the release regresses. No database migration is included in this branch.
