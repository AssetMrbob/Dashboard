-- Trigger dijalankan oleh tabel; akun aplikasi tidak perlu memanggil fungsinya.
revoke execute on function public.marketing_request_set_completed_at() from public, anon, authenticated;
revoke execute on function public.marketing_request_set_received_on() from public, anon, authenticated;
