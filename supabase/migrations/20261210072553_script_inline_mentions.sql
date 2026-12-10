-- Inline mentions are stored in BlockNote JSON. Notify newly added recipients once
-- per document save, not on ordinary typing, metadata updates, or anonymous share edits.
create function creative_collaboration_private.inline_mention_ids(p_content jsonb)
returns table(user_id text) language sql immutable set search_path='' as $$
 select distinct node->'props'->>'userId'
 from pg_catalog.jsonb_path_query(coalesce(p_content,'[]'::jsonb),'lax $.** ? (@.type == "scriptMention")'::jsonpath) node
 where node->'props'->>'userId' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
$$;
revoke all on function creative_collaboration_private.inline_mention_ids(jsonb) from public,anon,authenticated;

create function creative_collaboration_private.inline_mention_event()
returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); old_content jsonb:='[]'::jsonb; kind text; destination text; category text:='konten'; sender_name text;
begin
 if actor is null or public.my_role() is null then return new;end if;
 if tg_op='UPDATE' then
  if new.content is not distinct from old.content then return new;end if;
  old_content:=old.content;
 end if;
 if tg_table_name='content_items' then
  kind:='content'; destination:='/naskah/'||new.id::text;
 elsif tg_table_name='ad_scripts' then
  kind:='ad';
  if new.request_id is not null then destination:='/request/'||new.request_id::text; category:='request';
  else destination:='/naskah/ads/'||new.id::text;end if;
 else return new;end if;
 select p.nickname into sender_name from public.profiles p where p.id=actor and p.active;
 if sender_name is null then return new;end if;
 insert into public.notifications(user_id,kind,title,body,link,actor_id)
 select allowed.id,category,'Ditag di naskah: '||new.title,sender_name||' menandai kamu langsung di isi naskah.',destination,actor
 from creative_collaboration_private.mention_people(kind,new.id) allowed
 join creative_collaboration_private.inline_mention_ids(new.content) added on added.user_id=allowed.id::text
 where allowed.id<>actor and not exists(select 1 from creative_collaboration_private.inline_mention_ids(old_content) prior where prior.user_id=added.user_id);
 return new;
end $$;
revoke all on function creative_collaboration_private.inline_mention_event() from public,anon,authenticated;
create trigger script_inline_mention_event after insert or update of content on public.content_items for each row execute function creative_collaboration_private.inline_mention_event();
create trigger ad_inline_mention_event after insert or update of content on public.ad_scripts for each row execute function creative_collaboration_private.inline_mention_event();
