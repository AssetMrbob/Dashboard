-- Official migration. Already applied to production as version 20261203062826 (v4_notification_archive); content verified identical (comment-stripped md5) on 2026-12-03. Do not re-run on production.
-- Preserve every existing notification and its read state.
alter table public.notifications add column if not exists archived_at timestamptz;
create index if not exists notifications_user_archived_created_idx
 on public.notifications(user_id,archived_at,created_at desc);
-- Existing notifications_own_read/update/delete policies protect each user's rows.
-- Limit authenticated updates to state fields; server-owned producers remain unchanged.
revoke update on public.notifications from authenticated;
grant update(read_at,archived_at) on public.notifications to authenticated;
