begin;
-- Same IG account, same period, shared fallback target. Weights and validated scores stay personal.
create schema if not exists kpi_shared_private;
revoke all on schema kpi_shared_private from public,anon,authenticated;
create or replace function kpi_shared_private.is_ig_follower(n text,u text,d text) returns boolean
language sql immutable set search_path='' as $$ select n~*'pertumbuhan follower' and n!~*'tiktok|youtube' and u='angka' and d='max' $$;
create or replace function kpi_shared_private.sync_ig_follower_target() returns trigger
language plpgsql security definer set search_path='' as $$
declare existing numeric; active boolean;
begin
 if pg_trigger_depth()>1 or not kpi_shared_private.is_ig_follower(new.name,new.unit::text,new.direction::text) then return new; end if;
 select p.start_date>='2026-12-08' and p.status::text<>'arsip' into active from public.periods p where p.id=new.period_id;
 if not coalesce(active,false) then return new;end if;
 select i.target into existing from public.kpi_indicators i where i.period_id=new.period_id and i.id<>new.id and kpi_shared_private.is_ig_follower(i.name,i.unit::text,i.direction::text) order by i.id limit 1;
 if existing is null then return new;end if;
 if tg_op='INSERT' then new.target:=existing;return new;end if;
 if not kpi_shared_private.is_ig_follower(old.name,old.unit::text,old.direction::text) or old.period_id is distinct from new.period_id then new.target:=existing;return new;end if;
 if new.target is distinct from old.target and new.target is distinct from existing and auth.uid() is not null and not public.is_super_admin() then
  raise exception 'Target follower IG bersama hanya dapat diubah SPV' using errcode='42501';
 end if;
 return new;
end $$;
create or replace function kpi_shared_private.propagate_ig_follower_target() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if pg_trigger_depth()>1 or not kpi_shared_private.is_ig_follower(new.name,new.unit::text,new.direction::text) then return new;end if;
 if not exists(select 1 from public.periods p where p.id=new.period_id and p.start_date>='2026-12-08' and p.status::text<>'arsip') then return new;end if;
 if old.target is not distinct from new.target then return new;end if;
 update public.kpi_indicators i set target=new.target where i.period_id=new.period_id and i.id<>new.id and kpi_shared_private.is_ig_follower(i.name,i.unit::text,i.direction::text) and i.target is distinct from new.target;
 return new;
end $$;
revoke all on function kpi_shared_private.is_ig_follower(text,text,text), kpi_shared_private.sync_ig_follower_target(),kpi_shared_private.propagate_ig_follower_target() from public,anon,authenticated;
-- Existing fallback 990 is retained because Mario and Bayu already use it.
update public.kpi_indicators i set target=990 from public.periods p where p.id=i.period_id and p.start_date='2026-12-08' and p.status::text='berjalan' and kpi_shared_private.is_ig_follower(i.name,i.unit::text,i.direction::text) and i.target is distinct from 990;
drop trigger if exists kpi_shared_ig_guard on public.kpi_indicators;
create trigger kpi_shared_ig_guard before insert or update on public.kpi_indicators for each row execute function kpi_shared_private.sync_ig_follower_target();
drop trigger if exists kpi_shared_ig_propagate on public.kpi_indicators;
create trigger kpi_shared_ig_propagate after update of target on public.kpi_indicators for each row execute function kpi_shared_private.propagate_ig_follower_target();
commit;
