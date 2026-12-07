-- Pengirim notifikasi (tampilan ala WhatsApp: foto + nama pengirim).
-- Default auth.uid(): fungsi pembuat notifikasi (qc_*, booking, dll.) dipanggil oleh akun
-- pelaku, jadi kolom terisi otomatis tanpa mengubah fungsi-fungsi itu. Notifikasi dari cron
-- (mis. pengingat laporan 16.00) tidak punya pelaku → null → tampil sebagai sistem.
alter table public.notifications
  add column if not exists actor_id uuid references public.profiles(id) on delete set null default auth.uid();

-- Isi pengirim notifikasi QC lama yang isinya diawali nama pengirim ("Bayu mengajukan ...").
update public.notifications n
   set actor_id = p.id
  from public.profiles p
 where n.actor_id is null
   and n.kind like 'qc\_%'
   and n.body like p.nickname || ' %';

-- Rollback:
--   alter table public.notifications drop column if exists actor_id;
