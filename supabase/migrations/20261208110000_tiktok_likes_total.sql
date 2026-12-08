-- Absen Leader: total likes akun (TikTok) dicatat manual per hari.
-- Pertumbuhan = total hari ini dikurangi catatan terakhir sebelumnya.
-- Additive: kolom nullable; RLS follower_metrics yang ada tetap berlaku.
-- ingest_metricool hanya meng-update kolom yang disebut, jadi kolom ini tidak tertimpa.
alter table public.follower_metrics
  add column if not exists likes_count bigint check (likes_count is null or likes_count >= 0);
