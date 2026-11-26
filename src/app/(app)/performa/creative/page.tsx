import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";
import { normalizePostUrl, type AdsRow, type AdsSnapshot } from "@/lib/ads-creative";
import { CreativeDashboard } from "./creative-dashboard";

export const metadata = { title: "Performa Creative Marketing" };

type SnapshotMeta = Omit<AdsSnapshot, "rows">;

export default async function CreativePage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { supabase, profile, team } = await getMe();
  if (profile.role !== "super_admin" && team?.slug !== "marketing") {
    return <p role="alert" className="card p-6 text-sm">Performa Creative hanya tersedia untuk tim Marketing.</p>;
  }
  const [members, { data: history, error: historyError }] = await Promise.all([
    visibleMembers(supabase, false),
    supabase.from("ads_creative_snapshots")
      .select("id,period_start,period_end,row_count,imported_at")
      .order("period_end", { ascending: false }).order("imported_at", { ascending: false })
      .limit(30).returns<SnapshotMeta[]>(),
  ]);
  if (historyError?.code === "42P01" || historyError?.code === "PGRST205") {
    return <p role="alert" className="card p-6 text-sm">Database Creative belum disiapkan. Jalankan migrasi 0020 sebelum mengimpor CSV.</p>;
  }
  cekError(historyError, "riwayat Creative");
  const sp = await searchParams;
  const wanted = Number(sp.s);
  const selected = Number.isSafeInteger(wanted) && (history ?? []).some((item) => item.id === wanted) ? wanted : history?.[0]?.id;

  let snapshot: AdsSnapshot | null = null;
  let olderLinks: string[] = [];
  let prevPeriodStart: string | null = null;
  const thumbnails: Record<string, string> = {};
  const publishedDates: Record<string, string> = {};

  if (selected) {
    const currIdx = (history ?? []).findIndex((item) => item.id === selected);
    const prevMeta = currIdx >= 0 && currIdx + 1 < (history ?? []).length ? (history ?? [])[currIdx + 1] : null;
    prevPeriodStart = prevMeta?.period_start ?? null;
    const olderMetas = currIdx >= 0 ? (history ?? []).slice(currIdx + 2) : [];

    const [snapRes, olderRes, socialRes, contentRes] = await Promise.allSettled([
      supabase.from("ads_creative_snapshots")
        .select("id,period_start,period_end,row_count,imported_at,rows")
        .eq("id", selected).single<AdsSnapshot>(),
      olderMetas.length > 0
        ? supabase.from("ads_creative_snapshots").select("rows").in("id", olderMetas.map((m) => m.id))
        : Promise.resolve({ data: [] }),
      supabase.from("social_posts").select("post_url,thumbnail_url,published_at").limit(1000),
      supabase.from("content_items").select("post_url,thumbnail_url,publish_at").not("thumbnail_url", "is", null).limit(1000),
    ]);

    if (snapRes.status === "fulfilled") {
      cekError(snapRes.value.error, "snapshot Creative");
      snapshot = snapRes.value.data;
    }

    if (olderRes.status === "fulfilled" && olderRes.value.data) {
      const olderSet = new Set<string>();
      for (const item of olderRes.value.data as Array<{ rows?: AdsRow[] }>) {
        if (Array.isArray(item.rows)) {
          for (const r of item.rows) {
            const link = r["LINK KONTEN"];
            const nama = r["NAMA IKLAN"];
            if (link) {
              olderSet.add(normalizePostUrl(link));
              olderSet.add(link.trim());
            }
            if (nama) olderSet.add(nama.trim());
          }
        }
      }
      olderLinks = Array.from(olderSet);
    }

    if (socialRes.status === "fulfilled" && socialRes.value.data) {
      for (const sp of socialRes.value.data as Array<{ post_url: string; thumbnail_url: string | null; published_at: string }>) {
        if (sp.post_url) {
          const norm = normalizePostUrl(sp.post_url);
          if (sp.thumbnail_url) thumbnails[norm] = sp.thumbnail_url;
          if (sp.published_at) publishedDates[norm] = sp.published_at;
        }
      }
    }

    if (contentRes.status === "fulfilled" && contentRes.value.data) {
      for (const ci of contentRes.value.data as Array<{ post_url: string; thumbnail_url: string | null; publish_at: string | null }>) {
        if (ci.post_url) {
          const norm = normalizePostUrl(ci.post_url);
          if (ci.thumbnail_url && !thumbnails[norm]) thumbnails[norm] = ci.thumbnail_url;
          if (ci.publish_at && !publishedDates[norm]) publishedDates[norm] = ci.publish_at;
        }
      }
    }
  }

  return (
    <CreativeDashboard
      snapshot={snapshot}
      history={history ?? []}
      members={members}
      canImport={profile.role === "super_admin" || profile.role === "leader"}
      prevPeriodStart={prevPeriodStart}
      olderLinks={olderLinks}
      thumbnails={thumbnails}
      publishedDates={publishedDates}
    />
  );
}
