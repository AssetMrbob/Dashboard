-- Rollback 20261208120200_public_booking_delete_restore.
-- PERHATIAN: riwayat hapus (take_booking_deletions) ikut terhapus. Booking yang dihapus tetap 'cancelled'.
-- Ekspor tabelnya dulu bila riwayat perlu disimpan.
drop function if exists public.restore_take_booking(uuid);
drop function if exists booking_private.restore_booking(uuid);
drop function if exists public.delete_public_take_booking(text, uuid, text);
drop function if exists booking_private.public_booking_delete(text, uuid, text);
drop table if exists public.take_booking_deletions;
