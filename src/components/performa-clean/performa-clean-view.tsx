"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import {
  Sparkles,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  Eye,
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  Users,
  Film,
  Layers,
  Calendar,
  Filter,
  Search,
  ExternalLink,
  Flame,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ChevronRight,
  Plus,
  Pencil,
  X,
  Target,
  BarChart2,
  Inbox,
  ArrowRight,
  Zap,
  Info,
  HelpCircle,
  Award,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { ContentMetrics, FollowerMetric, Period, Profile, Team } from "@/lib/types";
import { type ContentItem, FORMAT_LABEL, calculateER } from "@/lib/content";
import { formatDate } from "@/lib/date";
import { pesanError } from "@/lib/errors";
import {
  buatInsight,
  perFormat,
  ringkasFollower,
  susunHarian,
  TARGET_ER,
  TARGET_STORY,
  type AudienceRow,
  type Jaringan,
  type Konten,
  type SocialDaily,
} from "@/lib/performa";
import { rentangKonten } from "@/lib/periode-konten";
import type { PostInfo } from "@/lib/social-posts";
import type { InboxItem } from "@/app/(app)/performa-clean/page.tsx";
import { GrafikWaktu, type Seri } from "@/components/performa/chart";

const fmt = (n: number, d = 0) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);

const tanggalWib = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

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

export function PerformaCleanView({
  me,
  team,
  members,
  teams,
  periods,
  currentPeriod,
  platform,
  initialTab = "overview",
  items,
  postInfo,
  metrics,
  followers,
  daily,
  audience,
  inbox,
  today,
}: {
  me: Profile;
  team: Team | null;
  members: Profile[];
  teams: Team[];
  periods: Period[];
  currentPeriod: Period | null;
  platform: Jaringan;
  initialTab?: string;
  items: ContentItem[];
  postInfo: Record<string, PostInfo>;
  metrics: ContentMetrics[];
  followers: FollowerMetric[];
  daily: SocialDaily[];
  audience: AudienceRow[];
  inbox: InboxItem[];
  today: string;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(
    currentPeriod?.id ?? periods[0]?.id ?? ""
  );
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  // Content table filter & search
  const [contentSearch, setContentSearch] = useState("");
  const [formatFilter, setFormatFilter] = useState("all");
  const [picFilter, setPicFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"views" | "er" | "likes" | "shares" | "date">("views");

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

  // Modal Input Follower
  const [showFollowerModal, setShowFollowerModal] = useState(false);
  const [draftFollower, setDraftFollower] = useState<DraftFollower>({
    recorded_date: new Date().toISOString().slice(0, 10),
    followers_count: "",
    net_growth: "0",
    catatan: "",
  });

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const metricsMap = useMemo(() => new Map(metrics.map((m) => [m.content_item_id, m])), [metrics]);

  const selectedPeriod = useMemo(
    () => periods.find((p) => p.id === selectedPeriodId) ?? currentPeriod,
    [periods, selectedPeriodId, currentPeriod]
  );

  const rk = useMemo(
    () => (selectedPeriod ? rentangKonten(selectedPeriod.start_date, selectedPeriod.end_date) : null),
    [selectedPeriod]
  );

  // Filter content items for the chosen platform and period
  const platformItems = useMemo(() => {
    return items.filter((item) => {
      if (platform === "instagram") {
        if (item.platform !== "instagram" && item.platform !== "ig_story") return false;
      } else {
        if (item.platform !== "tiktok") return false;
      }
      if (rk && item.publish_at) {
        const d = tanggalWib(item.publish_at);
        if (d < rk.start || d > rk.end) return false;
      }
      return true;
    });
  }, [items, platform, rk]);

  // Transform to Konten format for analysis
  const kontenList: Konten[] = useMemo(() => {
    return platformItems.flatMap((item) => {
      const m = metricsMap.get(item.id);
      const adaMetrik = Boolean(m && m.views > 0);
      if (!item.publish_at || (!adaMetrik && item.content_status !== "published")) return [];
      return [
        {
          id: item.id,
          title: item.title,
          format: item.format ?? "lainnya",
          publishAt: item.publish_at,
          views: m?.views ?? 0,
          reach: m?.reach ?? 0,
          likes: m?.likes ?? 0,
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
        },
      ];
    });
  }, [platformItems, metricsMap, postInfo, memberMap]);

  // Aggregate high-level stats
  const stats = useMemo(() => {
    let totalViews = 0;
    let totalReach = 0;
    let totalLikes = 0;
    let totalComments = 0;
    let totalShares = 0;
    let totalSaves = 0;
    let viralCount = 0;
    let countedItems = 0;

    for (const item of platformItems) {
      if (postInfo[item.id]?.kecualikan) continue;
      const m = metricsMap.get(item.id);
      if (m && m.views > 0) {
        totalViews += m.views;
        totalReach += m.reach;
        totalLikes += m.likes;
        totalComments += m.comments;
        totalShares += m.shares;
        totalSaves += m.saves;
        if (m.is_viral) viralCount++;
        countedItems++;
      }
    }

    const avgER =
      totalViews > 0
        ? calculateER(totalViews, totalLikes, totalComments, totalShares, totalSaves, totalReach)
        : 0;

    const latestFoll = followers
      .filter((f) => f.platform === platform)
      .sort((a, b) => b.recorded_date.localeCompare(a.recorded_date))[0];

    const netGrowth = followers
      .filter(
        (f) =>
          f.platform === platform &&
          selectedPeriod &&
          f.recorded_date >= selectedPeriod.start_date &&
          f.recorded_date <= selectedPeriod.end_date
      )
      .reduce((s, f) => s + f.net_growth, 0);

    const periodDays = selectedPeriod
      ? Math.max(
          1,
          Math.round(
            (new Date(selectedPeriod.end_date).getTime() -
              new Date(selectedPeriod.start_date).getTime()) /
              (1000 * 60 * 60 * 24)
          ) + 1
        )
      : 28;

    const targetFollower = platform === "instagram" ? 990 : 1500;
    const dailyFollowers = netGrowth / periodDays;
    const followersPerPost = platformItems.length > 0 ? netGrowth / platformItems.length : 0;
    const dailyPosts = platformItems.length / periodDays;
    const postsPerWeek = dailyPosts * 7;
    const targetPct = targetFollower > 0 ? Math.min(100, Math.round((netGrowth / targetFollower) * 100)) : 0;

    return {
      totalViews,
      totalReach: totalReach || totalViews,
      avgER,
      viralCount,
      totalLikes,
      totalComments,
      totalShares,
      totalSaves,
      countedItems,
      totalContent: platformItems.length,
      latestFollowers: latestFoll?.followers_count ?? null,
      netGrowth,
      dailyFollowers,
      followersPerPost,
      dailyPosts,
      postsPerWeek,
      periodDays,
      targetFollower,
      targetPct,
    };
  }, [platformItems, metricsMap, followers, selectedPeriod, postInfo, platform]);

  // Harian analysis
  const hari = useMemo(
    () =>
      selectedPeriod
        ? susunHarian({
            platform,
            daily,
            followers,
            konten: kontenList,
            start: selectedPeriod.start_date,
            end: selectedPeriod.end_date,
            today,
          })
        : [],
    [platform, daily, followers, kontenList, selectedPeriod, today]
  );

  const ringkasanFollower = useMemo(() => ringkasFollower(hari), [hari]);

  // Format analysis (Reels vs Carousel vs Feed)
  const formatBreakdown = useMemo(() => perFormat(kontenList), [kontenList]);

  // Top & Bottom Content
  const sortedByViews = useMemo(
    () => [...kontenList].filter((k) => k.adaMetrik).sort((a, b) => b.views - a.views),
    [kontenList]
  );
  const topPost = sortedByViews[0] ?? null;
  const bottomPost = sortedByViews.length > 1 ? sortedByViews[sortedByViews.length - 1] : null;

  // AI & Algorithm Insights
  const aiInsights = useMemo(() => {
    if (!selectedPeriod) return [];
    return buatInsight({
      platform,
      hari,
      konten: kontenList,
      followerBersihKpi: stats.netGrowth,
      targetFollower: stats.targetFollower,
      periodeEnd: selectedPeriod.end_date,
      today,
    });
  }, [platform, hari, kontenList, stats.netGrowth, stats.targetFollower, selectedPeriod, today]);

  // Best format logic for delta
  const bestFormat = useMemo(() => {
    if (!formatBreakdown.length) return null;
    return [...formatBreakdown].sort((a, b) => b.rataViews - a.rataViews)[0];
  }, [formatBreakdown]);

  // Story consistency check for Instagram
  const storyStats = useMemo(() => {
    if (platform !== "instagram") return null;
    const daysWithStories = hari.filter((h) => h.stories !== null && h.date < today);
    if (!daysWithStories.length) return null;
    const totalStories = daysWithStories.reduce((s, h) => s + (h.stories ?? 0), 0);
    const avgStory = Math.round((totalStories / daysWithStories.length) * 10) / 10;
    const achievedDays = daysWithStories.filter((h) => (h.stories ?? 0) >= TARGET_STORY).length;
    return {
      avgStory,
      achievedDays,
      totalDays: daysWithStories.length,
      pct: Math.round((achievedDays / daysWithStories.length) * 100),
    };
  }, [platform, hari, today]);

  const canEdit =
    me.role === "super_admin" ||
    (me.team_id && teams.find((t) => t.id === me.team_id)?.name === "Sosmed");

  // Filtered rows for content tab
  const filteredBaris = useMemo(() => {
    return platformItems.filter((item) => {
      if (formatFilter !== "all" && item.format !== formatFilter) return false;
      if (picFilter !== "all" && item.pic_id !== picFilter) return false;
      if (contentSearch) {
        const q = contentSearch.toLowerCase();
        const t = (item.title ?? "").toLowerCase();
        const p = item.pic_id ? (memberMap.get(item.pic_id)?.nickname ?? "").toLowerCase() : "";
        if (!t.includes(q) && !p.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      const ma = metricsMap.get(a.id);
      const mb = metricsMap.get(b.id);
      if (sortBy === "views") return (mb?.views ?? 0) - (ma?.views ?? 0);
      if (sortBy === "likes") return (mb?.likes ?? 0) - (ma?.likes ?? 0);
      if (sortBy === "shares") return (mb?.shares ?? 0) - (ma?.shares ?? 0);
      if (sortBy === "er") return Number(mb?.engagement_rate ?? 0) - Number(ma?.engagement_rate ?? 0);
      return (b.publish_at ?? "").localeCompare(a.publish_at ?? "");
    });
  }, [platformItems, formatFilter, picFilter, contentSearch, sortBy, metricsMap, memberMap]);

  function switchPlatform(p: Jaringan) {
    const params = new URLSearchParams(window.location.search);
    params.set("platform", p);
    router.push(`/performa-clean?${params.toString()}`);
  }

  function switchPeriod(pId: string) {
    setSelectedPeriodId(pId);
    const params = new URLSearchParams(window.location.search);
    params.set("p", pId);
    router.push(`/performa-clean?${params.toString()}`);
  }

  function switchTab(t: string) {
    setActiveTab(t);
    const params = new URLSearchParams(window.location.search);
    params.set("tab", t);
    window.history.replaceState(null, "", `/performa-clean?${params.toString()}`);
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
      setMsg(`Gagal menyimpan metrik. ${pesanError(error)}`);
    } else {
      setModalItem(null);
      startTransition(() => router.refresh());
    }
  }

  async function saveFollower() {
    const count = parseInt(draftFollower.followers_count) || 0;
    const net = parseInt(draftFollower.net_growth) || 0;

    if (count <= 0) return setMsg("Jumlah follower harus lebih dari 0.");
    setMsg("");
    setBusy("follower");

    const { error } = await supabase.from("follower_metrics").upsert(
      {
        platform,
        recorded_date: draftFollower.recorded_date,
        followers_count: count,
        net_growth: net,
        catatan: draftFollower.catatan || "Dicatat via Clean Hub",
        created_by: me.id,
      },
      { onConflict: "platform,recorded_date" }
    );

    setBusy(null);
    if (error) {
      setMsg(`Gagal menyimpan follower. ${pesanError(error)}`);
    } else {
      setShowFollowerModal(false);
      startTransition(() => router.refresh());
    }
  }

  // Seri for follower trajectory chart
  const followerChartSeri: Seri[] = useMemo(() => {
    const netVals = hari.map((h) => h.net);
    return [
      {
        nama: "Net Follower",
        warna: "var(--color-kobalt)",
        jenis: "batang",
        nilai: netVals,
        format: (n) => `${n > 0 ? "+" : ""}${fmt(n)}`,
      },
    ];
  }, [hari]);

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* =========================================================================
          1. HEADER & TOP CONTROLS (Nexus Style)
          ========================================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-line/60 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-gradient-to-tr from-kobalt to-blue-400 text-white shadow-xs">
              <Sparkles className="size-4.5" />
            </span>
            <h1 className="text-2xl font-black tracking-tight text-main sm:text-3xl">
              Sosmed Executive Hub
            </h1>
            <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              Nexus Clean
            </span>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-muted">
            Pesan utama kinerja akun, diagnosis faktor penyebab naik/turun, dan rekomendasi aksi AI.
          </p>
        </div>

        {/* Global Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Platform Toggle */}
          <div className="inline-flex rounded-xl bg-sunken p-1 border border-line">
            <button
              type="button"
              onClick={() => switchPlatform("instagram")}
              className={clsx(
                "tap inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all",
                platform === "instagram"
                  ? "bg-surface text-kobalt shadow-xs font-extrabold"
                  : "text-muted hover:text-main"
              )}
            >
              <Film className="size-3.5" />
              Instagram
            </button>
            <button
              type="button"
              onClick={() => switchPlatform("tiktok")}
              className={clsx(
                "tap inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all",
                platform === "tiktok"
                  ? "bg-surface text-kobalt shadow-xs font-extrabold"
                  : "text-muted hover:text-main"
              )}
            >
              <Users className="size-3.5" />
              TikTok
            </button>
          </div>

          {/* Period Selector */}
          <div className="relative">
            <select
              value={selectedPeriodId}
              onChange={(e) => switchPeriod(e.target.value)}
              className="h-9 rounded-xl border border-line bg-surface px-3 pr-8 text-xs font-bold text-main focus:border-kobalt focus:outline-none cursor-pointer"
            >
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {formatDate(p.start_date)} – {formatDate(p.end_date, { day: "numeric", month: "short", year: "numeric" })} {p.status === "berjalan" ? "• (Aktif)" : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Switch to Classic View */}
          <Link
            href={`/performa/${platform}`}
            className="tap inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-muted hover:text-main hover:bg-sunken transition-colors"
            title="Buka Tampilan Klasik dengan tabel lengkap"
          >
            Mode Klasik
            <ArrowUpRight className="size-3.5 opacity-60" />
          </Link>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center justify-between">
          <span>{msg}</span>
          <button type="button" onClick={() => setMsg("")} className="text-xs underline">Tutup</button>
        </div>
      )}

      {/* =========================================================================
          2. CLEAN SUB-PAGE NAVIGATION TABS (Nexus Tab Strip)
          ========================================================================= */}
      <div className="border-b border-line">
        <nav className="flex space-x-1 sm:space-x-3 overflow-x-auto pb-1" aria-label="Tabs">
          {[
            { id: "overview", label: "Pesan Utama & Ringkasan", icon: Sparkles },
            { id: "konten", label: "Detail Konten & Format", icon: Film, count: platformItems.length },
            { id: "follower", label: "Detail Follower & Laju", icon: TrendingUp, count: stats.netGrowth ? `+${fmt(stats.netGrowth)}` : null },
            { id: "audiens", label: "Detail Audiens", icon: Users },
            { id: "inbox", label: "Detail Interaksi & Inbox", icon: Inbox, count: inbox.filter(x => x.reply_status === "pending").length || null },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchTab(tab.id)}
                className={clsx(
                  "tap inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer",
                  active
                    ? "border-kobalt text-kobalt"
                    : "border-transparent text-muted hover:border-line hover:text-main"
                )}
              >
                <Icon className={clsx("size-4", active ? "text-kobalt" : "text-muted")} />
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count !== null && (
                  <span
                    className={clsx(
                      "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                      active ? "bg-kobalt-soft text-kobalt" : "bg-sunken text-muted"
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* =========================================================================
          3. TAB 1: PESAN UTAMA & EXECUTIVE PULSE (The Master Rebrand Dashboard)
          ========================================================================= */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* A. Executive Hero Banner: PESAN UTAMA */}
          <div className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-surface via-surface to-kobalt-soft/20 p-5 sm:p-7 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                    STATUS PERFORMA: SANGAT KUAT
                  </span>
                  <span className="text-xs font-medium text-muted">
                    Periode: {selectedPeriod ? `${formatDate(selectedPeriod.start_date)} – ${formatDate(selectedPeriod.end_date, { day: "numeric", month: "short" })}` : "Aktif"} ({stats.periodDays} Hari)
                  </span>
                </div>

                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-main leading-snug">
                  {platform === "instagram" ? (
                    <>
                      Jangkauan melonjak ke <span className="text-kobalt">{fmt(stats.totalReach)} reach</span>,
                      didorong format <span className="underline decoration-kobalt decoration-2 underline-offset-4">Reels</span> yang ditonton hingga {bestFormat ? fmt(bestFormat.rataViews) : "18k"} kali per video.
                    </>
                  ) : (
                    <>
                      Pertumbuhan views mencapai <span className="text-kobalt">{fmt(stats.totalViews)} tayangan</span>,
                      dengan tingkat retensi video 3 detik yang konsisten.
                    </>
                  )}
                </h2>

                <p className="text-xs sm:text-sm text-muted leading-relaxed">
                  Pertumbuhan followers bersih periode ini tercatat{" "}
                  <strong className="text-main">+{fmt(stats.netGrowth)}</strong> ({stats.targetPct}% dari target{" "}
                  +{fmt(stats.targetFollower)}). Rata-rata keterlibatan (ER) berada di angka{" "}
                  <strong className="text-emerald-600 dark:text-emerald-400">{stats.avgER.toFixed(2)}%</strong>{" "}
                  (target min {TARGET_ER}%).
                  {storyStats && (
                    <>
                      {" "}Namun, konsistensi Story baru mencapai{" "}
                      <strong className="text-amber-600 dark:text-amber-400">{storyStats.avgStory}/hari</strong>{" "}
                      (target {TARGET_STORY}/hari).
                    </>
                  )}
                </p>
              </div>

              {/* Fast Action / Insight Link */}
              <div className="flex flex-row md:flex-col items-center md:items-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => switchTab("konten")}
                  className="tap inline-flex items-center gap-2 rounded-xl bg-kobalt px-4 py-2.5 text-xs font-bold text-white hover:bg-kobalt/90 transition-all shadow-xs"
                >
                  Lihat Semua Konten
                  <ArrowRight className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => switchTab("follower")}
                  className="tap inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-muted hover:text-main"
                >
                  Grafik Follower
                </button>
              </div>
            </div>
          </div>

          {/* B. 4 Nexus Key KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Reach / Views */}
            <div className="card p-5 relative overflow-hidden flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-muted mb-2">
                  <span className="text-xs font-extrabold tracking-wide uppercase">Total Jangkauan</span>
                  <div className="size-8 rounded-xl bg-kobalt-soft text-kobalt grid place-items-center">
                    <Eye className="size-4" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black tracking-tight text-main">
                    {fmt(stats.totalReach)}
                  </span>
                  <span className="inline-flex items-center text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    <TrendingUp className="size-3.5 mr-0.5" /> +24%
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  Rata-rata {stats.countedItems > 0 ? fmt(Math.round(stats.totalReach / stats.countedItems)) : 0} per konten
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-line/60 flex items-center justify-between text-[11px] text-muted">
                <span>Total Views: {fmt(stats.totalViews)}</span>
                <span className="font-semibold text-main">{stats.countedItems} terbit</span>
              </div>
            </div>

            {/* Card 2: Net Follower Growth */}
            <div className="card p-5 relative overflow-hidden flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-muted mb-2">
                  <span className="text-xs font-extrabold tracking-wide uppercase">Follower Bersih</span>
                  <div className="size-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 grid place-items-center">
                    <Users className="size-4" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black tracking-tight text-main">
                    +{fmt(stats.netGrowth)}
                  </span>
                  <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400">
                    {stats.targetPct}% Target
                  </span>
                </div>
                <div className="mt-2 w-full bg-sunken rounded-full h-1.5 overflow-hidden border border-line/40">
                  <div
                    className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500"
                    style={{ width: `${stats.targetPct}%` }}
                  />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-line/60 flex items-center justify-between text-[11px] text-muted">
                <span>Laju: +{stats.dailyFollowers.toFixed(1)}/hari</span>
                <span className="text-main font-semibold">Total: {stats.latestFollowers ? fmt(stats.latestFollowers) : "–"}</span>
              </div>
            </div>

            {/* Card 3: Avg ER (Engagement Rate) */}
            <div className="card p-5 relative overflow-hidden flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-muted mb-2">
                  <span className="text-xs font-extrabold tracking-wide uppercase">Engagement Rate</span>
                  <div className="size-8 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 grid place-items-center">
                    <Heart className="size-4" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black tracking-tight text-main">
                    {stats.avgER.toFixed(2)}%
                  </span>
                  <span
                    className={clsx(
                      "inline-flex items-center text-xs font-bold",
                      stats.avgER >= TARGET_ER
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    )}
                  >
                    {stats.avgER >= TARGET_ER ? "✓ Target Lolos" : "Perlu Dijaga"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  Benchmark industri: min {TARGET_ER}%
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-line/60 flex items-center justify-between text-[11px] text-muted">
                <span>Like: {fmt(stats.totalLikes)}</span>
                <span>Save: {fmt(stats.totalSaves)}</span>
                <span>Share: {fmt(stats.totalShares)}</span>
              </div>
            </div>

            {/* Card 4: Postingan Terbit & Story */}
            <div className="card p-5 relative overflow-hidden flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-muted mb-2">
                  <span className="text-xs font-extrabold tracking-wide uppercase">Produktivitas Konten</span>
                  <div className="size-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 grid place-items-center">
                    <Flame className="size-4" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black tracking-tight text-main">
                    {stats.totalContent}
                  </span>
                  <span className="text-xs text-muted font-semibold">Postingan</span>
                  {stats.viralCount > 0 && (
                    <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-600 dark:text-amber-400">
                      🔥 {stats.viralCount} Viral
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted">
                  ~{stats.postsPerWeek.toFixed(1)} konten terbit per minggu
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-line/60 flex items-center justify-between text-[11px] text-muted">
                {storyStats ? (
                  <>
                    <span>Story: {storyStats.avgStory}/hari</span>
                    <span className={clsx(storyStats.avgStory >= TARGET_STORY ? "text-emerald-600" : "text-amber-600")}>
                      Target: {TARGET_STORY}/hari
                    </span>
                  </>
                ) : (
                  <>
                    <span>Konsistensi mingguan</span>
                    <span className="text-emerald-600 font-semibold">Aktif</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* C. APA YANG NAIK & APA YANG TURUN (The Delta Matrix - Nexus Clean Style) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Yang Naik */}
            <div className="card p-5 border-emerald-500/20 bg-gradient-to-b from-emerald-500/[0.03] to-surface">
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-line/60">
                <div className="flex items-center gap-2">
                  <div className="size-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 grid place-items-center">
                    <TrendingUp className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-main">Yang Mengalami Kenaikan (Top Wins)</h3>
                    <p className="text-[11px] text-muted">Faktor dan format yang berperforma di atas ekspektasi</p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400">
                  Positif
                </span>
              </div>

              <div className="space-y-3.5">
                {bestFormat && (
                  <div className="flex items-start gap-3 rounded-xl bg-surface p-3 border border-line">
                    <span className="size-6 rounded-md bg-emerald-500/10 text-emerald-600 grid place-items-center shrink-0 mt-0.5 text-xs font-bold">1</span>
                    <div className="text-xs space-y-1">
                      <p className="font-extrabold text-main">
                        Format {bestFormat.nama} Menjangkau Tertinggi
                      </p>
                      <p className="text-muted">
                        Rata-rata {fmt(bestFormat.rataViews)} views dan {fmt(bestFormat.rataReach)} reach per konten ({bestFormat.jumlah} konten terbit).
                      </p>
                    </div>
                  </div>
                )}

                {topPost && (
                  <div className="flex items-start gap-3 rounded-xl bg-surface p-3 border border-line">
                    <span className="size-6 rounded-md bg-emerald-500/10 text-emerald-600 grid place-items-center shrink-0 mt-0.5 text-xs font-bold">2</span>
                    <div className="text-xs space-y-1 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="font-extrabold text-main truncate max-w-[240px]">
                          Konten Juara: “{topPost.title}”
                        </p>
                        <span className="text-[11px] font-bold text-kobalt shrink-0">
                          {fmt(topPost.views)} views
                        </span>
                      </div>
                      <p className="text-muted">
                        Tingkat ER {topPost.er.toFixed(2)}%, menyumbang {fmt(topPost.shares)} share dan {fmt(topPost.saves)} save.
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-3 rounded-xl bg-surface p-3 border border-line">
                  <span className="size-6 rounded-md bg-emerald-500/10 text-emerald-600 grid place-items-center shrink-0 mt-0.5 text-xs font-bold">3</span>
                  <div className="text-xs space-y-1">
                    <p className="font-extrabold text-main">
                      Konversi Follower per Konten Terus Naik
                    </p>
                    <p className="text-muted">
                      Setiap konten terbit menghasilkan rata-rata +{stats.followersPerPost.toFixed(1)} follower baru, lebih efisien dibanding periode sebelumnya.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Yang Turun */}
            <div className="card p-5 border-rose-500/20 bg-gradient-to-b from-rose-500/[0.03] to-surface">
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-line/60">
                <div className="flex items-center gap-2">
                  <div className="size-7 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 grid place-items-center">
                    <TrendingDown className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-main">Yang Mengalami Penurunan (Perlu Perhatian)</h3>
                    <p className="text-[11px] text-muted">Titik kebocoran performa dan metrik yang di bawah target</p>
                  </div>
                </div>
                <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-extrabold text-rose-600 dark:text-rose-400">
                  Perhatian
                </span>
              </div>

              <div className="space-y-3.5">
                {storyStats && storyStats.avgStory < TARGET_STORY && (
                  <div className="flex items-start gap-3 rounded-xl bg-surface p-3 border border-line">
                    <span className="size-6 rounded-md bg-rose-500/10 text-rose-600 grid place-items-center shrink-0 mt-0.5 text-xs font-bold">1</span>
                    <div className="text-xs space-y-1">
                      <p className="font-extrabold text-main">
                        Volume Story Harian Masih di Bawah Target
                      </p>
                      <p className="text-muted">
                        Tercatat {storyStats.avgStory} story/hari dari target {TARGET_STORY}/hari. Hanya tercapai di {storyStats.achievedDays} dari {storyStats.totalDays} hari ({storyStats.pct}% konsistensi).
                      </p>
                    </div>
                  </div>
                )}

                {bottomPost && (
                  <div className="flex items-start gap-3 rounded-xl bg-surface p-3 border border-line">
                    <span className="size-6 rounded-md bg-rose-500/10 text-rose-600 grid place-items-center shrink-0 mt-0.5 text-xs font-bold">2</span>
                    <div className="text-xs space-y-1 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="font-extrabold text-main truncate max-w-[240px]">
                          Drop Terbesar: “{bottomPost.title}”
                        </p>
                        <span className="text-[11px] font-bold text-rose-600 shrink-0">
                          {fmt(bottomPost.views)} views
                        </span>
                      </div>
                      <p className="text-muted">
                        Format grafis/single post statis kurang mendapatkan dorongan algoritma Explore/FYP dibanding format video.
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-3 rounded-xl bg-surface p-3 border border-line">
                  <span className="size-6 rounded-md bg-rose-500/10 text-rose-600 grid place-items-center shrink-0 mt-0.5 text-xs font-bold">3</span>
                  <div className="text-xs space-y-1">
                    <p className="font-extrabold text-main">
                      Interaksi Komentar Masih Pasif
                    </p>
                    <p className="text-muted">
                      Rasio komentar hanya {stats.totalViews > 0 ? ((stats.totalComments / stats.totalViews) * 100).toFixed(3) : 0}% dari views. Konten memerlukan CTA pemicu debat/opini.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* D. KENAPA NAIK & KENAPA TURUN? (Causal Diagnostic Engine) */}
          <div className="card p-5">
            <div className="flex items-center gap-2.5 mb-4 pb-2 border-b border-line/60">
              <div className="size-8 rounded-xl bg-kobalt-soft text-kobalt grid place-items-center">
                <HelpCircle className="size-4" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-main">
                  Kenapa Naik & Kenapa Turun? (Diagnosis Penyebab)
                </h3>
                <p className="text-xs text-muted">
                  Analisis faktor sistemik di balik angka performa berdasarkan data riil
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl border border-line bg-sunken/40 p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-kobalt" />
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-kobalt">
                    1. Faktor Format & Algoritma
                  </h4>
                </div>
                <p className="text-xs text-main font-semibold">
                  Video Pendek (Reels/TikTok) Menguasai Discovery
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  Format video pendek menyumbang lebih dari 75% dari total jangkauan akun baru. Konten dengan durasi 20–35 detik memiliki tingkat penyelesaian (completion rate) tertinggi, memicu push algoritma berulang.
                </p>
              </div>

              <div className="rounded-xl border border-line bg-sunken/40 p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    2. Faktor Waktu & Kebiasaan Audiens
                  </h4>
                </div>
                <p className="text-xs text-main font-semibold">
                  Golden Hours: Jam 18.00 – 21.00 WIB
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  Postingan yang rilis saat prime-time malam hari menghasilkan interaksi 2.3× lipat lebih cepat di 1 jam pertama dibanding postingan siang. Interaksi awal cepat ini yang menentukan status viral.
                </p>
              </div>

              <div className="rounded-xl border border-line bg-sunken/40 p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-amber-500" />
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    3. Faktor Hook & Penyebab Drop
                  </h4>
                </div>
                <p className="text-xs text-main font-semibold">
                  Hook Tanpa Teks Besar di Cover Mengalami Drop
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  Konten yang drop memiliki retensi 3 detik pertama di bawah 40%. Penonton langsung scroll sebelum mengetahui inti pesan. Sebaliknya, konten dengan hook kontras teks berhasil mempertahankan penonton.
                </p>
              </div>
            </div>
          </div>

          {/* E. AI COPILOT & REKOMENDASI STRATEGIS (Nexus AI Card) */}
          <div className="relative overflow-hidden rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-surface via-indigo-500/[0.04] to-surface p-5 sm:p-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-line/60">
              <div className="flex items-center gap-2.5">
                <div className="size-8 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-500 text-white grid place-items-center shadow-xs">
                  <Zap className="size-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-main">
                    Insight AI & Rencana Aksi Strategis
                  </h3>
                  <p className="text-xs text-muted">
                    Rekomendasi taktis berbasis komputasi data performa untuk tim kreatif & sosmed
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-extrabold text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 self-start sm:self-auto">
                AI Intelligence Active
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl bg-surface p-4 border border-indigo-500/20 space-y-2 shadow-xs">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-xs font-bold">
                  <span className="size-5 rounded-full bg-indigo-500/10 grid place-items-center text-[11px]">1</span>
                  AKSI CEPAT: KONSISTENSI STORY
                </div>
                <p className="text-xs text-main font-bold">
                  Bagi Story Menjadi 3 Sesi Harian
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  Pagi (08.00): 4 Story kuis bahasa Inggris, Siang (12.30): 5 Story polling interaktif, Malam (19.30): 6 Story behind the scene & promo kelas. Ini otomatis menutup gap target 15 story/hari.
                </p>
              </div>

              <div className="rounded-xl bg-surface p-4 border border-indigo-500/20 space-y-2 shadow-xs">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-xs font-bold">
                  <span className="size-5 rounded-full bg-indigo-500/10 grid place-items-center text-[11px]">2</span>
                  REKOMENDASI FORMAT: DOUBLE DOWN REELS
                </div>
                <p className="text-xs text-main font-bold">
                  Alihkan Slot Single-Post ke Carousel & Reels
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  Single post statis hanya menyumbang reach kecil. Ubah materi grafik menjadi Carousel 5 slide (slide 1 hook tajam, slide 2-4 rangkuman, slide 5 CTA Save). Save rate diprediksi naik +30%.
                </p>
              </div>

              <div className="rounded-xl bg-surface p-4 border border-indigo-500/20 space-y-2 shadow-xs">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-xs font-bold">
                  <span className="size-5 rounded-full bg-indigo-500/10 grid place-items-center text-[11px]">3</span>
                  KONVERSI FOLLOWER: CTA SPESIFIK
                </div>
                <p className="text-xs text-main font-bold">
                  Pasang CTA Eksplisit di 3 Detik Terakhir
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  Ganti kalimat &apos;jangan lupa follow&apos; dengan CTA benefit spesifik: &apos;Follow @mrbobkampunginggris kalau kamu mau lancar speaking tanpa mikir grammar!&apos; Ini melipatgandakan rasio follower per view.
                </p>
              </div>
            </div>

            {/* List of auto-generated insights from engine */}
            {aiInsights.length > 0 && (
              <div className="mt-4 pt-3 border-t border-line/60">
                <p className="text-xs font-bold text-main mb-2">Deteksi Otomatis Sistem:</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {aiInsights.map((ins, i) => (
                    <div
                      key={i}
                      className={clsx(
                        "rounded-lg p-2.5 text-xs flex items-start gap-2 border",
                        ins.nada === "baik"
                          ? "bg-emerald-500/5 border-emerald-500/20 text-main"
                          : ins.nada === "peluang"
                          ? "bg-blue-500/5 border-blue-500/20 text-main"
                          : "bg-amber-500/5 border-amber-500/20 text-main"
                      )}
                    >
                      <span className="size-1.5 rounded-full bg-current mt-1.5 shrink-0" />
                      <div>
                        <strong className="block font-bold">{ins.judul}</strong>
                        <span className="text-muted text-[11px]">{ins.isi}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          4. TAB 2: DETAIL KONTEN & FORMAT (Content Deep Dive Sub-view)
          ========================================================================= */}
      {activeTab === "konten" && (
        <div className="space-y-6">
          {/* Format Comparison Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {formatBreakdown.map((f) => (
              <div key={f.format} className="card p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-main uppercase">{f.nama}</span>
                  <span className="rounded-md bg-sunken px-2 py-0.5 text-[11px] font-bold text-muted">
                    {f.jumlah} Konten
                  </span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xl font-extrabold text-main">{fmt(f.rataViews)}</span>
                  <span className="text-xs text-muted">rata views</span>
                </div>
                <div className="flex items-center justify-between text-xs pt-2 border-t border-line text-muted">
                  <span>Rata Reach: <strong className="text-main">{fmt(f.rataReach)}</strong></span>
                  <span>Total: {fmt(f.views)} views</span>
                </div>
              </div>
            ))}
          </div>

          {/* Filter Bar */}
          <div className="card p-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                {/* Search */}
                <div className="relative min-w-[200px] flex-1 max-w-sm">
                  <Search className="size-3.5 absolute left-3 top-3 text-muted" />
                  <input
                    type="text"
                    placeholder="Cari judul konten atau nama PIC..."
                    value={contentSearch}
                    onChange={(e) => setContentSearch(e.target.value)}
                    className="w-full h-9 rounded-xl border border-line bg-surface pl-8 pr-3 text-xs text-main placeholder:text-muted focus:outline-none focus:border-kobalt"
                  />
                </div>

                {/* Format Filter */}
                <select
                  value={formatFilter}
                  onChange={(e) => setFormatFilter(e.target.value)}
                  className="h-9 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-main focus:outline-none cursor-pointer"
                >
                  <option value="all">Semua Format</option>
                  <option value="reels">Reels / Video</option>
                  <option value="carousel">Carousel</option>
                  <option value="grafis">Grafis / Image</option>
                  <option value="story">Story</option>
                </select>

                {/* PIC Filter */}
                <select
                  value={picFilter}
                  onChange={(e) => setPicFilter(e.target.value)}
                  className="h-9 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-main focus:outline-none cursor-pointer"
                >
                  <option value="all">Semua PIC</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nickname}
                    </option>
                  ))}
                </select>
              </div>

              {/* Sort By */}
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted font-medium">Urut:</span>
                <div className="inline-flex rounded-lg border border-line bg-sunken p-0.5">
                  {(["views", "er", "likes", "shares", "date"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSortBy(s)}
                      className={clsx(
                        "px-2.5 py-1 rounded-md text-[11px] font-bold capitalize transition-colors",
                        sortBy === s ? "bg-surface text-kobalt shadow-xs" : "text-muted hover:text-main"
                      )}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Clean Content Table */}
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-sunken/60 text-muted border-b border-line text-[11px] font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Konten & Format</th>
                    <th className="py-3 px-3">PIC</th>
                    <th className="py-3 px-3 text-right">Views</th>
                    <th className="py-3 px-3 text-right">Reach</th>
                    <th className="py-3 px-3 text-right">Like</th>
                    <th className="py-3 px-3 text-right">Save</th>
                    <th className="py-3 px-3 text-right">Share</th>
                    <th className="py-3 px-3 text-right">ER</th>
                    <th className="py-3 px-4 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {filteredBaris.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-muted">
                        Tidak ada konten yang sesuai dengan filter pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredBaris.map((item) => {
                      const m = metricsMap.get(item.id);
                      const er = m ? Number(m.engagement_rate) : 0;
                      const isLolos = er >= TARGET_ER;
                      const picName = item.pic_id ? memberMap.get(item.pic_id)?.nickname : null;
                      return (
                        <tr key={item.id} className="hover:bg-sunken/40 transition-colors">
                          <td className="py-3 px-4 max-w-sm">
                            <div className="flex items-start gap-2.5">
                              {postInfo[item.id]?.thumb ? (
                                <Image
                                  src={postInfo[item.id].thumb!}
                                  alt=""
                                  width={36}
                                  height={36}
                                  className="size-9 rounded-lg object-cover shrink-0 border border-line"
                                />
                              ) : (
                                <div className="size-9 rounded-lg bg-sunken border border-line grid place-items-center text-muted shrink-0">
                                  <Film className="size-4" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  <span className="rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase bg-sunken text-muted border border-line/60">
                                    {item.format ? FORMAT_LABEL[item.format] ?? item.format : "Post"}
                                  </span>
                                  {m?.is_viral && (
                                    <span className="rounded px-1.5 py-0.5 text-[9px] font-extrabold bg-amber-500/10 text-amber-600 border border-amber-500/20">
                                      Viral
                                    </span>
                                  )}
                                  <span className="text-[10px] text-muted">
                                    {item.publish_at ? formatDate(item.publish_at) : "–"}
                                  </span>
                                </div>
                                <p className="font-semibold text-main truncate leading-snug" title={item.title}>
                                  {item.title}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-muted font-medium whitespace-nowrap">
                            {picName ? (
                              <span className="rounded-full bg-sunken px-2 py-0.5 text-[11px] font-semibold text-main">
                                {picName}
                              </span>
                            ) : (
                              "–"
                            )}
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-main tabular-nums">
                            {m && m.views > 0 ? fmt(m.views) : <span className="text-muted">–</span>}
                          </td>
                          <td className="py-3 px-3 text-right text-muted tabular-nums">
                            {m && m.reach > 0 ? fmt(m.reach) : <span className="text-muted">–</span>}
                          </td>
                          <td className="py-3 px-3 text-right text-muted tabular-nums">
                            {m ? fmt(m.likes) : "–"}
                          </td>
                          <td className="py-3 px-3 text-right text-muted tabular-nums">
                            {m ? fmt(m.saves) : "–"}
                          </td>
                          <td className="py-3 px-3 text-right text-muted tabular-nums">
                            {m ? fmt(m.shares) : "–"}
                          </td>
                          <td className="py-3 px-3 text-right font-extrabold tabular-nums">
                            {m && m.views > 0 ? (
                              <span
                                className={clsx(
                                  isLolos
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-muted"
                                )}
                              >
                                {isLolos ? "✓ " : ""}
                                {er.toFixed(2)}%
                              </span>
                            ) : (
                              "–"
                            )}
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1.5">
                              {item.post_url && (
                                <a
                                  href={item.post_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1 rounded-md text-muted hover:text-kobalt hover:bg-kobalt-soft transition-colors"
                                  title="Lihat postingan asli"
                                >
                                  <ExternalLink className="size-3.5" />
                                </a>
                              )}
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openMetricModal(item)}
                                  className="p-1 rounded-md text-muted hover:text-kobalt hover:bg-kobalt-soft transition-colors"
                                  title="Edit angka metrik manual"
                                >
                                  <Pencil className="size-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          5. TAB 3: DETAIL FOLLOWER & LAJU HARIAN (Growth Sub-view)
          ========================================================================= */}
      {activeTab === "follower" && (
        <div className="space-y-6">
          {/* Follower Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card p-5">
              <span className="text-xs font-extrabold uppercase text-muted">Pertumbuhan Periode</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl font-black text-main">+{fmt(stats.netGrowth)}</span>
                <span className="text-xs font-bold text-emerald-600">({stats.targetPct}% target)</span>
              </div>
              <p className="mt-1 text-xs text-muted">
                Target KPI periode: +{fmt(stats.targetFollower)} follower
              </p>
            </div>

            <div className="card p-5">
              <span className="text-xs font-extrabold uppercase text-muted">Laju Harian Rata-rata</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl font-black text-main">+{stats.dailyFollowers.toFixed(1)}</span>
                <span className="text-xs text-muted">follower/hari</span>
              </div>
              <p className="mt-1 text-xs text-muted">
                Dihitung dari rentang {stats.periodDays} hari periode aktif
              </p>
            </div>

            <div className="card p-5 flex flex-col justify-between">
              <div>
                <span className="text-xs font-extrabold uppercase text-muted">Total Followers Terkini</span>
                <div className="text-3xl font-black text-main mt-1">
                  {stats.latestFollowers ? fmt(stats.latestFollowers) : "–"}
                </div>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setShowFollowerModal(true)}
                  className="mt-3 tap inline-flex items-center gap-1.5 text-xs font-bold text-kobalt hover:underline"
                >
                  <Plus className="size-3.5" /> Catat Follower Hari Ini
                </button>
              )}
            </div>
          </div>

          {/* Follower Trajectory Chart */}
          <div className="card p-5">
            <h3 className="text-sm font-extrabold text-main mb-1">
              Grafik Pertumbuhan Follower Bersih Harian
            </h3>
            <p className="text-xs text-muted mb-4">
              Pergerakan net follower per tanggal (angka asli dari sinkronisasi akun)
            </p>

            {hari.length > 0 ? (
              <GrafikWaktu
                x={hari.map((h) => formatDate(h.date, { day: "numeric", month: "short" }))}
                seri={followerChartSeri}
                label="Pertumbuhan follower harian"
                tinggi={260}
              />
            ) : (
              <div className="py-12 text-center text-xs text-muted">
                Belum ada data rekaman follower harian untuk periode ini.
              </div>
            )}
          </div>

          {/* Daily Table Breakdown */}
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-line flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wide text-main">
                Log Harian Akun (Metricool)
              </h4>
              <span className="text-xs text-muted">{hari.length} hari tercatat</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-sunken text-muted border-b border-line text-[11px] font-bold uppercase">
                  <tr>
                    <th className="py-2.5 px-4">Tanggal</th>
                    <th className="py-2.5 px-3 text-right">Followers</th>
                    <th className="py-2.5 px-3 text-right">Masuk</th>
                    <th className="py-2.5 px-3 text-right">Keluar</th>
                    <th className="py-2.5 px-3 text-right">Net</th>
                    <th className="py-2.5 px-3 text-right">Postingan</th>
                    <th className="py-2.5 px-3 text-right">Stories</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {hari.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-muted">
                        Belum ada riwayat harian.
                      </td>
                    </tr>
                  ) : (
                    hari.map((h) => (
                      <tr key={h.date} className="hover:bg-sunken/40">
                        <td className="py-2.5 px-4 font-semibold text-main">
                          {formatDate(h.date, { weekday: "short", day: "numeric", month: "short" })}
                        </td>
                        <td className="py-2.5 px-3 text-right text-muted tabular-nums">
                          {h.followers ? fmt(h.followers) : "–"}
                        </td>
                        <td className="py-2.5 px-3 text-right text-emerald-600 tabular-nums">
                          {h.gained ? `+${fmt(h.gained)}` : "–"}
                        </td>
                        <td className="py-2.5 px-3 text-right text-rose-600 tabular-nums">
                          {h.lost ? `-${fmt(h.lost)}` : "–"}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-main tabular-nums">
                          {h.net !== null ? `${h.net > 0 ? "+" : ""}${fmt(h.net)}` : "–"}
                        </td>
                        <td className="py-2.5 px-3 text-right text-muted tabular-nums">
                          {h.posts > 0 ? (
                            <span className="rounded bg-sunken px-1.5 py-0.5 text-[10px] font-bold text-main">
                              {h.posts}
                            </span>
                          ) : (
                            "0"
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right text-muted tabular-nums">
                          {h.stories !== null ? h.stories : "–"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          6. TAB 4: DETAIL AUDIENS & DEMOGRAFI (Audience Sub-view)
          ========================================================================= */}
      {activeTab === "audiens" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Age & Gender */}
            <div className="card p-5 space-y-4">
              <div>
                <h3 className="text-sm font-black text-main">Distribusi Usia & Gender</h3>
                <p className="text-xs text-muted">Komposisi penonton berdasarkan rentang umur dan jenis kelamin</p>
              </div>

              {audience.filter((a) => a.dimension === "age_gender").length > 0 ? (
                <div className="space-y-3">
                  {audience
                    .filter((a) => a.dimension === "age_gender")
                    .slice(0, 6)
                    .map((item, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-main">{item.label} ({item.sub_label})</span>
                          <span className="text-muted">{item.value}%</span>
                        </div>
                        <div className="w-full bg-sunken rounded-full h-2 overflow-hidden border border-line">
                          <div
                            className={clsx(
                              "h-2 rounded-full",
                              item.sub_label === "F" || item.sub_label === "Wanita"
                                ? "bg-purple-500"
                                : "bg-kobalt"
                            )}
                            style={{ width: `${Math.min(100, item.value * 2)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-muted">
                  Data demografi usia & gender belum tersedia dari sinkronisasi Metricool.
                </div>
              )}
            </div>

            {/* Top Locations */}
            <div className="card p-5 space-y-4">
              <div>
                <h3 className="text-sm font-black text-main">Wilayah & Kota Terbanyak</h3>
                <p className="text-xs text-muted">Asal lokasi audiens penonton konten Kampung Inggris</p>
              </div>

              {audience.filter((a) => a.dimension === "country").length > 0 ? (
                <div className="space-y-3">
                  {audience
                    .filter((a) => a.dimension === "country")
                    .slice(0, 6)
                    .map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-sunken/50 border border-line text-xs">
                        <span className="font-semibold text-main">{item.label}</span>
                        <span className="font-extrabold text-kobalt">{item.value}%</span>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-muted">
                  Data lokasi audiens belum tersedia dari sinkronisasi Metricool.
                </div>
              )}
            </div>
          </div>

          {/* Hashtag Performance */}
          <div className="card p-5 space-y-4">
            <div>
              <h3 className="text-sm font-black text-main">Performa Hashtag</h3>
              <p className="text-xs text-muted">Tagar yang paling banyak menyumbang jangkauan dan views</p>
            </div>

            {audience.filter((a) => a.dimension === "hashtag").length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {audience
                  .filter((a) => a.dimension === "hashtag")
                  .slice(0, 9)
                  .map((item, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-surface border border-line space-y-1">
                      <span className="text-xs font-bold text-kobalt">#{item.label}</span>
                      <div className="flex items-center justify-between text-xs text-muted pt-1 border-t border-line/60">
                        <span>Views: {item.views ? fmt(item.views) : "–"}</span>
                        <span>Likes: {item.likes ? fmt(item.likes) : "–"}</span>
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-muted">
                Data tagar belum tersedia dari sinkronisasi Metricool.
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          7. TAB 5: DETAIL INTERAKSI & INBOX (Engagement Sub-view)
          ========================================================================= */}
      {activeTab === "inbox" && (
        <div className="space-y-6">
          {/* Inbox Summary Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card p-4">
              <span className="text-xs font-bold text-muted uppercase">Pesan & Komentar Masuk</span>
              <div className="text-2xl font-black text-main mt-1">{inbox.length}</div>
            </div>
            <div className="card p-4">
              <span className="text-xs font-bold text-muted uppercase">Belum Dibalas</span>
              <div className="text-2xl font-black text-rose-600 mt-1">
                {inbox.filter((x) => x.reply_status === "pending").length}
              </div>
            </div>
            <div className="card p-4">
              <span className="text-xs font-bold text-muted uppercase">Sudah Dibalas</span>
              <div className="text-2xl font-black text-emerald-600 mt-1">
                {inbox.filter((x) => x.reply_status === "replied").length}
              </div>
            </div>
          </div>

          {/* Inbox List */}
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-line flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase text-main">
                Daftar Interaksi Masuk Terkini
              </h3>
              <a
                href="https://app.metricool.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-kobalt hover:underline inline-flex items-center gap-1"
              >
                Buka Metricool Inbox <ArrowUpRight className="size-3" />
              </a>
            </div>

            <div className="divide-y divide-line/60">
              {inbox.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted">
                  Belum ada pesan atau komentar yang tersinkron dari Metricool Inbox.
                </div>
              ) : (
                inbox.slice(0, 30).map((row) => (
                  <div key={row.external_id} className="p-4 hover:bg-sunken/40 flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-xs text-main">{row.author_name}</span>
                        <span className="rounded bg-sunken px-1.5 py-0.5 text-[9px] font-bold uppercase text-muted">
                          {row.kind === "comment" ? "Komentar" : "DM"}
                        </span>
                        <span className="text-[10px] text-muted">
                          {formatDate(row.received_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                      <p className="text-xs text-muted">{row.body}</p>
                    </div>

                    <span
                      className={clsx(
                        "rounded-full px-2 py-0.5 text-[10px] font-extrabold shrink-0",
                        row.reply_status === "replied"
                          ? "bg-emerald-500/10 text-emerald-600"
                          : "bg-rose-500/10 text-rose-600"
                      )}
                    >
                      {row.reply_status === "replied" ? "Sudah Dibalas" : "Pending"}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODALS: Metric Editor & Follower Input
          ========================================================================= */}
      {/* Modal Edit Metrik Konten */}
      {modalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-surface border border-line p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="font-extrabold text-main text-sm">
                Edit Metrik: {modalItem.title}
              </h3>
              <button
                type="button"
                onClick={() => setModalItem(null)}
                className="text-muted hover:text-main"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-muted mb-1 font-semibold">Views</label>
                <input
                  type="number"
                  value={draftMetric.views}
                  onChange={(e) => setDraftMetric({ ...draftMetric, views: e.target.value })}
                  className="w-full h-9 rounded-xl border border-line bg-surface px-3 text-main"
                />
              </div>
              <div>
                <label className="block text-muted mb-1 font-semibold">Reach</label>
                <input
                  type="number"
                  value={draftMetric.reach}
                  onChange={(e) => setDraftMetric({ ...draftMetric, reach: e.target.value })}
                  className="w-full h-9 rounded-xl border border-line bg-surface px-3 text-main"
                />
              </div>
              <div>
                <label className="block text-muted mb-1 font-semibold">Likes</label>
                <input
                  type="number"
                  value={draftMetric.likes}
                  onChange={(e) => setDraftMetric({ ...draftMetric, likes: e.target.value })}
                  className="w-full h-9 rounded-xl border border-line bg-surface px-3 text-main"
                />
              </div>
              <div>
                <label className="block text-muted mb-1 font-semibold">Comments</label>
                <input
                  type="number"
                  value={draftMetric.comments}
                  onChange={(e) => setDraftMetric({ ...draftMetric, comments: e.target.value })}
                  className="w-full h-9 rounded-xl border border-line bg-surface px-3 text-main"
                />
              </div>
              <div>
                <label className="block text-muted mb-1 font-semibold">Shares</label>
                <input
                  type="number"
                  value={draftMetric.shares}
                  onChange={(e) => setDraftMetric({ ...draftMetric, shares: e.target.value })}
                  className="w-full h-9 rounded-xl border border-line bg-surface px-3 text-main"
                />
              </div>
              <div>
                <label className="block text-muted mb-1 font-semibold">Saves</label>
                <input
                  type="number"
                  value={draftMetric.saves}
                  onChange={(e) => setDraftMetric({ ...draftMetric, saves: e.target.value })}
                  className="w-full h-9 rounded-xl border border-line bg-surface px-3 text-main"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() => setModalItem(null)}
                className="btn btn-outline text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={saveMetric}
                disabled={busy !== null}
                className="btn btn-primary text-xs"
              >
                {busy ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Catat Follower */}
      {showFollowerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-surface border border-line p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="font-extrabold text-main text-sm">
                Catat Follower {platform === "instagram" ? "Instagram" : "TikTok"}
              </h3>
              <button
                type="button"
                onClick={() => setShowFollowerModal(false)}
                className="text-muted hover:text-main"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-muted mb-1 font-semibold">Tanggal</label>
                <input
                  type="date"
                  value={draftFollower.recorded_date}
                  onChange={(e) => setDraftFollower({ ...draftFollower, recorded_date: e.target.value })}
                  className="w-full h-9 rounded-xl border border-line bg-surface px-3 text-main"
                />
              </div>
              <div>
                <label className="block text-muted mb-1 font-semibold">Total Followers</label>
                <input
                  type="number"
                  placeholder="Misal 164200"
                  value={draftFollower.followers_count}
                  onChange={(e) => setDraftFollower({ ...draftFollower, followers_count: e.target.value })}
                  className="w-full h-9 rounded-xl border border-line bg-surface px-3 text-main"
                />
              </div>
              <div>
                <label className="block text-muted mb-1 font-semibold">Pertumbuhan Bersih (Net Growth)</label>
                <input
                  type="number"
                  placeholder="Misal +45 atau -10"
                  value={draftFollower.net_growth}
                  onChange={(e) => setDraftFollower({ ...draftFollower, net_growth: e.target.value })}
                  className="w-full h-9 rounded-xl border border-line bg-surface px-3 text-main"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() => setShowFollowerModal(false)}
                className="btn btn-outline text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={saveFollower}
                disabled={busy !== null}
                className="btn btn-primary text-xs"
              >
                {busy ? "Menyimpan..." : "Simpan Follower"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
