-- Correct the QA wrapper variable name; the original migration was already applied.
create or replace function public.qc_submit(
  p_title text,p_type public.qc_type,p_format text,p_leader uuid,p_url text,p_note text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_item_id uuid;
begin
  if public.is_qa_only() then
    if not exists(select 1 from public.profiles p where p.id = p_leader and p.active and p.role = 'super_admin' and p.nickname = 'Bayu') then
      raise exception 'Karya QA hanya boleh dikirim ke Bayu';
    end if;
    if p_type = 'naskah' and p_url ~* '/scripts-v3/' then
      raise exception 'Naskah QA tidak boleh merujuk naskah produksi';
    end if;
  end if;
  v_item_id := public.qc_submit_regular(p_title,p_type,p_format,p_leader,p_url,p_note);
  if public.is_qa_only() then
    update public.qc_items set layer = 2 where id = v_item_id;
    update public.qc_rounds set layer = 2 where qc_rounds.item_id = v_item_id;
  end if;
  return v_item_id;
end $$;
