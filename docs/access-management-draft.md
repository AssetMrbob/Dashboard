# Access Management — draft UI, not an authorization rollout

This branch adds a real V3 settings page, using current active profile and team rows. Its navigation-derived checkbox seed is an estimate, not an authorization audit. Draft changes are stored in the current admin browser only; no production policy is changed.

Required before activation:
- inventory all actual route variants, tabs, server actions, APIs, RPCs, storage and RLS; distinguish public / development routes;
- persist rules in database with admin-only writes, audit log and transaction/version protection;
- define division/role/member inheritance with explicit overrides and immutable super-admin protection; enforce view prerequisite for edit and existing team/row limits;
- implement shared authorization at server routes/actions and restrictive RLS/RPC/storage boundaries, not just menu filtering;
- migrate current permissions without escalation; validate direct URL/API, cross-team, revocation, mobile, theme, and keyboard behavior;
- obtain approval of preview before production deployment.

Division currently displays existing team records because the existing Profile/Team schema has no separate division ID.
