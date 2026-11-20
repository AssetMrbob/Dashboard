-- Tampilan ala Notion: kolom "Jam" di to-do + arsip project.
alter table public.todos add column if not exists start_time time;
create index if not exists todos_user_date_time_idx on public.todos(user_id, date, start_time);

-- Target Mingguan tampilan board ala Notion: arsip manual (tidak ada reset otomatis).
alter table public.projects add column if not exists archived boolean not null default false;
create index if not exists projects_archived_idx on public.projects(user_id, archived);
