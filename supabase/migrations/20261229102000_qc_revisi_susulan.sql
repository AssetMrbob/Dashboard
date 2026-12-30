-- Owner 29 Des 2026: penilai bisa menambah revisi yang kelewat setelah "Kirim revisi", selama tim belum mengirim hasilnya.
-- Menempel pada putaran yang sama: keputusan, jenis Minor/Major, hitungan revisi, dan skor KPI TIDAK berubah.
create or replace function public.qc_add_annotations(p_round uuid, p_annotations jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  it public.qc_items; rd public.qc_rounds; a jsonb; actor text; tambahan jsonb := '[]'::jsonb; n int;
begin
  select p.nickname into actor from public.profiles p where p.id = auth.uid() and p.active;
  if actor is null then raise exception 'Akun tidak aktif atau belum masuk'; end if;
  -- Urutan kunci sama dengan qc_review: karya dulu, baru putaran.
  select i.* into it from public.qc_items i
    where i.id = (select r.item_id from public.qc_rounds r where r.id = p_round) for update;
  if not found then raise exception 'Putaran QC tidak ditemukan'; end if;
  if not public.qc_can_review(it.id) then raise exception 'Hanya penilai karya ini yang bisa menambah revisi'; end if;
  select r.* into rd from public.qc_rounds r where r.id = p_round for update;
  if it.status <> 'revisi' or rd.decision is distinct from 'revisi' or rd.layer <> it.layer
     or exists (select 1 from public.qc_rounds r where r.item_id = it.id and r.layer = rd.layer and r.round_no > rd.round_no) then
    raise exception 'Tim sudah mengirim hasil revisi. Muat ulang, lalu beri revisi di putaran terbaru';
  end if;
  if rd.reviewed_by is distinct from auth.uid() then raise exception 'Hanya penilai yang meminta revisi ini yang bisa menambahnya'; end if;
  if jsonb_typeof(p_annotations) is distinct from 'array' then raise exception 'Isi revisi tidak valid'; end if;
  n := jsonb_array_length(p_annotations);
  if n < 1 or n + jsonb_array_length(rd.annotations) > 100 then raise exception 'Jumlah revisi harus 1 sampai 100'; end if;
  for a in select value from jsonb_array_elements(p_annotations) loop
    if jsonb_typeof(a) is distinct from 'object'
       or length(coalesce(a->>'id', '')) not between 1 and 64
       or length(btrim(coalesce(a->>'text', ''))) not between 1 and 500
       or jsonb_typeof(a->'x') is distinct from 'number' or jsonb_typeof(a->'y') is distinct from 'number' then
      raise exception 'Isi revisi tidak valid';
    end if;
    if exists (select 1 from jsonb_array_elements(rd.annotations || tambahan) e where e.value->>'id' = a->>'id') then
      raise exception 'Revisi ini sudah terkirim';
    end if;
    tambahan := tambahan || jsonb_build_array(a || jsonb_build_object('text', btrim(a->>'text'), 'author', actor,
      'authorId', auth.uid()::text, 'createdAt', now(), 'addedAt', now(), 'resolved', false));
  end loop;
  update public.qc_rounds set annotations = rd.annotations || tambahan where id = rd.id;
  insert into public.notifications(user_id, kind, title, body, link, actor_id)
  select it.creator_id, 'qc_revisi', 'Revisi tambahan' || case when it.layer = 2 then ' (SPV)' else '' end || ': ' || left(it.title, 100),
    n || ' revisi baru: ' || left(tambahan->0->>'text', 250), qc_activity_private.context_link(it.id), auth.uid()
  where it.creator_id <> auth.uid();
end $$;
revoke all on function public.qc_add_annotations(uuid, jsonb) from public, anon;
grant execute on function public.qc_add_annotations(uuid, jsonb) to authenticated;
