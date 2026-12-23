-- Kategori koreksi QC tambahan buatan Leader (Owner, 23 Des 2026).
-- Leader/Super Admin bisa menambah chip kategori di panel QC; dipakai bersama semua penilai.
-- scope: 'desain' | 'video' | 'naskah:sosmed' | 'naskah:marketing' (sama dengan daftar bawaan di src/lib/qc.ts).
-- Rollback: drop table public.qc_custom_categories;
create table if not exists public.qc_custom_categories (
  id         uuid primary key default gen_random_uuid(),
  scope      text not null check (scope in ('desain','video','naskah:sosmed','naskah:marketing')),
  name       text not null check (char_length(btrim(name)) between 1 and 40),
  created_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create unique index if not exists qc_custom_categories_scope_name_idx on public.qc_custom_categories (scope, lower(btrim(name)));

alter table public.qc_custom_categories enable row level security;
create policy qc_custom_categories_read on public.qc_custom_categories
  for select to authenticated using (public.my_role() is not null);
create policy qc_custom_categories_insert on public.qc_custom_categories
  for insert to authenticated with check (created_by = auth.uid() and public.my_role() in ('leader','super_admin'));
create policy qc_custom_categories_delete on public.qc_custom_categories
  for delete to authenticated using (created_by = auth.uid() or public.my_role() = 'super_admin');
grant select, insert, delete on public.qc_custom_categories to authenticated;
