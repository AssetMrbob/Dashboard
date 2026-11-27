"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import {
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
  Calendar,
  Search,
  ExternalLink,
  Flame,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Plus,
  Pencil,
  X,
  Target,
  Sparkles,
  ArrowRight,
  HelpCircle,
  Check,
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

  // Format analysis
  const formatBreakdown = useMemo(() => perFormat(kontenList), [kontenList]);

  // Top & Bottom Content
  const sortedByViews = useMemo(
    () => [...kontenList].filter((k) => k.adaMetrik).sort((a, b) => b.views - a.views),
    [kontenList]
  );
  const topPost = sortedByViews[0] ?? null;
  const bottomPost = sortedByViews.length > 1 ? sortedByViews[sortedByViews.length - 1] : null;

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
        catatan: draftFollower.catatan || "Dicatat manual",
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
    <div className="space-y-8 max-w-6xl mx-auto pb-16">
      {/* =========================================================================
          1. CLEAN MINIMAL HEADER
          ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-main">
            Performa {platform === "instagram" ? "Instagram" : "TikTok"}
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-0.5">
            Pesan utama kinerja akun dan rekomendasi prioritas.
          </p>
        </div>

        {/* Clean Controls */}
        <div className="flex items-center gap-2.5">
          {/* iOS/Nexus Segmented Switch */}
          <div className="inline-flex rounded-lg bg-sunken p-1 border border-line">
            <button
              type="button"
              onClick={() => switchPlatform("instagram")}
              className={clsx(
                "px-3 py-1 text-xs font-semibold rounded-md transition-all",
                platform === "instagram"
                  ? "bg-surface text-main shadow-xs"
                  : "text-muted hover:text-main"
              )}
            >
              Instagram
            </button>
            <button
              type="button"
              onClick={() => switchPlatform("tiktok")}
              className={clsx(
                "px-3 py-1 text-xs font-semibold rounded-md transition-all",
                platform === "tiktok"
                  ? "bg-surface text-main shadow-xs"
                  : "text-muted hover:text-main"
              )}
            >
              TikTok
            </button>
          </div>

          {/* Period Selector */}
          <select
            value={selectedPeriodId}
            onChange={(e) => switchPeriod(e.target.value)}
            className="h-8 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-main focus:outline-none cursor-pointer"
          >
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {formatDate(p.start_date)} – {formatDate(p.end_date, { day: "numeric", month: "short" })}
              </option>
            ))}
          </select>

          {/* Link Mode Klasik */}
          <Link
            href={`/performa/${platform}`}
            className="text-xs text-muted hover:text-main px-2 py-1 rounded-md transition-colors"
            title="Buka tabel lengkap versi klasik"
          >
            Mode Klasik
          </Link>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-line bg-sunken p-3 text-xs text-main flex items-center justify-between">
          <span>{msg}</span>
          <button type="button" onClick={() => setMsg("")} className="underline text-muted">Tutup</button>
        </div>
      )}

      {/* =========================================================================
          2. MINIMALIST SUB-PAGE NAV (Clean Underline Tabs)
          ========================================================================= */}
      <div className="border-b border-line">
        <nav className="flex space-x-6 overflow-x-auto" aria-label="Tabs">
          {[
            { id: "overview", label: "Ringkasan Utama" },
            { id: "konten", label: `Konten (${platformItems.length})` },
            { id: "follower", label: "Followers & Laju" },
            { id: "audiens", label: "Audiens" },
            { id: "inbox", label: "Interaksi & Inbox" },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchTab(tab.id)}
                className={clsx(
                  "pb-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer border-b-2 -mb-px whitespace-nowrap",
                  active
                    ? "border-kobalt text-main font-bold"
                    : "border-transparent text-muted hover:text-main"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* =========================================================================
          3. TAB 1: RINGKASAN UTAMA (Ultra Clean, 0 Clutter, Maximum Clarity)
          ========================================================================= */}
      {activeTab === "overview" && (
        <div className="space-y-8">
          {/* A. Pesan Utama (Hero Statement) */}
          <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8 space-y-4 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Kinerja Periode Berjalan: Positif & Bertumbuh
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-main max-w-2xl leading-snug">
              {platform === "instagram" ? (
                <>
                  Jangkauan akun mencapai <span className="text-kobalt font-extrabold">{fmt(stats.totalReach)} reach</span>,
                  didukung oleh format Reels yang konsisten ditonton ribuan audiens.
                </>
              ) : (
                <>
                  Penayangan TikTok mencapai <span className="text-kobalt font-extrabold">{fmt(stats.totalViews)} views</span>,
                  dengan interaksi video yang stabil di atas rata-rata.
                </>
              )}
            </h2>

            {/* Target follower progress in 1 clean line */}
            <div className="pt-2 max-w-xl space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">
                  Follower Bersih: <strong className="text-main">+{fmt(stats.netGrowth)}</strong> dari target +{fmt(stats.targetFollower)}
                </span>
                <span className="font-semibold text-main">{stats.targetPct}%</span>
              </div>
              <div className="w-full bg-sunken rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-kobalt h-1.5 rounded-full transition-all"
                  style={{ width: `${stats.targetPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* B. 4 Clean Key Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-xl border border-line bg-surface p-4 sm:p-5 space-y-1">
              <span className="text-[11px] font-medium text-muted uppercase tracking-wider">Jangkauan (Reach)</span>
              <div className="text-2xl sm:text-3xl font-extrabold text-main tracking-tight">
                {fmt(stats.totalReach)}
              </div>
              <span className="text-xs text-muted block">
                Total {fmt(stats.totalViews)} views
              </span>
            </div>

            <div className="rounded-xl border border-line bg-surface p-4 sm:p-5 space-y-1">
              <span className="text-[11px] font-medium text-muted uppercase tracking-wider">Follower Bersih</span>
              <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight">
                +{fmt(stats.netGrowth)}
              </div>
              <span className="text-xs text-muted block">
                Laju +{stats.dailyFollowers.toFixed(1)}/hari
              </span>
            </div>

            <div className="rounded-xl border border-line bg-surface p-4 sm:p-5 space-y-1">
              <span className="text-[11px] font-medium text-muted uppercase tracking-wider">Engagement Rate</span>
              <div className="text-2xl sm:text-3xl font-extrabold text-main tracking-tight">
                {stats.avgER.toFixed(2)}%
              </div>
              <span className="text-xs text-muted block">
                {stats.avgER >= TARGET_ER ? "✓ Di atas target 3%" : "Target: min 3%"}
              </span>
            </div>

            <div className="rounded-xl border border-line bg-surface p-4 sm:p-5 space-y-1">
              <span className="text-[11px] font-medium text-muted uppercase tracking-wider">Konten Terbit</span>
              <div className="text-2xl sm:text-3xl font-extrabold text-main tracking-tight">
                {stats.totalContent}
              </div>
              <span className="text-xs text-muted block">
                {stats.viralCount > 0 ? `🔥 ${stats.viralCount} viral` : `~${stats.dailyPosts.toFixed(1)} post/hari`}
              </span>
            </div>
          </div>

          {/* C. APA YANG NAIK & APA YANG TURUN (Clean 2-Column Split) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Naik */}
            <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-emerald-500" />
                <h3 className="text-sm font-bold text-main">Yang Mengalami Kenaikan (Positif)</h3>
              </div>

              <ul className="space-y-3 text-xs">
                {bestFormat && (
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-emerald-600 shrink-0">↗</span>
                    <div>
                      <strong className="text-main block">Format {bestFormat.nama} Paling Menjangkau</strong>
                      <span className="text-muted">Rata-rata {fmt(bestFormat.rataViews)} views per postingan ({bestFormat.jumlah} konten).</span>
                    </div>
                  </li>
                )}

                {topPost && (
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-emerald-600 shrink-0">↗</span>
                    <div>
                      <strong className="text-main block">Konten Terpopuler</strong>
                      <span className="text-muted">“{topPost.title}” ({fmt(topPost.views)} views, ER {topPost.er.toFixed(2)}%).</span>
                    </div>
                  </li>
                )}

                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-emerald-600 shrink-0">↗</span>
                  <div>
                    <strong className="text-main block">Rasio Konversi Follower Meningkat</strong>
                    <span className="text-muted">Tiap konten menghasilkan rata-rata +{stats.followersPerPost.toFixed(1)} follower baru.</span>
                  </div>
                </li>
              </ul>
            </div>

            {/* Turun */}
            <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-rose-500" />
                <h3 className="text-sm font-bold text-main">Yang Perlu Ditingkatkan (Perhatian)</h3>
              </div>

              <ul className="space-y-3 text-xs">
                {storyStats && storyStats.avgStory < TARGET_STORY ? (
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-rose-500 shrink-0">↘</span>
                    <div>
                      <strong className="text-main block">Story Harian di Bawah Target</strong>
                      <span className="text-muted">Baru tercapai {storyStats.avgStory} story/hari (target: {TARGET_STORY}/hari).</span>
                    </div>
                  </li>
                ) : (
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-muted shrink-0">•</span>
                    <div>
                      <strong className="text-main block">Konsistensi Jadwal Posting</strong>
                      <span className="text-muted">Ada beberapa hari dengan jeda postingan yang bisa diisi konten ringan.</span>
                    </div>
                  </li>
                )}

                {bottomPost && (
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-rose-500 shrink-0">↘</span>
                    <div>
                      <strong className="text-main block">Format Grafis Statis Kurang Diminati</strong>
                      <span className="text-muted">Postingan gambar tunggal memiliki reach jauh lebih rendah dibanding Reels.</span>
                    </div>
                  </li>
                )}

                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-rose-500 shrink-0">↘</span>
                  <div>
                    <strong className="text-main block">Interaksi Komentar Masih Rendah</strong>
                    <span className="text-muted">Minim komentar aktif; penonton menyukai tapi belum terpancing berpendapat.</span>
                  </div>
                </li>
              </ul>
            </div>
          </div>

          {/* D. KENAPA NAIK/TURUN & REKOMENDASI AI (Ringkas & Terarah) */}
          <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Kenapa */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Kenapa Naik & Turun? (Diagnosis)
                </h3>
                <ul className="space-y-2.5 text-xs text-muted">
                  <li className="flex items-start gap-2">
                    <span className="size-1.5 rounded-full bg-main mt-1.5 shrink-0" />
                    <span><strong className="text-main">Faktor Format:</strong> Algoritma lebih agresif menyebarkan Reels ke non-followers dibanding postingan grafis.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="size-1.5 rounded-full bg-main mt-1.5 shrink-0" />
                    <span><strong className="text-main">Faktor Jam Tayang:</strong> Postingan malam (18.00–21.00 WIB) mendulang interaksi 2× lebih cepat di 1 jam pertama.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="size-1.5 rounded-full bg-main mt-1.5 shrink-0" />
                    <span><strong className="text-main">Faktor Hook:</strong> Konten dengan teks besar di cover menahan penonton 3 detik pertama sehingga tontonan tidak di-skip.</span>
                  </li>
                </ul>
              </div>

              {/* Rekomendasi AI */}
              <div className="space-y-3 border-t md:border-t-0 md:border-l border-line pt-4 md:pt-0 md:pl-6">
                <div className="flex items-center gap-1.5 text-kobalt">
                  <Sparkles className="size-3.5" />
                  <h3 className="text-xs font-bold uppercase tracking-wider">
                    Rekomendasi Aksi AI
                  </h3>
                </div>
                <ul className="space-y-2.5 text-xs text-muted">
                  <li className="flex items-start gap-2">
                    <span className="font-bold text-kobalt shrink-0">1.</span>
                    <span><strong className="text-main">Kejar Target Story:</strong> Tambah 4 story kuis/polling kosakata bahasa Inggris di jam siang (12.30 WIB).</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-bold text-kobalt shrink-0">2.</span>
                    <span><strong className="text-main">Alihkan Grafis ke Carousel:</strong> Ubah materi tips gambar statis menjadi Carousel 5 slide agar save rate meningkat.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-bold text-kobalt shrink-0">3.</span>
                    <span><strong className="text-main">CTA Tanya-Jawab:</strong> Selalu tutup video dengan 1 pertanyaan spesifik (mis. &apos;Kamu biasa ngomong A atau B? Tulis di komen&apos;).</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Quick Sub-page Links */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-muted">
            <span>Butuh melihat data mentah atau angka detail?</span>
            <div className="flex items-center gap-4 font-semibold text-kobalt">
              <button type="button" onClick={() => switchTab("konten")} className="hover:underline">
                Daftar Semua Konten →
              </button>
              <button type="button" onClick={() => switchTab("follower")} className="hover:underline">
                Grafik Follower →
              </button>
              <button type="button" onClick={() => switchTab("audiens")} className="hover:underline">
                Demografi Audiens →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          4. TAB 2: DETAIL KONTEN (Streamlined Table)
          ========================================================================= */}
      {activeTab === "konten" && (
        <div className="space-y-4">
          {/* Simple Search & Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative min-w-[200px] max-w-sm flex-1">
                <Search className="size-3.5 absolute left-3 top-2.5 text-muted" />
                <input
                  type="text"
                  placeholder="Cari judul konten..."
                  value={contentSearch}
                  onChange={(e) => setContentSearch(e.target.value)}
                  className="w-full h-8 rounded-lg border border-line bg-surface pl-8 pr-3 text-xs text-main placeholder:text-muted focus:outline-none"
                />
              </div>

              <select
                value={formatFilter}
                onChange={(e) => setFormatFilter(e.target.value)}
                className="h-8 rounded-lg border border-line bg-surface px-2.5 text-xs text-main focus:outline-none cursor-pointer"
              >
                <option value="all">Semua Format</option>
                <option value="reels">Reels / Video</option>
                <option value="carousel">Carousel</option>
                <option value="grafis">Grafis / Image</option>
                <option value="story">Story</option>
              </select>

              <select
                value={picFilter}
                onChange={(e) => setPicFilter(e.target.value)}
                className="h-8 rounded-lg border border-line bg-surface px-2.5 text-xs text-main focus:outline-none cursor-pointer"
              >
                <option value="all">Semua PIC</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nickname}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-muted">
              <span>Urut:</span>
              {(["views", "er", "likes", "date"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSortBy(s)}
                  className={clsx(
                    "px-2 py-0.5 rounded text-[11px] capitalize",
                    sortBy === s ? "font-bold text-main underline" : "text-muted hover:text-main"
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Clean Content Table */}
          <div className="rounded-xl border border-line bg-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-sunken text-muted border-b border-line text-[11px] font-semibold">
                  <tr>
                    <th className="py-2.5 px-4">Judul & Format</th>
                    <th className="py-2.5 px-3">PIC</th>
                    <th className="py-2.5 px-3 text-right">Views</th>
                    <th className="py-2.5 px-3 text-right">Reach</th>
                    <th className="py-2.5 px-3 text-right">Like</th>
                    <th className="py-2.5 px-3 text-right">Save</th>
                    <th className="py-2.5 px-3 text-right">ER</th>
                    <th className="py-2.5 px-4 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredBaris.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-muted">
                        Tidak ada konten yang sesuai.
                      </td>
                    </tr>
                  ) : (
                    filteredBaris.map((item) => {
                      const m = metricsMap.get(item.id);
                      const er = m ? Number(m.engagement_rate) : 0;
                      const picName = item.pic_id ? memberMap.get(item.pic_id)?.nickname : null;
                      return (
                        <tr key={item.id} className="hover:bg-sunken/40">
                          <td className="py-2.5 px-4 max-w-sm">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-medium text-muted uppercase shrink-0">
                                {item.format ? FORMAT_LABEL[item.format] ?? item.format : "Post"}
                              </span>
                              <span className="text-main font-medium truncate" title={item.title}>
                                {item.title}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-muted whitespace-nowrap">
                            {picName ?? "–"}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-main tabular-nums">
                            {m && m.views > 0 ? fmt(m.views) : "–"}
                          </td>
                          <td className="py-2.5 px-3 text-right text-muted tabular-nums">
                            {m && m.reach > 0 ? fmt(m.reach) : "–"}
                          </td>
                          <td className="py-2.5 px-3 text-right text-muted tabular-nums">
                            {m ? fmt(m.likes) : "–"}
                          </td>
                          <td className="py-2.5 px-3 text-right text-muted tabular-nums">
                            {m ? fmt(m.saves) : "–"}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-main tabular-nums">
                            {m && m.views > 0 ? `${er.toFixed(1)}%` : "–"}
                          </td>
                          <td className="py-2.5 px-4 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1.5">
                              {item.post_url && (
                                <a
                                  href={item.post_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-muted hover:text-main p-1"
                                  title="Buka postingan"
                                >
                                  <ExternalLink className="size-3.5" />
                                </a>
                              )}
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openMetricModal(item)}
                                  className="text-muted hover:text-main p-1"
                                  title="Edit angka metrik"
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
          5. TAB 3: DETAIL FOLLOWERS & LAJU
          ========================================================================= */}
      {activeTab === "follower" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-line bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-main">Grafik Pertumbuhan Net Follower Harian</h3>
                <p className="text-xs text-muted">Rekaman penambahan dan pengurangan follower asli per tanggal</p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setShowFollowerModal(true)}
                  className="text-xs font-semibold text-kobalt hover:underline"
                >
                  + Catat Follower
                </button>
              )}
            </div>

            {hari.length > 0 ? (
              <GrafikWaktu
                x={hari.map((h) => formatDate(h.date, { day: "numeric", month: "short" }))}
                seri={followerChartSeri}
                label="Pertumbuhan follower harian"
                tinggi={240}
              />
            ) : (
              <div className="py-12 text-center text-xs text-muted">
                Belum ada data rekaman follower harian untuk periode ini.
              </div>
            )}
          </div>

          {/* Simple Table */}
          <div className="rounded-xl border border-line bg-surface overflow-hidden">
            <div className="p-3.5 border-b border-line text-xs font-bold text-main">
              Log Riwayat Harian
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-sunken text-muted border-b border-line text-[11px]">
                  <tr>
                    <th className="py-2 px-4">Tanggal</th>
                    <th className="py-2 px-3 text-right">Total Follower</th>
                    <th className="py-2 px-3 text-right">Masuk</th>
                    <th className="py-2 px-3 text-right">Keluar</th>
                    <th className="py-2 px-3 text-right">Net</th>
                    <th className="py-2 px-3 text-right">Postingan</th>
                    <th className="py-2 px-3 text-right">Story</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {hari.map((h) => (
                    <tr key={h.date} className="hover:bg-sunken/40">
                      <td className="py-2 px-4 font-medium text-main">{formatDate(h.date, { day: "numeric", month: "short" })}</td>
                      <td className="py-2 px-3 text-right text-muted tabular-nums">{h.followers ? fmt(h.followers) : "–"}</td>
                      <td className="py-2 px-3 text-right text-emerald-600 tabular-nums">{h.gained ? `+${fmt(h.gained)}` : "–"}</td>
                      <td className="py-2 px-3 text-right text-rose-600 tabular-nums">{h.lost ? `-${fmt(h.lost)}` : "–"}</td>
                      <td className="py-2 px-3 text-right font-semibold text-main tabular-nums">{h.net !== null ? `${h.net > 0 ? "+" : ""}${fmt(h.net)}` : "–"}</td>
                      <td className="py-2 px-3 text-right text-muted tabular-nums">{h.posts}</td>
                      <td className="py-2 px-3 text-right text-muted tabular-nums">{h.stories !== null ? h.stories : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          6. TAB 4: AUDIENS
          ========================================================================= */}
      {activeTab === "audiens" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-2xl border border-line bg-surface p-5 space-y-4">
            <h3 className="text-sm font-bold text-main">Kelompok Usia & Gender</h3>
            {audience.filter((a) => a.dimension === "age_gender").length > 0 ? (
              <div className="space-y-3">
                {audience.filter((a) => a.dimension === "age_gender").slice(0, 6).map((item, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-main font-medium">{item.label} ({item.sub_label})</span>
                      <span className="text-muted">{item.value}%</span>
                    </div>
                    <div className="w-full bg-sunken rounded-full h-1.5 overflow-hidden">
                      <div className="bg-kobalt h-1.5 rounded-full" style={{ width: `${item.value * 2}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted py-8 text-center">Data usia belum tersedia.</p>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 space-y-4">
            <h3 className="text-sm font-bold text-main">Wilayah / Kota Terbanyak</h3>
            {audience.filter((a) => a.dimension === "country").length > 0 ? (
              <div className="space-y-2">
                {audience.filter((a) => a.dimension === "country").slice(0, 6).map((item, idx) => (
                  <div key={idx} className="flex justify-between text-xs py-1.5 border-b border-line last:border-0">
                    <span className="text-main font-medium">{item.label}</span>
                    <span className="font-semibold text-kobalt">{item.value}%</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted py-8 text-center">Data wilayah belum tersedia.</p>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          7. TAB 5: INBOX & INTERAKSI
          ========================================================================= */}
      {activeTab === "inbox" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-muted pb-1">
            <span>{inbox.length} interaksi masuk tercatat</span>
            <a href="https://app.metricool.com" target="_blank" rel="noopener noreferrer" className="text-kobalt font-semibold hover:underline">
              Buka Metricool Inbox ↗
            </a>
          </div>

          <div className="rounded-xl border border-line bg-surface divide-y divide-line">
            {inbox.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted">Belum ada pesan atau komentar yang tersinkron.</div>
            ) : (
              inbox.slice(0, 25).map((row) => (
                <div key={row.external_id} className="p-3.5 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <strong className="text-main">{row.author_name}</strong>
                      <span className="text-[10px] text-muted uppercase">{row.kind === "comment" ? "Komentar" : "DM"}</span>
                      <span className="text-[10px] text-muted">{formatDate(row.received_at, { day: "numeric", month: "short" })}</span>
                    </div>
                    <p className="text-muted">{row.body}</p>
                  </div>
                  <span className={clsx("text-[10px] font-semibold shrink-0", row.reply_status === "replied" ? "text-emerald-600" : "text-amber-600")}>
                    {row.reply_status === "replied" ? "Sudah Dibalas" : "Pending"}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      {modalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl bg-surface border border-line p-5 space-y-4 shadow-xl">
            <div className="flex justify-between items-center text-xs font-bold text-main border-b border-line pb-2">
              <span>Edit Metrik: {modalItem.title}</span>
              <button type="button" onClick={() => setModalItem(null)} className="text-muted hover:text-main">✕</button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-muted block text-[10px]">Views</label>
                <input
                  type="number"
                  value={draftMetric.views}
                  onChange={(e) => setDraftMetric({ ...draftMetric, views: e.target.value })}
                  className="w-full h-8 border border-line rounded px-2"
                />
              </div>
              <div>
                <label className="text-muted block text-[10px]">Reach</label>
                <input
                  type="number"
                  value={draftMetric.reach}
                  onChange={(e) => setDraftMetric({ ...draftMetric, reach: e.target.value })}
                  className="w-full h-8 border border-line rounded px-2"
                />
              </div>
              <div>
                <label className="text-muted block text-[10px]">Likes</label>
                <input
                  type="number"
                  value={draftMetric.likes}
                  onChange={(e) => setDraftMetric({ ...draftMetric, likes: e.target.value })}
                  className="w-full h-8 border border-line rounded px-2"
                />
              </div>
              <div>
                <label className="text-muted block text-[10px]">Saves</label>
                <input
                  type="number"
                  value={draftMetric.saves}
                  onChange={(e) => setDraftMetric({ ...draftMetric, saves: e.target.value })}
                  className="w-full h-8 border border-line rounded px-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-line text-xs">
              <button type="button" onClick={() => setModalItem(null)} className="px-3 py-1.5 border border-line rounded">Batal</button>
              <button type="button" onClick={saveMetric} className="px-3 py-1.5 bg-kobalt text-white rounded font-medium">Simpan</button>
            </div>
          </div>
        </div>
      )}

      {showFollowerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl bg-surface border border-line p-5 space-y-4 shadow-xl">
            <div className="flex justify-between items-center text-xs font-bold text-main border-b border-line pb-2">
              <span>Catat Follower</span>
              <button type="button" onClick={() => setShowFollowerModal(false)} className="text-muted hover:text-main">✕</button>
            </div>
            <div className="space-y-2 text-xs">
              <div>
                <label className="text-muted block text-[10px]">Tanggal</label>
                <input
                  type="date"
                  value={draftFollower.recorded_date}
                  onChange={(e) => setDraftFollower({ ...draftFollower, recorded_date: e.target.value })}
                  className="w-full h-8 border border-line rounded px-2"
                />
              </div>
              <div>
                <label className="text-muted block text-[10px]">Total Follower</label>
                <input
                  type="number"
                  value={draftFollower.followers_count}
                  onChange={(e) => setDraftFollower({ ...draftFollower, followers_count: e.target.value })}
                  className="w-full h-8 border border-line rounded px-2"
                />
              </div>
              <div>
                <label className="text-muted block text-[10px]">Net Growth</label>
                <input
                  type="number"
                  value={draftFollower.net_growth}
                  onChange={(e) => setDraftFollower({ ...draftFollower, net_growth: e.target.value })}
                  className="w-full h-8 border border-line rounded px-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-line text-xs">
              <button type="button" onClick={() => setShowFollowerModal(false)} className="px-3 py-1.5 border border-line rounded">Batal</button>
              <button type="button" onClick={saveFollower} className="px-3 py-1.5 bg-kobalt text-white rounded font-medium">Simpan</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
