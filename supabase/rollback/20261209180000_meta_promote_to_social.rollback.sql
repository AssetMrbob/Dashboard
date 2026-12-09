drop function if exists public.meta_promote_instagram(text, jsonb);
drop function if exists public.meta_promote_instagram_core(text, jsonb);
update public.social_posts set sumber = 'metricool' where sumber = 'meta';
alter table public.social_posts drop constraint if exists social_posts_sumber_check;
alter table public.social_posts add constraint social_posts_sumber_check check (sumber = 'metricool');
