-- Keep SPV winning targets exactly equal to team leader targets for active/future periods.
create schema if not exists kpi_phase2_private;
revoke all on schema kpi_phase2_private from public,anon,authenticated;
grant usage on schema kpi_phase2_private to authenticated;
create function kpi_phase2_private.guard_spv_winning_target() returns trigger
language plpgsql security definer set search_path='' as $$
declare wanted text; source_target numeric;
begin
 if not exists(select 1 from public.periods p where p.id=new.period_id and p.start_date>='2026-12-08' and p.status<>'arsip') then return new;end if;
 if not exists(select 1 from public.profiles u where u.id=new.user_id and u.role='super_admin') then return new;end if;
 wanted:=case new.name when 'Winning content sosmed' then 'Winning content seluruh tim' when 'Winning content marketing (iklan)' then 'Winning content / winning ads' else null end;
 if wanted is null then return new;end if;
 select l.target into source_target from public.kpi_indicators l join public.profiles u on u.id=l.user_id and u.role='leader' and u.active join public.teams t on t.id=u.team_id
 where l.period_id=new.period_id and l.name=wanted and ((wanted='Winning content seluruh tim' and t.slug='sosmed') or (wanted='Winning content / winning ads' and t.slug='marketing'));
 if source_target is not null then new.target=source_target;end if;
 return new;
end $$;
create function kpi_phase2_private.propagate_leader_winning_target() returns trigger
language plpgsql security definer set search_path='' as $$
declare dest text;
begin
 if pg_trigger_depth()>1 or not exists(select 1 from public.periods p where p.id=new.period_id and p.start_date>='2026-12-08' and p.status<>'arsip') then return new;end if;
 if not exists(select 1 from public.profiles u where u.id=new.user_id and u.role='leader' and u.active) then return new;end if;
 dest:=case new.name when 'Winning content seluruh tim' then 'Winning content sosmed' when 'Winning content / winning ads' then 'Winning content marketing (iklan)' else null end;
 if dest is not null then
   update public.kpi_indicators i set target=new.target from public.profiles u
   where u.id=i.user_id and u.role='super_admin' and i.period_id=new.period_id and i.name=dest and i.target is distinct from new.target;
 end if;
 return new;
end $$;
revoke all on function kpi_phase2_private.guard_spv_winning_target(),kpi_phase2_private.propagate_leader_winning_target() from public,anon,authenticated;
create trigger kpi_phase2_winning_guard before insert or update of target on public.kpi_indicators for each row execute function kpi_phase2_private.guard_spv_winning_target();
create trigger kpi_phase2_winning_propagate after insert or update of target on public.kpi_indicators for each row execute function kpi_phase2_private.propagate_leader_winning_target();
