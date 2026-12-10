-- Allow cancellation of an existing booking with no assigned people (public bookings).
-- All other validation, permissions, optimistic locking, notifications and slot release remain unchanged.
do $migration$
declare
  definition text;
  old_check constant text := 'cardinality(p_people) not between 1 and 30';
  new_check constant text := '(cardinality(p_people)>30 or (cardinality(p_people)=0 and not (p_id is not null and p_status=''cancelled'')))';
begin
  definition := pg_get_functiondef('booking_private.save_booking(uuid,timestamptz,text,text,timestamptz,timestamptz,text[],uuid[],text)'::regprocedure);
  if position(new_check in definition)>0 then return; end if;
  if (length(definition)-length(replace(definition,old_check,'')))/length(old_check)<>1 then
    raise exception 'Unexpected booking validation; review current function before applying';
  end if;
  execute replace(definition,old_check,new_check);
end $migration$;
