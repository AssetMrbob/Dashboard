-- Label manual untuk iklan yang datanya ditarik dari API (Google Ads, TikTok Ads).
-- API tidak memberi Produk/Creator/Editor, padahal dipakai untuk aturan Creative Iklan
-- dan KPI winning content. Label diisi sekali per iklan dan berlaku untuk semua periode.
create table if not exists public.ads_api_labels (
  platform text not null check (platform in ('google', 'tiktok')),
  ad_id text not null check (ad_id ~ '^[0-9]{1,30}$'),
  produk text check (produk is null or upper(trim(produk)) in ('HOLIDAY', 'REGULER', '3 BULAN', '2 BULAN', '1 BULAN', '2 MINGGU', 'ROMBONGAN')),
  creator_id uuid references public.profiles(id) on delete set null,
  editor_id uuid references public.profiles(id) on delete set null,
  catatan text check (catatan is null or char_length(catatan) <= 300),
  updated_by uuid references public.profiles(id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (platform, ad_id)
);
create index if not exists ads_api_labels_creator_idx on public.ads_api_labels (creator_id) where creator_id is not null;
create index if not exists ads_api_labels_editor_idx on public.ads_api_labels (editor_id) where editor_id is not null;
alter table public.ads_api_labels enable row level security;

-- Baca: super admin + anggota tim Marketing (sama dengan ads_creative_snapshots).
drop policy if exists ads_api_labels_read on public.ads_api_labels;
create policy ads_api_labels_read on public.ads_api_labels for select to authenticated
  using (
    public.is_super_admin() or
    (public.my_role() is not null and public.my_team_id() = (select id from public.teams where slug = 'marketing'))
  );

-- Tulis: hanya leader Marketing dan super admin (label memengaruhi KPI anggota).
drop policy if exists ads_api_labels_insert on public.ads_api_labels;
create policy ads_api_labels_insert on public.ads_api_labels for insert to authenticated
  with check (public.can_manage_team((select id from public.teams where slug = 'marketing')));
drop policy if exists ads_api_labels_update on public.ads_api_labels;
create policy ads_api_labels_update on public.ads_api_labels for update to authenticated
  using (public.can_manage_team((select id from public.teams where slug = 'marketing')))
  with check (public.can_manage_team((select id from public.teams where slug = 'marketing')));
drop policy if exists ads_api_labels_delete on public.ads_api_labels;
create policy ads_api_labels_delete on public.ads_api_labels for delete to authenticated
  using (public.can_manage_team((select id from public.teams where slug = 'marketing')));
revoke truncate on public.ads_api_labels from anon, authenticated;
revoke all on public.ads_api_labels from anon;

-- Pengisi otomatis siapa & kapan mengubah (tidak bisa dipalsukan dari browser).
create or replace function public.ads_api_labels_stamp() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_by := auth.uid();
  new.updated_at := now();
  if new.produk is not null then new.produk := nullif(upper(trim(new.produk)), ''); end if;
  if new.catatan is not null then new.catatan := nullif(trim(new.catatan), ''); end if;
  return new;
end $$;
revoke all on function public.ads_api_labels_stamp() from public, anon, authenticated;
drop trigger if exists ads_api_labels_stamp on public.ads_api_labels;
create trigger ads_api_labels_stamp before insert or update on public.ads_api_labels
  for each row execute function public.ads_api_labels_stamp();

drop trigger if exists ads_api_labels_audit on public.ads_api_labels;
create trigger ads_api_labels_audit after insert or update or delete on public.ads_api_labels
  for each row execute function public.audit_trigger();
