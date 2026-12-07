-- Pengaturan opsi dropdown konten ala Notion (urutan, warna, nama tampilan). Sudah diterapkan di produksi 7 Des 2026.
-- Rollback: drop table public.content_option_settings;
create table if not exists public.content_option_settings (
  property text not null check (property in ('pillar','format','script_status','content_status','thumbnail_status','production_status')),
  value text not null check (char_length(value) between 1 and 120),
  label text check (label is null or char_length(label) between 1 and 120),
  color text check (color is null or color in ('gray','brown','orange','amber','yellow','green','blue','purple','pink','red')),
  position integer not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (property, value)
);
alter table public.content_option_settings enable row level security;
create policy content_option_settings_read on public.content_option_settings for select to authenticated using (public.my_role() is not null);
create policy content_option_settings_insert on public.content_option_settings for insert to authenticated with check (public.is_sosmed_member());
create policy content_option_settings_update on public.content_option_settings for update to authenticated using (public.is_sosmed_member()) with check (public.is_sosmed_member());
create policy content_option_settings_delete on public.content_option_settings for delete to authenticated using (public.is_sosmed_member());
grant select, insert, update, delete on public.content_option_settings to authenticated;
