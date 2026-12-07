-- Tambah alat "iPhone 13 Sosmed" ke daftar alat yang diizinkan (booking internal & publik).
-- Sudah diterapkan di produksi 7 Des 2026 15:1x WIB. Idempotent.
-- Rollback: jalankan DO block yang sama dengan replace(d, ',''iphone-13-sosmed''', '').
do $m$
declare d text;
begin
  for d in
    select pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='booking_private' and p.proname in ('public_booking_create','save_booking')
  loop
    if position('iphone-13-sosmed' in d)=0 then
      execute replace(d, '''iphone-13-pro'']', '''iphone-13-pro'',''iphone-13-sosmed'']');
    end if;
  end loop;
end $m$;
