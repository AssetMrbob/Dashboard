import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SocialDaily } from "@/lib/performa";
import { muatIklanApi } from "@/lib/integrasi/sumber";
import { pisahMarketing, rentangHari, ringkasIklan, type AdLabel, type ApiAdDaily } from "@/lib/integrasi/ads-api";
import { addDays } from "@/lib/date";
import { ringkasIklanCepat, ringkasSosmed, type PostRingkas, type RingkasIklan, type RingkasanPerforma } from "@/lib/ringkasan-performa";

export type { RingkasanPerforma } from "@/lib/ringkasan-performa";

/**
 * Data ringkasan cepat. Semua kueri hanya membaca. Kegagalan satu sumber tidak menggagalkan dashboard:
 * bagian itu menulis "belum ada data". Iklan hanya untuk SPV dan tim Marketing (sama dengan halaman Creative Iklan).
 */
export async function muatRingkasanPerforma(supabase: SupabaseClient, today: string, opts: { iklan: boolean }): Promise<RingkasanPerforma> {
  const sosmed = (async () => {
    try {
      const [daily, posts] = await Promise.all([
        supabase.from("social_daily").select("platform,metric_date,followers,views,reach").gte("metric_date", addDays(today, -21)).order("metric_date", { ascending: false }).limit(200),
        supabase.from("social_posts").select("platform,post_url,published_at,views,engagement_rate,caption,kecualikan_kpi").gte("published_at", `${addDays(today, -8)}T00:00:00+07:00`).limit(500),
      ]);
      if (daily.error || posts.error) return null;
      const d = (daily.data ?? []) as SocialDaily[];
      const p = (posts.data ?? []) as PostRingkas[];
      return (["instagram", "tiktok"] as const).map((pl) => ringkasSosmed(pl, d, p, today));
    } catch { return null; }
  })();
  const iklan = !opts.iklan ? Promise.resolve(null) : (async (): Promise<RingkasIklan> => {
    try {
      const r = rentangHari(7, today);
      const [g, t, labels] = await Promise.all([
        muatIklanApi("google", r.start, r.end),
        muatIklanApi("tiktok", r.start, r.end),
        supabase.from("ads_api_labels").select("platform,ad_id,produk,creator_id,editor_id,catatan").limit(5000).returns<AdLabel[]>(),
      ]);
      const ok = [g, t].filter((x): x is { ok: true; data: ApiAdDaily[]; diambil: string } => x.ok);
      if (!ok.length) return { ok: false, alasan: (!g.ok && g.alasan) || "Data iklan belum tersambung." };
      const rows = pisahMarketing(ringkasIklan(ok.flatMap((x) => x.data), labels.data ?? [])).tampil;
      return ringkasIklanCepat(rows, r.start, r.end, [g.ok ? "Google Ads" : "", t.ok ? "TikTok Ads" : ""].filter(Boolean));
    } catch { return { ok: false, alasan: "Data iklan belum bisa dimuat." }; }
  })();
  const [s, i] = await Promise.all([sosmed, iklan]);
  return { sosmed: s, iklan: i };
}
