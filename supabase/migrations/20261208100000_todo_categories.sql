-- Kategori to-do milik masing-masing user (Owner, 8 Des 2026).
-- Setiap orang bisa menambah kategorinya sendiri dengan mengetik di kolom Kategori.
create table if not exists public.todo_categories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);
create unique index if not exists todo_categories_user_name_idx on public.todo_categories (user_id, lower(btrim(name)));

alter table public.todo_categories enable row level security;
create policy todo_categories_read on public.todo_categories
  for select to authenticated using (public.can_access(user_id, (select p.team_id from public.profiles p where p.id = user_id)));
create policy todo_categories_insert on public.todo_categories
  for insert to authenticated with check (user_id = auth.uid());
create policy todo_categories_delete on public.todo_categories
  for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.todo_categories to authenticated;
