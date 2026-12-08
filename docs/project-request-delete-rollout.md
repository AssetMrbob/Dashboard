# Delete project request — draft rollout

Scope: delete completed request-linked project only for SPV (super_admin). Preserve marketing_requests, tracking, and existing RLS for all other projects. Project task/member FK cascades are existing behavior. No request record is deleted. Active requests and staff/leader request-project deletes remain prohibited.

Database draft: docs/project-request-delete-guard.sql. Generate a real migration with `supabase migration new allow_spv_delete_completed_request_project` in the local checkout, copy SQL into it, and create rollback restoring guard_delete_request_project from 20261126114106_0022_marketing_requests.sql. The draft file is intentionally outside migrations; CLI unavailable in the editing environment.

Before merge: apply to disposable local/staging DB; verify SPV completed project with completed source request deletes exactly one project; request and tracking remain, tasks/members cascade; SPV active project denied; leader/PIC/anon denied even via direct API; ordinary project deletion unchanged; cancellation no-op; modal closes and board refreshes only on success; full page navigation works; reload request tracking, confirm no unwanted email; check concurrent status change and existing foreign keys; run lint, tests, build, database advisors and preview. Do not deploy frontend before DB migration.

No live deletion or migration was executed.
