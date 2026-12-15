# Dashboard realtime synchronization rollout

The production audit on 15 December 2026 found that only notifications were published to Supabase Realtime and the script editor adopted new metadata but not document blocks. Fix branch uses private Broadcast invalidation, two logical channels on one browser client, same-account BroadcastChannel relay, scoped route revalidation and client-only refresh listeners. Local drafts keep their old concurrency token until saved or explicitly reconciled. Existing RLS remains authoritative.

The SQL candidate is in `supabase/drafts/dashboard_realtime_invalidation.sql`. It must be tested on a disposable database with Realtime installed before applying to production. Shared messages contain only a coarse module scope; no row/actor/team IDs, operation or content. Personal notification, meeting and AI/admin events are sent only on private user topics. Shared scopes still reveal coarse internal activity timing to active users: review this with the security owner before release. No grants on application tables are changed.

Acceptance (not yet executed):
- Three distinct authenticated sessions with the same script open; Dewi revises, Cindy saves and resubmits, Dewi sees latest text and ACC, Zakki sees latest approved version without reload.
- Multiple Electron tabs and browser tabs, same and different users; a hidden or suspended tab revalidates immediately when activated. No hard page reload.
- QC image/video revision and ACC, project board and document, todo, report, request, calendar, booking, notification, KPI, and other scoped server surfaces; verify list and open detail, inserts/updates/deletes and role revocations.
- Dirty script and project drafts, simultaneous saves, stale approvals rejected, comments and annotations, disabled users, QA-only role, no private meeting or notification signal to other users, reconnect/offline, background tab.
- Verify private channel joins and actual delivery; RLS and CI/typecheck/lint/build. Simulate unavailable Realtime, verify focus and fallback.
- Verify production migration history and Vercel source SHA; apply only reviewed additive migration after staging, rename to recorded migration version. Rollback by dropping only the dashboard_invalidate triggers on listed tables, dashboard_receive_invalidation policy and two internal functions/schema. Frontend revert independently. Do not change RLS, production data, or KPI definitions.

Known boundaries: browser/OS suspension prevents guaranteed background execution; visible tabs should receive invalidation promptly, suspended tabs reconcile on activation. Client-specific active edit modes intentionally defer remote replacement. External analytics refresh from database ingests, not direct external requests. Full authenticated end-to-end verification and production release are outstanding.
