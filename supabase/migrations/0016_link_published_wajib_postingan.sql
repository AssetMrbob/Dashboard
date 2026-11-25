-- =====================================================================
-- 0016 — Konten Published wajib memakai link postingan asli.
-- Keputusan Owner 25 Nov 2026: Kalender Konten adalah sumber utama, data
-- Metricool tersambung lewat link. Link Published harus bisa dicocokkan:
--   instagram : instagram.com/p|reel|tv/<kode>
--   tiktok    : tiktok.com/.../video/<angka>
--   ig_story  : link instagram.com apa pun
--   youtube   : bebas (sudah dijaga http(s) di 0009/0010)
-- Constraint published_needs_link (0009) tetap berlaku (link tidak boleh kosong).
-- =====================================================================

create or replace function public.content_items_published_link_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.content_status is distinct from 'published' then return new; end if;
  if new.platform in ('instagram', 'tiktok') and public.social_post_key(new.post_url) is null then
    raise exception 'Konten Published wajib memakai link postingan % yang asli.',
      case new.platform when 'instagram' then 'Instagram (/p/ atau /reel/)' else 'TikTok (/video/)' end;
  end if;
  if new.platform = 'ig_story' and coalesce(new.post_url, '') !~* '^https?://(www\.)?instagram\.com/' then
    raise exception 'Konten IG Story Published wajib memakai link dari instagram.com.';
  end if;
  return new;
end $$;

revoke all on function public.content_items_published_link_guard() from public, anon, authenticated;

create trigger content_items_published_link_guard
  before insert or update of content_status, post_url, platform on public.content_items
  for each row execute function public.content_items_published_link_guard();
