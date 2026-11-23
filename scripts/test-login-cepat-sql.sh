#!/usr/bin/env bash
# Uji supabase/uji/atur_password_login_cepat.sql di Postgres 16 lokal sementara (butuh root/postgres seperti test-rls.sh).
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN=/usr/lib/postgresql/16/bin
TMP="$(mktemp -d)"; chown postgres "$TMP"; AS=(runuser -u postgres --)
trap '"${AS[@]}" $PGBIN/pg_ctl -D "$TMP/data" -m immediate stop >/dev/null 2>&1; rm -rf "$TMP"' EXIT
"${AS[@]}" $PGBIN/initdb -D "$TMP/data" -U postgres -A trust >/dev/null
"${AS[@]}" $PGBIN/pg_ctl -D "$TMP/data" -o "-k $TMP -p 54330 -c listen_addresses=''" -l "$TMP/log" -w start >/dev/null
P=(psql -h "$TMP" -p 54330 -U postgres -d postgres -q)
"${P[@]}" -v ON_ERROR_STOP=1 -f $ROOT/supabase/tests/_local_stub.sql
for f in $ROOT/supabase/migrations/*.sql; do "${P[@]}" -v ON_ERROR_STOP=1 -f $f; done
"${P[@]}" -v ON_ERROR_STOP=1 <<'SQL'
do $$ declare r record; begin
for r in select * from (values ('Bayu','super_admin',null),('Dewi','leader','sosmed'),('Mario','member','sosmed'),('Cindy','member','sosmed'),('Sulton','member','sosmed'),('Zakki','member','sosmed'),('Ilham','leader','marketing'),('Reni','member','marketing'),('Amar','member','marketing'),('Alin','member','marketing')) t(n,r,t) loop
 perform public.admin_create_user(lower(r.n)||'@asli.id','passwordlama123',r.n,r.n,'x',r.r::public.app_role,(select id from public.teams where slug=r.t),true);
end loop; end $$;
create table h0 as select email, encrypted_password from auth.users;
SQL
F=$ROOT/supabase/uji/atur_password_login_cepat.sql
echo "--- 1. placeholder (harus gagal)"; "${P[@]}" -v ON_ERROR_STOP=1 -f $F 2>&1 | grep -i "error" 
echo "--- 2. password pendek (harus gagal)"; sed "s/GANTI_DENGAN_QUICK_LOGIN_PASSWORD'; /pendek123';/; s/'GANTI_DENGAN_QUICK_LOGIN_PASSWORD';   -- <==/'pendek123';   -- <==/" $F > $TMP/pendek.sql; "${P[@]}" -v ON_ERROR_STOP=1 -f $TMP/pendek.sql 2>&1 | grep -i error
echo "--- hash tidak berubah setelah gagal:"; "${P[@]}" -tA -c "select count(*) from auth.users u join h0 using(email) where u.encrypted_password=h0.encrypted_password"
echo "--- 3. password valid"; sed "s/'GANTI_DENGAN_QUICK_LOGIN_PASSWORD';   -- <==/'0123456789abcdef0123';   -- <==/" $F > $TMP/ok.sql; "${P[@]}" -v ON_ERROR_STOP=1 -f $TMP/ok.sql 2>&1
echo "--- hash berubah (harus 10):"; "${P[@]}" -tA -c "select count(*) from auth.users u join h0 using(email) where u.encrypted_password<>h0.encrypted_password"
echo "--- password cocok (harus 10):"; "${P[@]}" -tA -c "select count(*) from auth.users where encrypted_password = extensions.crypt('0123456789abcdef0123', encrypted_password)"
echo "--- 4. akun hilang -> gagal & tanpa perubahan"; "${P[@]}" -c "update public.profiles set active=false where nickname='Alin'"; "${P[@]}" -v ON_ERROR_STOP=1 -f $TMP/ok.sql 2>&1 | grep -i error
