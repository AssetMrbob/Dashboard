# Access Management — draft UI, not an authorization rollout

This branch adds a V3 sidebar page under Administrasi, using current active profile and team rows. Its navigation-derived checkbox seed is an estimate, not an authorization audit. Draft changes are stored in the current admin browser only; no production policy is changed.

Required before activation:
- inventory all actual route variants, tabs, server actions, APIs, RPCs, storage and RLS; distinguish public / development routes;
- persist rules in database with admin-only writes, audit log and transaction/version protection;
- enforce the draft inheritance resolver at authorization boundaries: explicit member > explicit role > explicit team > member navigation seed. Preserve actual team/row limits. Verify immutable super-admin access;
- implement shared authorization at server routes/actions and restrictive RLS/RPC/storage boundaries, not just menu filtering;
- migrate current permissions without escalation; validate direct URL/API, cross-team, revocation, mobile, theme, and keyboard behavior;
- obtain approval of preview before production deployment.

Division currently displays existing team records because the existing Profile/Team schema has no separate division ID.

Draft inheritance is now calculated on every render, including unsaved changes. Clicking back to the inherited value removes the explicit rule. Existing saved individual overrides are preserved. Access Management is protected for non-admins and linked under Administrasi; the original settings URL redirects to the new route.
