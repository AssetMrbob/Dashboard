create or replace function public.notify_new_marketing_request() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.external_source is null then
    insert into public.notifications (user_id, kind, title, body, link)
    select leader_id, 'request', 'Request baru menunggu crosscheck',
      new.division || ': ' || new.title, '/request?r=' || new.id
    from public.teams where slug = 'marketing' and leader_id is not null;
  end if;
  return new;
end $function$;
