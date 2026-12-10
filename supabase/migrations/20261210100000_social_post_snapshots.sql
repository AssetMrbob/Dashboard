-- Riwayat harian metrik tiap postingan, supaya bisa terlihat konten mana yang sedang naik (termasuk konten lama).
create table if not exists public.social_post_snapshots (
  platform text not null,
  post_key text not null,
  snapshot_date date not null,
  views integer,
  reach integer,
  likes integer,
  comments integer,
  shares integer,
  saves integer,
  updated_at timestamptz not null default now(),
  primary key (platform, post_key, snapshot_date)
);
alter table public.social_post_snapshots enable row level security;
drop policy if exists sps_read on public.social_post_snapshots;
create policy sps_read on public.social_post_snapshots for select to authenticated using (my_role() is not null);

create or replace function public.social_post_snapshot_trg() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.social_post_snapshots (platform, post_key, snapshot_date, views, reach, likes, comments, shares, saves)
  values (new.platform, new.post_key, (now() at time zone 'Asia/Jakarta')::date, new.views, new.reach, new.likes, new.comments, new.shares, new.saves)
  on conflict (platform, post_key, snapshot_date) do update
    set views = excluded.views, reach = excluded.reach, likes = excluded.likes, comments = excluded.comments,
        shares = excluded.shares, saves = excluded.saves, updated_at = now();
  return new;
end $$;

revoke all on function public.social_post_snapshot_trg() from public, anon, authenticated;

drop trigger if exists social_post_snapshot on public.social_posts;
create trigger social_post_snapshot after insert or update of views, reach, likes, comments, shares, saves on public.social_posts
  for each row execute function public.social_post_snapshot_trg();

-- Titik awal: nilai saat ini.
insert into public.social_post_snapshots (platform, post_key, snapshot_date, views, reach, likes, comments, shares, saves)
select platform, post_key, (now() at time zone 'Asia/Jakarta')::date, views, reach, likes, comments, shares, saves from public.social_posts
on conflict do nothing;
