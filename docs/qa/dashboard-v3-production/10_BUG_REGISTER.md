# Bug register

| ID | Module | Severity | Issue/root cause | Fix applied | Changed files | Regression test | Final status | Evidence |
|---|---|---|---|---|---|---|---|---|
| B001 | SPV/Leader reporting timeline | P1 | Live timeline omitted live props and fell back to fixture members, dates, reports, today | Passed live data through SPV, Leader and insight views; Leader loader now carries reports | `spv3-live-dashboard.tsx`, `leader-dashboard.tsx`, `insight-detail.tsx`, `leader-types.ts`, `leader-loader.ts` | 28 targeted tests, 477 full unit tests, typecheck, build pass; browser retest pending | FIXED, not VERIFIED | Production SPV AX showed 3 Dec heading and “Hari ini (30 Nov)” fixture legend |
| B002 | Migration tracking | P2 | Local booking SQL version `20261203015944` differs from production history `20261203021009`; equivalent SQL not proven | None; avoid renaming/applying migration without cross-environment reconciliation | None | Production RPC and GiST constraint presence checked | BLOCKED | Supabase production migration list and schema metadata |

No P0 or P3 defect was confirmed. No other suspected issue is represented as a proven bug.
