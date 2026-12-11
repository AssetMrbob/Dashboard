import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";
import { normalizePostUrl, type AdsRow, type AdsSnapshot } from "@/lib/ads-creative";
import { CreativeDashboard } from "./creative-dashboard";
import { PlatformTabs, parsePlatform } from "./platform-tabs";
import { AdsApiView } from "./ads-api-view";
import { muatIklanApi } from "@/lib/integrasi/sumber";
import { pisahMarketing, rentangHari, ringkasIklan, type AdLabel } from "@/lib/integrasi/ads-api";
import { SumberBelumSiap, WaktuAmbil, PilihHari } from "@/components/integrasi/status-sumber";
import { formatDate, todayWib } from "@/lib/date";
import { FreshAdsPanel } from "./fresh-ads-panel";
import { loadFreshReviews } from "@/lib/kpi-fresh-ads-server";
import type { Period } from "@/lib/types";
import { usesLinkedKpi } from "@/lib/linked-kpi-rules";


type SnapshotMeta = Omit<AdsSnapshot, "rows">;

export type CreativeSearch = { s?: string; platform?: string; hari?: string };

/** Isi halaman Creative Iklan; dipakai halaman V3 (/preview-dashboard/creative-v3). */
export async function CreativeIklan({ sp, basePath }: { sp: CreativeSearch; basePath: string }) {
  const { supabase, profile, team } = await getMe();
  if (profile.role !== "super_admin" && team?.slug !== "marketing") {
    return <p role="alert" className="card p-6 text-sm">Performa Creative hanya tersedia untuk tim Marketing.</p>;
  }
  const platform = parsePlatform(sp.platform);
  const canEdit = profile.role === "super_admin" || profile.role === "leader";
  const periodResult=await supabase.from("periods").select("*").eq("status","berjalan").order("start_date",{ascending:false}).limit(1).maybeSingle<Period>();
  const activePeriod=periodResult.data;
  const freshReview=activePeriod&&usesLinkedKpi(activePeriod.start_date)?await loadFreshReviews(supabase,activePeriod):null;
  const marketingTeam=await supabase.from("teams").select("id").eq("slug","marketing").maybeSingle<{id:string}>();
  const freshPeople=canEdit?(await visibleMembers(supabase,false)).filter(m=>m.role==="member"&&m.team_id===marketingTeam.data?.id).map(m=>({id:m.id,nickname:m.nickname})):[];
  const freshPanel=activePeriod&&freshReview?<FreshAdsPanel period={activePeriod} rows={freshReview.rows} ready={freshReview.ready} people={freshPeople} canEdit={canEdit}/>:null;

  // ---- Google Ads / TikTok Ads: dibaca langsung dari API (read only, cache 1 jam) ----
  if (platform !== "meta") {
    const rentang = rentangHari(Number(sp.hari), todayWib());
    const [hasil, labelsRes, mktRes, members] = await Promise.all([
      muatIklanApi(platform, rentang.start, rentang.end),
      supabase.from("ads_api_labels").select("platform,ad_id,produk,creator_id,editor_id,catatan").eq("platform", platform).limit(5000).returns<AdLabel[]>(),
      supabase.from("teams").select("id").eq("slug", "marketing").maybeSingle<{ id: string }>(),
      visibleMembers(supabase, false),
    ]);
    const labelsReady = !(labelsRes.error?.code === "42P01" || labelsRes.error?.code === "PGRST205");
    if (labelsReady) cekError(labelsRes.error, "label iklan");
    const labels = labelsReady ? labelsRes.data ?? [] : [];
    const mktId = mktRes.data?.id;
    const anggota = members.filter((m) => m.team_id === mktId).map((m) => ({ id: m.id, nickname: m.nickname }));
    const nama = platform === "google" ? "Google Ads" : "TikTok Ads";
    const href = (h: number) => `${basePath}?platform=${platform}&hari=${h}`;
    return (
      <div className="performa space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-main">Creative Iklan</h1>
            <p className="mt-1 text-xs sm:text-sm text-muted">
              {nama} · {formatDate(rentang.start)} – {formatDate(rentang.end)} · target CTR di atas 1%
            </p>
          </div>
          <PilihHari hari={rentang.hari} href={href} />
        </div>
        <PlatformTabs active={platform} basePath={basePath} />
        {freshPanel}
        {hasil.ok ? (
          <>
            <WaktuAmbil diambil={hasil.diambil} />
            {(() => {
              const { tampil, tersembunyi } = pisahMarketing(ringkasIklan(hasil.data, labels));
              return (
                <AdsApiView
                  platform={platform}
                  rows={tampil}
                  tersembunyi={canEdit ? tersembunyi : []}
                  labels={labels}
                  members={anggota}
                  canEdit={canEdit}
                  labelsReady={labelsReady}
                />
              );
            })()}
          </>
        ) : (
          <SumberBelumSiap sumber={nama} alasan={hasil.alasan} kurang={hasil.kurang} />
        )}
      </div>
    );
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
      supabase.from("content_items").select("post_url,thumbnail_url,publish_at").not("post_url", "is", null).limit(2000),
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
    <div className="space-y-4">
    <PlatformTabs active="meta" basePath={basePath} />
    {freshPanel}
    <CreativeDashboard
      snapshot={snapshot}
      history={history ?? []}
      members={members}
      canImport={canEdit}
      prevPeriodStart={prevPeriodStart}
      olderLinks={olderLinks}
      thumbnails={thumbnails}
      publishedDates={publishedDates}
    />
    </div>
  );
}
