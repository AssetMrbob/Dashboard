create or replace function public.notify_new_marketing_request()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.external_source is null then
    insert into public.notifications (user_id, kind, title, body, link)
    select distinct p.id, 'request', 'Request baru menunggu crosscheck',
      left(new.division || ': ' || new.title, 300), '/request?r=' || new.id
    from public.profiles p
    where p.active and (
      p.role = 'super_admin'
      or p.id = (select leader_id from public.teams where slug = 'marketing')
    );
  end if;
  return new;
end $function$;
