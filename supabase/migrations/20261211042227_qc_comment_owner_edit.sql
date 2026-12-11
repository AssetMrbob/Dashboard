-- Keep annotation ownership independent of client supplied author names.
create or replace function public.qc_stamp_annotation_authors()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.decision is null and new.decision is not null then
    select coalesce(jsonb_agg(a.value || jsonb_build_object('authorId', new.reviewed_by::text) order by a.ordinality), '[]'::jsonb)
      into new.annotations
      from jsonb_array_elements(new.annotations) with ordinality as a(value, ordinality);
  end if;
  return new;
end $$;
create trigger qc_rounds_stamp_authors before update on public.qc_rounds
  for each row execute function public.qc_stamp_annotation_authors();

create or replace function public.qc_change_annotation(p_round uuid, p_annotation text, p_text text)
returns void language plpgsql security definer set search_path = public as $$
declare
  rd public.qc_rounds;
  target jsonb;
  changed jsonb;
begin
  if auth.uid() is null or public.my_role() is null then raise exception 'Akun tidak aktif atau belum masuk'; end if;
  select * into rd from public.qc_rounds where id = p_round for update;
  if not found or rd.decision is null then raise exception 'Putaran QC tidak ditemukan'; end if;
  select a.value into target from jsonb_array_elements(rd.annotations) a(value)
    where a.value->>'id' = p_annotation;
  if target is null then raise exception 'Komentar tidak ditemukan'; end if;
  if coalesce(target->>'authorId', rd.reviewed_by::text) <> auth.uid()::text
     or rd.reviewed_by <> auth.uid() then
    raise exception 'Hanya pembuat komentar yang boleh mengubahnya';
  end if;
  if p_text is not null and (length(btrim(p_text)) = 0 or length(btrim(p_text)) > 500) then
    raise exception 'Panjang komentar harus 1–500 karakter';
  end if;
  select coalesce(jsonb_agg(case when a.value->>'id' = p_annotation
      then a.value || jsonb_build_object('text', btrim(p_text), 'editedAt', now())
      else a.value end order by a.ordinality) filter (where p_text is not null or a.value->>'id' <> p_annotation), '[]'::jsonb)
    into changed from jsonb_array_elements(rd.annotations) with ordinality a(value, ordinality);
  if rd.decision = 'revisi' and btrim(rd.keterangan) = '' and cardinality(rd.kategori) = 0
     and jsonb_array_length(changed) = 0 then
    raise exception 'Revisi harus memiliki setidaknya satu catatan';
  end if;
  update public.qc_rounds set annotations = changed where id = rd.id;
end $$;
revoke all on function public.qc_change_annotation(uuid, text, text) from public, anon;
grant execute on function public.qc_change_annotation(uuid, text, text) to authenticated;
