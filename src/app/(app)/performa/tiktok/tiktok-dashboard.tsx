"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import {
  Eye,
  Flame,
  Plus,
  Pencil,
  X,
  Heart,
  Clock,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { ContentMetrics, FollowerMetric, Period, Profile, Team } from "@/lib/types";
import {
  type ContentItem,
  FORMAT_LABEL,
  calculateER,
  isViralContent,
} from "@/lib/content";
import { formatDate } from "@/lib/date";
import { PageHeader } from "@/components/page-header";
import { StatusMessage } from "@/components/status-message";
import { pesanError } from "@/lib/errors";
import { CustomDropdown } from "@/components/custom-dropdown";
import { MenuPerforma, PerformaAnalytics } from "@/components/performa/analytics";
import { DaftarKonten, KOLOM_TIKTOK, type BarisKonten } from "@/components/performa/content-list";
import { netKpi, type AudienceRow, type Konten, type SocialDaily } from "@/lib/performa";
import { isVirtualItem, type PostInfo } from "@/lib/social-posts";
import { rentangKonten } from "@/lib/periode-konten";
import { bolehHitungKonten, wajibLinkKalender } from "@/lib/kpi-kalender";

const tanggalWib = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

const fmt = (n: number, d = 0) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);

type DraftMetric = {
  views: string;
  reach: string;
  likes: string;
  comments: string;
  shares: string;
  saves: string;
  watch_time_seconds: string;
  retention_rate_3s: string;
  sumber: "api" | "manual";
};

type DraftFollower = {
  recorded_date: string;
  followers_count: string;
  net_growth: string;
  catatan: string;
};

export function TikTokDashboard({
  me,
  members,
  teams,
  periods,
  currentPeriod,
  items,
  postInfo,
  metrics,
  followers,
  daily,
  audience,
  today,
}: {
  me: Profile;
  members: Profile[];
  teams: Team[];
  periods: Period[];
  currentPeriod: Period | null;
  items: ContentItem[];
  postInfo: Record<string, PostInfo>;
  metrics: ContentMetrics[];
  followers: FollowerMetric[];
  daily: SocialDaily[];
  audience: AudienceRow[];
  today: string;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(
    currentPeriod?.id ?? periods[0]?.id ?? ""
  );
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  // Modal Input Metrik Konten
  const [modalItem, setModalItem] = useState<ContentItem | null>(null);
  const [draftMetric, setDraftMetric] = useState<DraftMetric>({
    views: "0",
    reach: "0",
    likes: "0",
    comments: "0",
    shares: "0",
    saves: "0",
    watch_time_seconds: "0",
    retention_rate_3s: "0",
    sumber: "manual",
  });

  // Modal Input Follower & Likes
  const [showFollowerModal, setShowFollowerModal] = useState(false);
  const [draftFollower, setDraftFollower] = useState<DraftFollower>({
    recorded_date: new Date().toISOString().slice(0, 10),
    followers_count: "",
    net_growth: "0",
    catatan: "",
  });

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const metricsMap = useMemo(
    () => new Map(metrics.map((m) => [m.content_item_id, m])),
    [metrics]
  );

  const selectedPeriod = useMemo(
    () => periods.find((p) => p.id === selectedPeriodId) ?? currentPeriod,
    [periods, selectedPeriodId, currentPeriod]
  );
  const rk = useMemo(
    () => (selectedPeriod ? rentangKonten(selectedPeriod.start_date, selectedPeriod.end_date) : null),
    [selectedPeriod]
  );

  // Filter khusus TikTok dalam periode terpilih
  const ttItems = useMemo(() => {
    return items.filter((item) => {
      if (item.platform !== "tiktok") return false;
      // Konten dinilai memakai rentang yang digeser 7 hari (lib/periode-konten).
      if (rk && item.publish_at) {
        const d = tanggalWib(item.publish_at);
        if (d < rk.start || d > rk.end) return false;
      }
      return true;
    });
  }, [items, rk]);

  // Statistik Ringkasan TikTok
  const stats = useMemo(() => {
    let totalViews = 0;
    let totalReach = 0;
    let totalLikes = 0;
    let likesKpi = 0;
    let totalComments = 0;
    let totalShares = 0;
    let totalSaves = 0;
    let viralCount = 0;
    let countedItems = 0;
    let sumRetention = 0;

    for (const item of ttItems) {
      const m = metricsMap.get(item.id);
      if (postInfo[item.id]?.kecualikan) continue; // dikecualikan dari KPI
      if (m && m.views > 0) {
        totalViews += m.views;
        totalReach += m.reach;
        totalLikes += m.likes;
        if (selectedPeriod && (!wajibLinkKalender(selectedPeriod.start_date) ||
          (!isVirtualItem(item.id) && bolehHitungKonten(selectedPeriod.start_date, item.post_url)))) likesKpi += m.likes;
        totalComments += m.comments;
        totalShares += m.shares;
        totalSaves += m.saves;
        sumRetention += m.retention_rate_3s;
        if (m.is_viral) viralCount++;
        countedItems++;
      }
    }

    const avgViews = countedItems > 0 ? Math.round(totalViews / countedItems) : 0;
    const avgER = totalViews > 0
      ? calculateER(totalViews, totalLikes, totalComments, totalShares, totalSaves, totalReach)
      : 0;
    const avgRetention = countedItems > 0 ? Math.round((sumRetention / countedItems) * 10) / 10 : 0;

    const latestTt = followers
      .filter((f) => f.platform === "tiktok")
      .sort((a, b) => b.recorded_date.localeCompare(a.recorded_date))[0];

    const netGrowth = followers
      .filter((f) => f.platform === "tiktok" && selectedPeriod && f.recorded_date >= selectedPeriod.start_date && f.recorded_date <= selectedPeriod.end_date)
      .reduce((s, f) => s + f.net_growth, 0);

    const periodDays = selectedPeriod
      ? Math.max(1, Math.round((new Date(selectedPeriod.end_date).getTime() - new Date(selectedPeriod.start_date).getTime()) / (1000 * 60 * 60 * 24)) + 1)
      : 28;
    const dailyFollowers = netGrowth / periodDays;
    const followersPerPost = ttItems.length > 0 ? netGrowth / ttItems.length : 0;
    const dailyPosts = ttItems.length / periodDays;
    const postsPerWeek = dailyPosts * 7;

    return {
      totalViews,
      avgViews,
      avgER,
      avgRetention,
      viralCount,
      totalLikes,
      likesKpi,
      totalComments,
      totalShares,
      totalSaves,
      countedItems,
      totalContent: ttItems.length,
      latestFollowers: latestTt?.followers_count ?? null,
      netGrowth,
      dailyFollowers,
      followersPerPost,
      dailyPosts,
      postsPerWeek,
      periodDays,
    };
  }, [ttItems, metricsMap, followers, selectedPeriod, postInfo]);

  const canEdit =
    me.role === "super_admin" ||
    (me.team_id && teams.find((t) => t.id === me.team_id)?.name === "Sosmed");

  const baris: BarisKonten[] = ttItems.map((item) => {
    const m = metricsMap.get(item.id);
    return {
      id: item.id,
      title: item.title,
      format: item.format ?? "lainnya",
      formatLabel: item.format ? FORMAT_LABEL[item.format] : "TikTok",
      publishAt: item.publish_at,
      url: item.post_url,
      thumb: postInfo[item.id]?.thumb ?? null,
      pic: item.pic_id ? memberMap.get(item.pic_id)?.nickname ?? null : null,
      m: m
        ? {
            views: m.views,
            reach: m.reach,
            likes: m.likes,
            comments: m.comments,
            shares: m.shares,
            saves: m.saves,
            er: Number(m.engagement_rate),
            hook: Number(m.retention_rate_3s),
            watch: m.watch_time_seconds,
            viral: m.is_viral,
            sumber: m.sumber,
          }
        : null,
      dikecualikan: Boolean(postInfo[item.id]?.kecualikan),
    };
  });

  // Grafik hanya memakai konten yang sudah terbit.
  const kontenGrafik: Konten[] = ttItems.flatMap((item) => {
    const m = metricsMap.get(item.id);
    const adaMetrik = Boolean(m && m.views > 0);
    if (!item.publish_at || (!adaMetrik && item.content_status !== "published")) return [];
    return [{
      id: item.id,
      title: item.title,
      format: item.format ?? "lainnya",
      publishAt: item.publish_at,
      views: m?.views ?? 0,
      reach: m?.reach ?? 0,
      likes: m?.likes ?? 0,
      kpiEligible: !selectedPeriod || !wajibLinkKalender(selectedPeriod.start_date) ||
        (!isVirtualItem(item.id) && bolehHitungKonten(selectedPeriod.start_date, item.post_url)),
      comments: m?.comments ?? 0,
      shares: m?.shares ?? 0,
      saves: m?.saves ?? 0,
      er: Number(m?.engagement_rate ?? 0),
      viral: Boolean(m?.is_viral),
      watchSeconds: postInfo[item.id]?.watchSeconds ?? null,
      skipRate: postInfo[item.id]?.skipRate ?? null,
      dikecualikan: Boolean(postInfo[item.id]?.kecualikan),
      adaMetrik,
      pic: item.pic_id ? memberMap.get(item.pic_id)?.nickname ?? null : null,
    }];
  });

  const followerPeriode = followers.filter(
    (f) => f.platform === "tiktok" && selectedPeriod && f.recorded_date >= selectedPeriod.start_date && f.recorded_date <= selectedPeriod.end_date
  );
  // Catatan yang pertumbuhannya belum diketahui tidak dianggap nol.
  const followerTerhitung = followerPeriode.filter((f) => netKpi(f) !== null);
  const sejakKpi = followerTerhitung.reduce<string | null>((m, f) => (!m || f.recorded_date < m ? f.recorded_date : m), null);

  // Dewi (Leader Sosmed) dan Bayu (SPV) boleh mengecualikan postingan dari KPI, mis. video iklan.
  const canKecualikan =
    me.role === "super_admin" ||
    (me.role === "leader" && teams.find((t) => t.id === me.team_id)?.name === "Sosmed");

  async function toggleKecualikan(itemId: string) {
    const info = postInfo[itemId];
    if (!info) return;
    setMsg("");
    setBusy(itemId);
    const { error } = await supabase.rpc("set_kecualikan_kpi", {
      p_post: info.postId,
      p_kecualikan: !info.kecualikan,
      p_alasan: "",
    });
    setBusy(null);
    if (error) return setMsg(`Gagal mengubah status KPI. ${pesanError(error)}`);
    startTransition(() => router.refresh());
  }

  function openMetricModal(item: ContentItem) {
    const m = metricsMap.get(item.id);
    setModalItem(item);
    setDraftMetric({
      views: m ? String(m.views) : "0",
      reach: m ? String(m.reach) : "0",
      likes: m ? String(m.likes) : "0",
      comments: m ? String(m.comments) : "0",
      shares: m ? String(m.shares) : "0",
      saves: m ? String(m.saves) : "0",
      watch_time_seconds: m ? String(m.watch_time_seconds) : "0",
      retention_rate_3s: m ? String(m.retention_rate_3s) : "0",
      sumber: m ? m.sumber : "manual",
    });
  }

  async function saveMetric() {
    if (!modalItem) return;
    const views = parseInt(draftMetric.views) || 0;
    const reach = parseInt(draftMetric.reach) || 0;
    const likes = parseInt(draftMetric.likes) || 0;
    const comments = parseInt(draftMetric.comments) || 0;
    const shares = parseInt(draftMetric.shares) || 0;
    const saves = parseInt(draftMetric.saves) || 0;
    const watch_time_seconds = parseInt(draftMetric.watch_time_seconds) || 0;
    const retention_rate_3s = parseFloat(draftMetric.retention_rate_3s) || 0;

    if (views < 0 || likes < 0 || comments < 0) {
      return setMsg("Angka metrik tidak boleh bernilai negatif.");
    }

    setMsg("");
    setBusy(modalItem.id);

    const payload = {
      content_item_id: modalItem.id,
      team_id: modalItem.team_id,
      views,
      reach,
      likes,
      comments,
      shares,
      saves,
      watch_time_seconds,
      retention_rate_3s,
      sumber: draftMetric.sumber,
      fetched_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from("content_metrics")
      .upsert(payload, { onConflict: "content_item_id" });

    setBusy(null);
    if (error) {
      return setMsg(`Gagal menyimpan metrik. ${pesanError(error)}`);
    }

    setModalItem(null);
    startTransition(() => router.refresh());
  }

  async function saveFollower() {
    const followers_count = parseInt(draftFollower.followers_count) || 0;
    const net_growth = parseInt(draftFollower.net_growth) || 0;

    if (followers_count <= 0) {
      return setMsg("Jumlah follower harus lebih dari 0.");
    }

    setMsg("");
    setBusy("follower");

    const payload = {
      platform: "tiktok" as const,
      recorded_date: draftFollower.recorded_date,
      followers_count,
      net_growth,
      catatan: draftFollower.catatan.trim(),
      recorded_by: me.id,
    };

    const { error } = await supabase
      .from("follower_metrics")
      .upsert(payload, { onConflict: "platform,recorded_date" });

    setBusy(null);
    if (error) {
      return setMsg(`Gagal mencatat follower TikTok. ${pesanError(error)}`);
    }

    setShowFollowerModal(false);
    startTransition(() => router.refresh());
  }

  return (
    <div className="performa space-y-6">
      <PageHeader
        title="Performa TikTok"
        subtitle={`Analisis capaian penayangan video TikTok, rasio retensi hook 3 detik, penambahan likes, dan pertumbuhan follower.${rk ? ` Konten dinilai: tayang ${formatDate(rk.start)} – ${formatDate(rk.end)} (min. 7 hari).` : ""}`}
        action={
          <div className="flex max-w-[calc(100vw-2rem)] flex-wrap items-center gap-2">
            <div className="w-56 sm:w-64">
              <CustomDropdown
                value={selectedPeriodId}
                onChange={(val) => val && setSelectedPeriodId(val)}
                options={periods.map((p) => ({
                  value: p.id,
                  label: `${formatDate(p.start_date)} – ${formatDate(p.end_date, { day: "numeric", month: "short", year: "numeric" })}`,
                  badge: p.status === "berjalan" ? "berjalan" : undefined,
                  badgeTone: p.status === "berjalan" ? "hijau" : undefined,
                }))}
                clearable={false}
                size="sm"
                triggerClassName="bg-[var(--surface)] font-semibold h-9"
              />
            </div>

            {canEdit && (
              <button
                type="button"
                className="btn bg-kobalt text-white h-9 px-3.5 text-xs font-bold inline-flex items-center gap-1.5 rounded-xl cursor-pointer shadow-xs"
                onClick={() => setShowFollowerModal(true)}
              >
                <Plus className="size-3.5" /> Catat Follower TT
              </button>
            )}
          </div>
        }
      />

      {/* Banner Rebranding Nexus Clean */}
      <div className="rounded-2xl border border-kobalt/30 bg-gradient-to-r from-kobalt/10 via-surface to-kobalt-soft/30 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex size-6 items-center justify-center rounded-lg bg-kobalt text-white">
              <Sparkles className="size-3.5" />
            </span>
            <span className="text-xs font-black uppercase tracking-wider text-kobalt">
              Tampilan Baru Tersedia (Rebranding Nexus Clean)
            </span>
          </div>
          <p className="text-xs text-muted">
            Tampilan eksekutif yang lebih ringkas, fokus pada pesan utama, analisis apa yang naik/turun, penyebabnya, dan rekomendasi AI tanpa beban informasi berlebih.
          </p>
        </div>
        <Link
          href="/performa-clean?platform=tiktok"
          className="tap inline-flex items-center gap-1.5 rounded-xl bg-kobalt px-4 py-2 text-xs font-bold text-white hover:bg-kobalt/90 transition-all shadow-xs shrink-0"
        >
          Buka Tampilan Clean (Nexus)
          <ArrowRight className="size-3.5" />
        </Link>
      </div>

      {/* 1. RINGKASAN METRIK HERO: 4 KARTU PROPORSIAL */}
      <section aria-label="Ringkasan performa" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Views */}
        <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-muted">
            <div className="flex items-center gap-1.5">
              <Eye className="size-4 text-kobalt" />
              <span>Views TikTok</span>
            </div>
            <span className="text-[10px] text-muted font-bold">Total</span>
          </div>
          <div className="flex items-baseline gap-1.5 my-2">
            <span className="text-4xl sm:text-5xl lg:text-3xl xl:text-5xl font-black text-main tabular-nums leading-none">
              {fmt(stats.totalViews)}
            </span>
          </div>
          <div className="text-[11px] text-muted font-medium">
            Rata-rata: {fmt(stats.avgViews)} views/video
          </div>
        </div>

        {/* Retensi Hook 3 Detik */}
        <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-muted">
            <div className="flex items-center gap-1.5">
              <Clock className="size-4 text-emerald-700 dark:text-emerald-400" />
              <span>Hook 3 Detik</span>
            </div>
            <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">Target ≥30%</span>
          </div>
          <div className="flex items-baseline gap-1 my-2">
            <span
              className={clsx(
                "text-4xl sm:text-5xl lg:text-3xl xl:text-5xl font-black tabular-nums leading-none",
                stats.avgRetention >= 30
                  ? "text-emerald-700 dark:text-emerald-400"
                  : stats.avgRetention >= 20
                  ? "text-amber-500"
                  : "text-main"
              )}
            >
              {fmt(stats.avgRetention, 1)}
            </span>
            <span className="text-2xl sm:text-3xl font-black text-muted">%</span>
          </div>
          <div className="text-[11px] text-muted font-medium">
            KPI Cindy & Sulton (Hook ≥ 30%)
          </div>
        </div>

        {/* Video Viral TikTok */}
        <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-muted">
            <div className="flex items-center gap-1.5">
              <Flame className="size-4 text-rose-500" />
              <span>Video Viral TikTok</span>
            </div>
            <span className="text-[10px] text-rose-500 font-bold">≥100K Views</span>
          </div>
          <div className="flex items-baseline gap-1.5 my-2">
            <span className="text-4xl sm:text-5xl lg:text-3xl xl:text-5xl font-black text-rose-500 tabular-nums leading-none">
              {stats.viralCount}
            </span>
            <span className="text-lg sm:text-xl font-bold text-muted">video</span>
          </div>
          <div className="text-[11px] text-muted font-medium">
            Target periode: min. 4 video
          </div>
        </div>

        {/* Akumulasi Likes */}
        <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-muted">
            <div className="flex items-center gap-1.5">
              <Heart className="size-4 text-rose-500" />
              <span>Likes TikTok (KPI)</span>
            </div>
            <span className="text-[10px] text-muted font-bold">Target 100K</span>
          </div>
          <div className="flex items-baseline gap-1.5 my-2">
            <span className="text-4xl sm:text-5xl lg:text-3xl xl:text-5xl font-black text-main tabular-nums leading-none">
              {fmt(stats.likesKpi)}
            </span>
          </div>
          <div className="text-[11px] text-muted font-medium">
            {selectedPeriod && wajibLinkKalender(selectedPeriod.start_date)
              ? "Hanya video dengan link di Kalender Konten"
              : `Follower: ${stats.latestFollowers === null ? "–" : fmt(stats.latestFollowers)}${followerTerhitung.length ? ` (${stats.netGrowth >= 0 ? "+" : ""}${stats.netGrowth})` : ""}`}
          </div>
        </div>
      </section>

      <StatusMessage message={msg} onClose={() => setMsg("")} className="mb-2" />

      <MenuPerforma platform="tiktok" />

      {selectedPeriod && rk && (
        <PerformaAnalytics
          key={selectedPeriod.id}
          platform="tiktok"
          daily={daily}
          followers={followers}
          audience={audience}
          konten={kontenGrafik}
          periode={{ start: selectedPeriod.start_date, end: selectedPeriod.end_date }}
          rentang={rk}
          today={today}
          targetLikes={100000}
          followerBersihKpi={null}
          sejakKpi={sejakKpi}
        />
      )}

      <DaftarKonten
        judul="Daftar video TikTok"
        baris={baris}
        kolom={KOLOM_TIKTOK}
        sibuk={isPending}
        kosong="Belum ada video TikTok yang dipublikasikan pada periode ini."
        aksi={(b) => {
          const item = ttItems.find((i) => i.id === b.id);
          if (!item) return null;
          return (
            <>
              {canEdit && !isVirtualItem(item.id) && (
                <button
                  type="button"
                  className="btn-outline px-3 text-xs font-bold"
                  onClick={() => openMetricModal(item)}
                >
                  <Pencil className="size-3" />
                  {b.m ? "Ubah" : "Input"}
                </button>
              )}
              {canKecualikan && postInfo[item.id] && (
                <button
                  type="button"
                  className="btn-outline px-3 text-xs font-bold"
                  disabled={busy === item.id}
                  title={postInfo[item.id].kecualikan ? "Hitung lagi di KPI" : "Kecualikan dari KPI (mis. video iklan)"}
                  onClick={() => toggleKecualikan(item.id)}
                >
                  {postInfo[item.id].kecualikan ? "Hitung lagi" : "Kecualikan"}
                </button>
              )}
            </>
          );
        }}
      />

      {/* MODAL INPUT METRIK TIKTOK */}
      {modalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="card w-full max-w-lg p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-black text-base text-main">
                  Input Metrik: {modalItem.title}
                </h3>
                <div className="text-xs text-muted mt-0.5 flex items-center gap-1.5">
                  <span className="capitalize font-bold text-kobalt">TikTok</span>
                  <span>·</span>
                  <span>{modalItem.publish_at ? formatDate(modalItem.publish_at) : "–"}</span>
                </div>
              </div>
              <button
                type="button"
                className="btn-ghost p-1.5 rounded-full cursor-pointer"
                onClick={() => setModalItem(null)}
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-extrabold text-muted uppercase text-[10px]">
                  Views (Tayangan)
                </label>
                <input
                  type="number"
                  min="0"
                  className="input h-9 text-xs w-full bg-[var(--surface)]"
                  placeholder="0"
                  value={draftMetric.views}
                  onChange={(e) =>
                    setDraftMetric((d) => ({ ...d, views: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1">
                <label className="font-extrabold text-muted uppercase text-[10px]">
                  Likes
                </label>
                <input
                  type="number"
                  min="0"
                  className="input h-9 text-xs w-full bg-[var(--surface)]"
                  placeholder="0"
                  value={draftMetric.likes}
                  onChange={(e) =>
                    setDraftMetric((d) => ({ ...d, likes: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1">
                <label className="font-extrabold text-muted uppercase text-[10px]">
                  Komentar
                </label>
                <input
                  type="number"
                  min="0"
                  className="input h-9 text-xs w-full bg-[var(--surface)]"
                  placeholder="0"
                  value={draftMetric.comments}
                  onChange={(e) =>
                    setDraftMetric((d) => ({ ...d, comments: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1">
                <label className="font-extrabold text-muted uppercase text-[10px]">
                  Shares
                </label>
                <input
                  type="number"
                  min="0"
                  className="input h-9 text-xs w-full bg-[var(--surface)]"
                  placeholder="0"
                  value={draftMetric.shares}
                  onChange={(e) =>
                    setDraftMetric((d) => ({ ...d, shares: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1">
                <label className="font-extrabold text-muted uppercase text-[10px]">
                  Saves
                </label>
                <input
                  type="number"
                  min="0"
                  className="input h-9 text-xs w-full bg-[var(--surface)]"
                  placeholder="0"
                  value={draftMetric.saves}
                  onChange={(e) =>
                    setDraftMetric((d) => ({ ...d, saves: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1">
                <label className="font-extrabold text-muted uppercase text-[10px]">
                  Watch Time (detik)
                </label>
                <input
                  type="number"
                  min="0"
                  className="input h-9 text-xs w-full bg-[var(--surface)]"
                  placeholder="0"
                  value={draftMetric.watch_time_seconds}
                  onChange={(e) =>
                    setDraftMetric((d) => ({ ...d, watch_time_seconds: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1 col-span-2">
                <label className="font-extrabold text-muted uppercase text-[10px]">
                  Hook Retention 3 Detik (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  className="input h-9 text-xs w-full bg-[var(--surface)]"
                  placeholder="Persentase audiens bertahan > 3 detik (misal: 35.5)"
                  value={draftMetric.retention_rate_3s}
                  onChange={(e) =>
                    setDraftMetric((d) => ({ ...d, retention_rate_3s: e.target.value }))
                  }
                />
              </div>
            </div>

            {/* Preview Status Viral */}
            <div className="p-3 rounded-2xl bg-sunken/60 border border-line flex items-center justify-between text-xs">
              <div>
                <span className="text-muted font-semibold">Ambang Viral TikTok: </span>
                <span className="text-muted font-bold">100.000 Views</span>
              </div>
              <div>
                {isViralContent(
                  "tiktok",
                  parseInt(draftMetric.views) || 0
                ) ? (
                  <span className="text-rose-500 font-black flex items-center gap-1">
                    <Flame className="size-3.5" /> VIRAL (&gt;100K)
                  </span>
                ) : (
                  <span className="text-muted font-bold">Belum Viral</span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
              <button
                type="button"
                className="btn-ghost h-9 px-3.5 text-xs font-semibold cursor-pointer"
                onClick={() => setModalItem(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn bg-emerald-500 hover:bg-emerald-600 text-white font-bold h-9 px-4 text-xs rounded-xl shadow-xs cursor-pointer"
                disabled={busy === modalItem.id}
                onClick={saveMetric}
              >
                {busy === modalItem.id ? "Menyimpan..." : "Simpan Metrik TikTok"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL INPUT FOLLOWER */}
      {showFollowerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="card w-full max-w-md p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-black text-base text-main">Catat Follower TikTok</h3>
                <p className="text-xs text-muted mt-0.5">
                  Update jumlah follower untuk perhitungan KPI pertumbuhan akun TikTok.
                </p>
              </div>
              <button
                type="button"
                className="btn-ghost p-1.5 rounded-full cursor-pointer"
                onClick={() => setShowFollowerModal(false)}
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-extrabold text-muted uppercase text-[10px]">
                  Tanggal
                </label>
                <input
                  type="date"
                  className="input h-9 text-xs w-full bg-[var(--surface)]"
                  value={draftFollower.recorded_date}
                  onChange={(e) =>
                    setDraftFollower((d) => ({ ...d, recorded_date: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1">
                <label className="font-extrabold text-muted uppercase text-[10px]">
                  Total Follower Saat Ini
                </label>
                <input
                  type="number"
                  min="0"
                  className="input h-9 text-xs w-full bg-[var(--surface)]"
                  placeholder="Misal: 75000"
                  value={draftFollower.followers_count}
                  onChange={(e) =>
                    setDraftFollower((d) => ({ ...d, followers_count: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1">
                <label className="font-extrabold text-muted uppercase text-[10px]">
                  Pertumbuhan Bersih (Net Growth)
                </label>
                <input
                  type="number"
                  className="input h-9 text-xs w-full bg-[var(--surface)]"
                  placeholder="Penambahan follower vs hari/periode lalu"
                  value={draftFollower.net_growth}
                  onChange={(e) =>
                    setDraftFollower((d) => ({ ...d, net_growth: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1">
                <label className="font-extrabold text-muted uppercase text-[10px]">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  className="input h-9 text-xs w-full bg-[var(--surface)]"
                  placeholder="Keterangan kampanye atau event..."
                  value={draftFollower.catatan}
                  onChange={(e) =>
                    setDraftFollower((d) => ({ ...d, catatan: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
              <button
                type="button"
                className="btn-ghost h-9 px-3.5 text-xs font-semibold cursor-pointer"
                onClick={() => setShowFollowerModal(false)}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn bg-kobalt text-white font-bold h-9 px-4 text-xs rounded-xl shadow-xs cursor-pointer"
                disabled={busy === "follower"}
                onClick={saveFollower}
              >
                {busy === "follower" ? "Menyimpan..." : "Simpan Follower TikTok"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
