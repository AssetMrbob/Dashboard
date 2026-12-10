-- Booking-only permissions: leaders and SPV can manage all bookings.
-- Allow existing public equipment-only bookings to remain without a person when edited.
do $migration$
declare
  d text;
  old_access constant text := 'if not found or not public.can_access(current_row.created_by,current_row.team_id) then';
  new_access constant text := 'if not found or (actor_role not in (''leader'',''super_admin'') and not public.can_access(current_row.created_by,current_row.team_id)) then';
  old_people constant text := '(cardinality(p_people)>30 or (cardinality(p_people)=0 and not (p_id is not null and p_status=''cancelled'')))';
  new_people constant text := '(cardinality(p_people)>30 or (cardinality(p_people)=0 and p_id is null))';
  anchor constant text := 'if current_row.updated_at is distinct from p_expected then';
  extra constant text := 'if cardinality(p_people)=0 and p_status<>''cancelled'' and (current_row.created_by is not null or current_row.team_id is not null or cardinality(p_units)=0) then raise exception ''Pilih minimal satu person untuk booking internal atau alat untuk booking publik'' using errcode=''22023''; end if;';
begin
  d := pg_get_functiondef('booking_private.save_booking(uuid,timestamptz,text,text,timestamptz,timestamptz,text[],uuid[],text)'::regprocedure);
  if position(new_access in d)>0 and position(new_people in d)>0 and position(extra in d)>0 then return; end if;
  if position(old_access in d)=0 or position(old_people in d)=0 or position(anchor in d)=0 then
    raise exception 'Unexpected booking function; inspect before applying';
  end if;
  d := replace(replace(replace(d,old_access,new_access),old_people,new_people),anchor,extra||E'\n    '||anchor);
  execute d;
end $migration$;
