# Remaining work and release procedure

1. Reconcile B002 migration version and SQL hash across production and every staging database. Do not replay booking DDL blindly.
2. Provide safe staging or disposable QA records and authorized sessions for five roles. Run UI, direct URL, API/RPC, persistence, and cross-team tests for all modules in `02_FUNCTIONAL_QC.md`.
3. Deploy this branch to a nonproduction preview with staging Supabase; browser retest B001 in SPV and both Leader roles, B003 team detail, B004 live KPI detail navigation, and B005 Leader insight detail.
4. Complete owner visual QC and responsive light/dark matrix. Fix only reproduced defects, then rerun relevant tests and final full suite.
5. Review diff and release candidate; merge/deploy only after owner approval. Postdeploy smoke must confirm the new SHA, current-day timeline, and working team detail. Rollback to production deployment `dpl_6hjfVJm6vdhvHEujmTAaDfgkqjAG` if the release regresses. No database migration is included in this branch.
