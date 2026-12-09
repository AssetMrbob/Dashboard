begin;
alter table public.todos add column if not exists work_url text;
alter table public.todos add constraint todos_work_url_http check(work_url is null or (char_length(work_url)<=2048 and work_url ~* '^https?://[^[:space:]]+$'));
commit;
