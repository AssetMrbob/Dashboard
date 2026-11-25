"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  Eye,
  Flame,
  Plus,
  Pencil,
  ExternalLink,
  Video,
  X,
  Heart,
  Clock,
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
import {
  ViewsAndERChart,
  InteractionBreakdown,
  AiInsightCard,
  ExecutiveSummaryCard,
  MetricoolGrowthSection,
  MetricoolBalanceSection,
} from "@/components/social-charts";
import { isVirtualItem, type PostInfo } from "@/lib/social-posts";
import { rentangKonten } from "@/lib/periode-konten";
import { useSort } from "@/lib/use-sort";
import { SortTh } from "@/components/sort-th";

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
      totalComments,
      totalShares,
      totalSaves,
      countedItems,
      totalContent: ttItems.length,
      latestFollowers: latestTt?.followers_count ?? 85400,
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

  // Urutkan tabel lewat klik judul kolom.
  const tabel = useSort<ContentItem>(ttItems, {
    konten: (i) => i.title,
    tanggal: (i) => i.publish_at,
    pic: (i) => (i.pic_id ? memberMap.get(i.pic_id)?.nickname ?? null : null),
    views: (i) => metricsMap.get(i.id)?.views ?? null,
    reach: (i) => metricsMap.get(i.id)?.reach ?? null,
    likes: (i) => metricsMap.get(i.id)?.likes ?? null,
    interaksi: (i) => { const m = metricsMap.get(i.id); return m ? m.likes + m.comments + m.shares + m.saves : null; },
    er: (i) => metricsMap.get(i.id)?.engagement_rate ?? null,
    hook: (i) => metricsMap.get(i.id)?.retention_rate_3s ?? null,
    watch: (i) => metricsMap.get(i.id)?.watch_time_seconds ?? null,
    viral: (i) => metricsMap.get(i.id)?.is_viral ?? null,
    sumber: (i) => `${metricsMap.get(i.id)?.sumber ?? "manual"}${postInfo[i.id]?.kecualikan ? " dikecualikan" : ""}`,
  });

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
    <div className="space-y-6">
      <PageHeader
        title="Performa TikTok"
        subtitle={`Analisis capaian penayangan video TikTok, rasio retensi hook 3 detik, penambahan likes, dan pertumbuhan follower.${rk ? ` Konten dinilai: tayang ${formatDate(rk.start)} – ${formatDate(rk.end)} (min. 7 hari).` : ""}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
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
            <span className="text-4xl sm:text-5xl font-black text-main tabular-nums leading-none">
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
                "text-4xl sm:text-5xl font-black tabular-nums leading-none",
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
            <span className="text-4xl sm:text-5xl font-black text-rose-500 tabular-nums leading-none">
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
              <span>Total Likes TikTok</span>
            </div>
            <span className="text-[10px] text-muted font-bold">Target 100K</span>
          </div>
          <div className="flex items-baseline gap-1.5 my-2">
            <span className="text-4xl sm:text-5xl font-black text-main tabular-nums leading-none">
              {fmt(stats.totalLikes)}
            </span>
          </div>
          <div className="text-[11px] text-muted font-medium">
            Follower: {fmt(stats.latestFollowers)} (+{stats.netGrowth})
          </div>
        </div>
      </section>

      <StatusMessage message={msg} onClose={() => setMsg("")} className="mb-2" />

      {/* 2. KESIMPULAN EKSEKUTIF & ANALITIK METRICOOL STYLE */}
      <section className="space-y-6">
        {/* Kesimpulan Kinerja Periode Ini */}
        <ExecutiveSummaryCard
          platform="tiktok"
          netGrowth={stats.netGrowth}
          targetGrowth={500}
          totalContent={stats.totalContent}
          dailyFollowers={stats.dailyFollowers}
          followersPerPost={stats.followersPerPost}
          dailyPosts={stats.dailyPosts}
          postsPerWeek={stats.postsPerWeek}
          viralCount={stats.viralCount}
        />

        {/* Section Growth (Kurva Follower + Batang Konten + 6 Kartu Angka Langsung) */}
        <MetricoolGrowthSection
          followers={followers}
          items={ttItems}
          platform="tiktok"
          totalFollowers={stats.latestFollowers || 85400}
          followingCount={120}
          startDate={selectedPeriod?.start_date}
          endDate={selectedPeriod?.end_date}
        />

        {/* Section Balance of Followers (Acquired vs Lost + Konten) */}
        <MetricoolBalanceSection
          followers={followers}
          items={ttItems}
          platform="tiktok"
          startDate={selectedPeriod?.start_date}
          endDate={selectedPeriod?.end_date}
        />

        {/* Grafik Penayangan & ER */}
        <ViewsAndERChart items={ttItems} metricsMap={metricsMap} targetER={4} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Komposisi Interaksi */}
          <InteractionBreakdown
            likes={stats.totalLikes}
            comments={stats.totalComments}
            shares={stats.totalShares}
            saves={stats.totalSaves}
          />

          {/* Insight AI Khusus TikTok */}
          <AiInsightCard
            platform="tiktok"
            totalViews={stats.totalViews}
            avgER={stats.avgER}
            viralCount={stats.viralCount}
            saveCount={stats.totalSaves}
            shareCount={stats.totalShares}
          />
        </div>
      </section>

      {/* 3. TABEL VIDEO TIKTOK */}
      <section className={clsx("space-y-4 transition-opacity", isPending && "opacity-60")}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-black text-main flex items-center gap-2">
            <Video className="size-4 text-kobalt" />
            Daftar Video TikTok ({ttItems.length})
          </h3>
        </div>

        <div className="card overflow-hidden rounded-3xl border border-line bg-[var(--surface)] shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-line bg-sunken/60 text-xs font-extrabold uppercase tracking-wider text-muted">
                  <th className="py-3.5 px-4 w-10 text-center">#</th>
                  <SortTh className="py-3.5 px-4 min-w-[260px]" label="Judul Video" k="konten" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh className="py-3.5 px-4 w-28" label="PIC" k="pic" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh className="py-3.5 px-4 w-28 text-right" label="Views" k="views" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh className="py-3.5 px-4 w-28 text-right" label="Likes" k="likes" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh className="py-3.5 px-4 w-28 text-right" label="Hook 3s %" k="hook" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh className="py-3.5 px-4 w-24 text-right" label="Watch (s)" k="watch" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh className="py-3.5 px-4 w-24 text-center" label="Viral" k="viral" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh className="py-3.5 px-4 w-24" label="Sumber" k="sumber" sort={tabel.sort} onSort={tabel.toggle} />
                  <th className="py-3.5 px-4 w-32 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color-mix(in_srgb,var(--border)_60%,transparent)]">
                {ttItems.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-sm text-muted">
                      Belum ada video TikTok yang dipublikasikan pada periode ini.
                    </td>
                  </tr>
                ) : (
                  tabel.sorted.map((item, idx) => {
                    const m = metricsMap.get(item.id);
                    const pic = item.pic_id ? memberMap.get(item.pic_id) : null;
                    const retention = m ? m.retention_rate_3s : 0;
                    const viral = m ? m.is_viral : false;

                    return (
                      <tr key={item.id} className={clsx("hover:bg-sunken/30 transition-colors", postInfo[item.id]?.kecualikan && "opacity-50")}>
                        <td className="py-3.5 px-4 text-center text-xs text-muted font-bold tabular-nums">
                          {idx + 1}
                        </td>

                        {/* Judul & Info Konten */}
                        <td className="py-3.5 px-4">
                          <div className="space-y-1">
                            <div className="font-extrabold text-sm text-main leading-snug line-clamp-1">
                              {item.title}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                              <span className="font-bold text-kobalt bg-kobalt-soft px-1.5 py-0.5 rounded-md">
                                {item.format ? FORMAT_LABEL[item.format] : "TikTok"}
                              </span>
                              {item.publish_at && (
                                <>
                                  <span>·</span>
                                  <span>{formatDate(item.publish_at)}</span>
                                </>
                              )}
                              {item.post_url && (
                                <>
                                  <span>·</span>
                                  <a
                                    href={item.post_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-0.5 text-kobalt hover:underline font-bold"
                                  >
                                    <ExternalLink className="size-3" /> Video
                                  </a>
                                </>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* PIC */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {pic ? (
                            <span className="font-bold text-xs text-main">{pic.nickname}</span>
                          ) : (
                            <span className="text-xs text-muted">–</span>
                          )}
                        </td>

                        {/* Views */}
                        <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                          <span className="font-black text-xs sm:text-sm text-main">
                            {m ? fmt(m.views) : <span className="text-muted font-normal">–</span>}
                          </span>
                        </td>

                        {/* Likes */}
                        <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                          <span className="font-semibold text-xs text-rose-500">
                            {m && m.likes > 0 ? fmt(m.likes) : "–"}
                          </span>
                        </td>

                        {/* Hook 3 Detik Retention */}
                        <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                          <span
                            className={clsx(
                              "font-black text-xs sm:text-sm",
                              retention >= 30
                                ? "text-emerald-700 dark:text-emerald-400"
                                : retention >= 20
                                ? "text-amber-500"
                                : "text-muted"
                            )}
                          >
                            {m && retention > 0 ? `${fmt(retention, 1)}%` : "–"}
                          </span>
                        </td>

                        {/* Watch Time */}
                        <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                          <span className="font-bold text-xs text-muted">
                            {m && m.watch_time_seconds > 0 ? `${m.watch_time_seconds}s` : "–"}
                          </span>
                        </td>

                        {/* Viral (>100K) */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          {viral ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                              <Flame className="size-3" /> Viral
                            </span>
                          ) : (
                            <span className="text-xs text-muted font-semibold">–</span>
                          )}
                        </td>

                        {/* Sumber Data */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="text-[11px] font-bold text-muted uppercase">
                            {m?.sumber ?? "Manual"}
                            {postInfo[item.id]?.kecualikan && " · dikecualikan"}
                          </span>
                        </td>

                        {/* Aksi */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          {canEdit && !isVirtualItem(item.id) && (
                            <button
                              type="button"
                              className="btn-outline h-7 px-2.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer rounded-lg"
                              onClick={() => openMetricModal(item)}
                            >
                              <Pencil className="size-3" />
                              {m ? "Ubah" : "Input"}
                            </button>
                          )}
                          {canKecualikan && postInfo[item.id] && (
                            <button
                              type="button"
                              className="btn-outline h-7 px-2.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer rounded-lg ml-1"
                              disabled={busy === item.id}
                              title={postInfo[item.id].kecualikan ? "Hitung lagi di KPI" : "Kecualikan dari KPI (mis. video iklan)"}
                              onClick={() => toggleKecualikan(item.id)}
                            >
                              {postInfo[item.id].kecualikan ? "Hitung lagi" : "Kecualikan"}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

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
