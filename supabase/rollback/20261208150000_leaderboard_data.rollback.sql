-- Rollback 20261208150000_leaderboard_data: leaderboard kembali mengikuti RLS (staff hanya skor sendiri).
drop function if exists public.leaderboard_data(uuid);
