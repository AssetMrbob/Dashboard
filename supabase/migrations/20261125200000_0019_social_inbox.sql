-- Snapshot komentar dan DM dari Metricool. Hanya koneksi server yang boleh menulis.
create table if not exists public.social_inbox (
  platform text not null check (platform in ('instagram', 'tiktok')),
  kind text not null check (kind in ('comment', 'dm')),
  external_id text not null check (length(external_id) between 1 and 200),
  post_url text check (post_url is null or (length(post_url) <= 1000 and post_url ~* '^https://[^[:space:]]+$')),
  author_name text not null default '' check (length(author_name) <= 200),
  body text not null default '' check (length(body) <= 5000),
  received_at timestamptz not null,
  reply_status text not null check (reply_status in ('pending', 'replied')),
  replied_at timestamptz,
  fetched_at timestamptz not null default now(),
  primary key (platform, kind, external_id),
  check (kind = 'comment' or platform = 'instagram'),
  check (replied_at is null or replied_at >= received_at),
  check (reply_status = 'replied' or replied_at is null)
);

create index if not exists social_inbox_queue_idx on public.social_inbox (platform, kind, reply_status, received_at desc);
alter table public.social_inbox enable row level security;
create policy social_inbox_read on public.social_inbox for select to authenticated
  using (public.my_role() = 'super_admin' or public.my_team_id() = (select id from public.teams where slug = 'sosmed'));
revoke all on public.social_inbox from anon;
grant select on public.social_inbox to authenticated;
revoke insert, update, delete, truncate on public.social_inbox from authenticated;

-- Payload hanya boleh berasal dari pembaca inbox yang mengirim status balasan eksplisit.
-- Contoh: {"items":[{"platform":"instagram","kind":"comment","id":"123",
--   "post_url":"https://www.instagram.com/p/abc/","author":"nama","body":"...",
--   "received_at":"2026-11-25T08:00:00+07:00","reply_status":"pending"}]}
create or replace function public.ingest_social_inbox(payload jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare
  item jsonb;
  count_items integer := 0;
begin
  if jsonb_typeof(payload) is distinct from 'object'
     or jsonb_typeof(payload->'items') is distinct from 'array'
     or jsonb_array_length(payload->'items') > 500 then
    raise exception 'Payload inbox tidak valid (maksimum 500 item)';
  end if;
  for item in select * from jsonb_array_elements(payload->'items') loop
    if item->>'platform' not in ('instagram', 'tiktok')
       or item->>'kind' not in ('comment', 'dm')
       or (item->>'kind' = 'dm' and item->>'platform' <> 'instagram')
       or item->>'reply_status' not in ('pending', 'replied')
       or nullif(item->>'id', '') is null
       or nullif(item->>'received_at', '') is null then
      raise exception 'Item inbox tidak valid';
    end if;
    insert into public.social_inbox as si
      (platform, kind, external_id, post_url, author_name, body, received_at, reply_status, replied_at)
    values
      (item->>'platform', item->>'kind', item->>'id', nullif(item->>'post_url', ''),
       coalesce(item->>'author', ''), coalesce(item->>'body', ''),
       (item->>'received_at')::timestamptz, item->>'reply_status',
       nullif(item->>'replied_at', '')::timestamptz)
    on conflict (platform, kind, external_id) do update set
      post_url = excluded.post_url,
      author_name = excluded.author_name,
      body = excluded.body,
      received_at = excluded.received_at,
      reply_status = excluded.reply_status,
      replied_at = excluded.replied_at,
      fetched_at = now();
    count_items := count_items + 1;
  end loop;
  return count_items;
end $$;

revoke all on function public.ingest_social_inbox(jsonb) from public, anon, authenticated;
grant execute on function public.ingest_social_inbox(jsonb) to service_role;
