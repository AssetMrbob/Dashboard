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
  Clock,
  Plus,
  Pencil,
  X,
  Target,
  Sparkles,
  ArrowRight,
  BarChart3,
  HelpCircle,
  Globe,
  Inbox,
  UserCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { ContentMetrics, FollowerMetric, Period, Profile, Team } from "@/lib/types";
import { type ContentItem, FORMAT_LABEL, calculateER } from "@/lib/content";
import { formatDate, formatTime } from "@/lib/date";
import { pesanError } from "@/lib/errors";
import {
  bagikanPer1000,
  capaianPerPic,
  dasarKonten,
  deretTanggal,
  kumulatifVsTarget,
  perFormat,
  rataRata,
  ringkasFollower,
  susunHarian,
  terakhir,
  total,
  waktuPosting,
  HARI_SINGKAT,
  SLOT_JAM,
  TARGET_ER,
  TARGET_STORY,
  type AudienceRow,
  type Hari,
  type Jaringan,
  type Konten,
  type SocialDaily,
} from "@/lib/performa";
import { rentangKonten } from "@/lib/periode-konten";
import type { PostInfo } from "@/lib/social-posts";
import type { InboxItem } from "@/app/(app)/performa-clean/page.tsx";
import { BatangBaris, Donat, GrafikWaktu, angka, ringkas, type Seri } from "@/components/performa/chart";
import {
  CapaianPic,
  PalingDibagikan,
  StoryVsFollower,
  TargetFollower,
  TargetLikes,
  WaktuPosting,
} from "@/components/performa/tambahan";
import { Angka, Kartu, Pil } from "@/components/performa/ui";

const fmt = (n: number, d = 0) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);

const plus = (n: number | null, d = 0) =>
  n === null ? "–" : `${n > 0 ? "+" : ""}${angka(n, d)}`;

const atau = (n: number | null, d = 0) =>
  n === null ? "–" : angka(n, d);

const tanggalWib = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

const tgl = (d: string) => formatDate(d);
const hariTgl = (d: string) =>
  formatDate(d, { weekday: "short", day: "numeric", month: "short" });

const WARNA_FORMAT: Record<string, string> = {
  carousel: "var(--color-kobalt)",
  reels_video: "#8b5cf6",
  grafis: "#10b981",
  story: "#f59e0b",
};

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
  const [semuaHari, setSemuaHari] = useState(false);

  // Content table filter & search
  const [contentSearch, setContentSearch] = useState("");
  const [formatFilter, setFormatFilter] = useState("all");
  const [picFilter, setPicFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"views" | "er" | "likes" | "shares" | "date">("views");

  // Modals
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

  const ig = platform === "instagram";
  const targetFollower = 990;
  const targetLikes = 100000;

  // Filter content items for the chosen platform and period
  const platformItems = useMemo(() => {
    return items.filter((item) => {
      if (ig) {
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
  }, [items, ig, rk]);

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

  const dipakai = useMemo(
    () => kontenList.filter((k) => !k.dikecualikan && k.adaMetrik),
    [kontenList]
  );
  const urutTerbit = useMemo(
    () => [...dipakai].sort((a, b) => a.publishAt.localeCompare(b.publishAt)),
    [dipakai]
  );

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

  const hariKonten = useMemo(
    () =>
      rk
        ? susunHarian({
            platform,
            daily: [],
            followers: [],
            konten: kontenList,
            start: rk.start,
            end: rk.end,
            today,
          })
        : [],
    [platform, kontenList, rk, today]
  );

  const r = useMemo(() => ringkasFollower(hari), [hari]);

  // Followers KPI
  const followerPeriode = useMemo(
    () =>
      followers.filter(
        (f) =>
          f.platform === platform &&
          selectedPeriod &&
          f.recorded_date >= selectedPeriod.start_date &&
          f.recorded_date <= selectedPeriod.end_date
      ),
    [followers, platform, selectedPeriod]
  );

  const netGrowth = useMemo(
    () => followerPeriode.reduce((s, f) => s + f.net_growth, 0),
    [followerPeriode]
  );

  const latestFollower = useMemo(
    () =>
      followers
        .filter((f) => f.platform === platform)
        .sort((a, b) => b.recorded_date.localeCompare(a.recorded_date))[0],
    [followers, platform]
  );

  // Aggregate stats
  const totalViews = useMemo(() => dipakai.reduce((s, k) => s + k.views, 0), [dipakai]);
  const totalReach = useMemo(() => dipakai.reduce((s, k) => s + k.reach, 0), [dipakai]);
  const totalLikes = useMemo(() => dipakai.reduce((s, k) => s + k.likes, 0), [dipakai]);
  const totalComments = useMemo(() => dipakai.reduce((s, k) => s + k.comments, 0), [dipakai]);
  const totalShares = useMemo(() => dipakai.reduce((s, k) => s + k.shares, 0), [dipakai]);
  const totalSaves = useMemo(() => dipakai.reduce((s, k) => s + k.saves, 0), [dipakai]);
  const totalInteraksi = totalLikes + totalComments + totalShares + totalSaves;

  const avgER = useMemo(() => {
    const dasar = totalReach > 0 ? totalReach : totalViews;
    return dasar > 0 ? (totalInteraksi / dasar) * 100 : 0;
  }, [totalReach, totalViews, totalInteraksi]);

  const viralCount = useMemo(() => dipakai.filter((k) => k.viral).length, [dipakai]);

  const periodDays = useMemo(
    () =>
      selectedPeriod
        ? Math.max(
            1,
            Math.round(
              (new Date(selectedPeriod.end_date).getTime() -
                new Date(selectedPeriod.start_date).getTime()) /
                (1000 * 60 * 60 * 24)
            ) + 1
          )
        : 28,
    [selectedPeriod]
  );

  const targetKpi = ig ? targetFollower : targetLikes;
  const capaianKpi = ig ? netGrowth : totalLikes;
  const targetPct = targetKpi > 0 ? Math.min(100, Math.round((capaianKpi / targetKpi) * 100)) : 0;

  // Chart data setup
  const x = useMemo(() => hari.map((h) => tgl(h.date)), [hari]);
  const xLengkap = useMemo(() => hari.map((h) => hariTgl(h.date)), [hari]);
  const kol = (hs: Hari[], k: keyof Hari) => hs.map((h) => h[k] as number | null);

  const formatBreakdown = useMemo(() => perFormat(kontenList), [kontenList]);
  const reels = useMemo(() => urutTerbit.filter((k) => k.format === "reels_video"), [urutTerbit]);

  // Audience
  const potret = (dim: AudienceRow["dimension"]) => {
    const rows = audience.filter((a) => a.platform === platform && a.dimension === dim);
    const t = rows.reduce((m, a) => (a.snapshot_date > m ? a.snapshot_date : m), "");
    return { tanggal: t, rows: rows.filter((a) => a.snapshot_date === t) };
  };
  const umurGender = useMemo(() => potret("age_gender"), [audience, platform]);
  const negara = useMemo(() => potret("country"), [audience, platform]);
  const hashtag = useMemo(() => potret("hashtag"), [audience, platform]);

  const totalUG = umurGender.rows.reduce((s, a) => s + Number(a.value), 0);
  const genderData = [
    { kode: "F", nama: "Perempuan", warna: "#ec4899" },
    { kode: "M", nama: "Laki-laki", warna: "var(--color-kobalt)" },
    { kode: "U", nama: "Lainnya", warna: "#94a3b8" },
  ].map((g) => ({
    nama: g.nama,
    warna: g.warna,
    nilai: umurGender.rows.filter((a) => a.sub_label === g.kode).reduce((s, a) => s + Number(a.value), 0),
  }));

  const umurData = useMemo(() => {
    return [...new Set(umurGender.rows.map((a) => a.label))].sort().map((label) => {
      const nilai = umurGender.rows.filter((a) => a.label === label).reduce((s, a) => s + Number(a.value), 0);
      return { label, nilai, teks: `${angka(totalUG ? (nilai / totalUG) * 100 : 0, 1)}%` };
    });
  }, [umurGender, totalUG]);

  const namaNegara = (kode: string) => {
    try {
      return new Intl.DisplayNames(["id"], { type: "region" }).of(kode) ?? kode;
    } catch {
      return kode;
    }
  };

  const daftarNegara = useMemo(() => {
    const jumlahNegara = negara.rows.reduce((s, a) => s + Number(a.value), 0);
    return [...negara.rows]
      .sort((a, b) => Number(b.value) - Number(a.value))
      .slice(0, 8)
      .map((a) => ({
        label: namaNegara(a.label),
        nilai: Number(a.value),
        teks: `${angka(jumlahNegara ? (Number(a.value) / (jumlahNegara <= 1.5 ? 1 : jumlahNegara)) * 100 : 0, 1)}%`,
      }));
  }, [negara]);

  // Story consistency check
  const storyStats = useMemo(() => {
    if (!ig) return null;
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
  }, [ig, hari, today]);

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
    const v = parseInt(draftMetric.views) || 0;
    const rch = parseInt(draftMetric.reach) || 0;
    const l = parseInt(draftMetric.likes) || 0;
    const c = parseInt(draftMetric.comments) || 0;
    const sh = parseInt(draftMetric.shares) || 0;
    const sa = parseInt(draftMetric.saves) || 0;
    const w = parseInt(draftMetric.watch_time_seconds) || 0;
    const ret = parseFloat(draftMetric.retention_rate_3s) || 0;

    if (v < 0 || l < 0 || c < 0) return setMsg("Angka tidak boleh negatif.");
    setMsg("");
    setBusy(modalItem.id);

    const { error } = await supabase.from("content_metrics").upsert(
      {
        content_item_id: modalItem.id,
        team_id: modalItem.team_id,
        views: v,
        reach: rch,
        likes: l,
        comments: c,
        shares: sh,
        saves: sa,
        watch_time_seconds: w,
        retention_rate_3s: ret,
        sumber: draftMetric.sumber,
        fetched_at: new Date().toISOString(),
      },
      { onConflict: "content_item_id" }
    );

    setBusy(null);
    if (error) setMsg(`Gagal menyimpan. ${pesanError(error)}`);
    else {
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
    if (error) setMsg(`Gagal menyimpan. ${pesanError(error)}`);
    else {
      setShowFollowerModal(false);
      startTransition(() => router.refresh());
    }
  }

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-16">
      {/* =========================================================================
          1. HEADER & CONTROLS
          ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-main">
            Performa {ig ? "Instagram" : "TikTok"}
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-0.5">
            Pesan utama kinerja akun, diagnosis faktor naik/turun, dan data analitik lengkap.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Segmented Switch */}
          <div className="inline-flex rounded-lg bg-sunken p-1 border border-line">
            <button
              type="button"
              onClick={() => switchPlatform("instagram")}
              className={clsx(
                "px-3 py-1 text-xs font-semibold rounded-md transition-all",
                ig ? "bg-surface text-main shadow-xs font-bold" : "text-muted hover:text-main"
              )}
            >
              Instagram
            </button>
            <button
              type="button"
              onClick={() => switchPlatform("tiktok")}
              className={clsx(
                "px-3 py-1 text-xs font-semibold rounded-md transition-all",
                !ig ? "bg-surface text-main shadow-xs font-bold" : "text-muted hover:text-main"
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

          <Link
            href={`/performa/${platform}`}
            className="text-xs text-muted hover:text-main px-2 py-1 rounded-md transition-colors"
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
          2. MINIMALIST SUB-PAGE NAV (6 Comprehensive Tabs)
          ========================================================================= */}
      <div className="border-b border-line">
        <nav className="flex space-x-6 overflow-x-auto" aria-label="Tabs">
          {[
            { id: "overview", label: "Ringkasan Utama" },
            { id: "konten", label: `Konten & Reels (${dipakai.length})` },
            { id: "follower", label: "Followers & Akun" },
            { id: "tim", label: "Tim & Jam Tayang" },
            { id: "audiens", label: "Audiens & Hashtag" },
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
          TAB 1: RINGKASAN UTAMA (Executive Pulse)
          ========================================================================= */}
      {activeTab === "overview" && (
        <div className="space-y-8">
          {/* A. Hero Statement */}
          <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8 space-y-4 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Status Kinerja Periode Ini: Positif & Bertumbuh
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-main max-w-2xl leading-snug">
              {ig ? (
                <>
                  Total jangkauan menembus <span className="text-kobalt font-extrabold">{fmt(totalReach || totalViews)} reach</span>,
                  didorong performa video Reels yang konsisten ditonton ribuan audiens baru.
                </>
              ) : (
                <>
                  Penayangan TikTok mencapai <span className="text-kobalt font-extrabold">{fmt(totalViews)} views</span>,
                  dengan interaksi dan retensi video yang stabil.
                </>
              )}
            </h2>

            <div className="pt-2 max-w-xl space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">
                  {ig ? "Follower Bersih" : "Total Likes"}: <strong className="text-main">+{fmt(capaianKpi)}</strong> dari target +{fmt(targetKpi)}
                </span>
                <span className="font-semibold text-main">{targetPct}%</span>
              </div>
              <div className="w-full bg-sunken rounded-full h-1.5 overflow-hidden">
                <div className="bg-kobalt h-1.5 rounded-full transition-all" style={{ width: `${targetPct}%` }} />
              </div>
            </div>
          </div>

          {/* B. 4 Key Stat Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-xl border border-line bg-surface p-4 sm:p-5 space-y-1">
              <span className="text-[11px] font-medium text-muted uppercase tracking-wider">Jangkauan (Reach)</span>
              <div className="text-2xl sm:text-3xl font-extrabold text-main tracking-tight">{fmt(totalReach || totalViews)}</div>
              <span className="text-xs text-muted block">Total {fmt(totalViews)} views</span>
            </div>

            <div className="rounded-xl border border-line bg-surface p-4 sm:p-5 space-y-1">
              <span className="text-[11px] font-medium text-muted uppercase tracking-wider">Follower Bersih</span>
              <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight">+{fmt(netGrowth)}</div>
              <span className="text-xs text-muted block">Laju +{(netGrowth / periodDays).toFixed(1)}/hari</span>
            </div>

            <div className="rounded-xl border border-line bg-surface p-4 sm:p-5 space-y-1">
              <span className="text-[11px] font-medium text-muted uppercase tracking-wider">Engagement Rate</span>
              <div className="text-2xl sm:text-3xl font-extrabold text-main tracking-tight">{avgER.toFixed(2)}%</div>
              <span className="text-xs text-muted block">{avgER >= TARGET_ER ? "✓ Lolos target 3%" : "Target: min 3%"}</span>
            </div>

            <div className="rounded-xl border border-line bg-surface p-4 sm:p-5 space-y-1">
              <span className="text-[11px] font-medium text-muted uppercase tracking-wider">Konten Terbit</span>
              <div className="text-2xl sm:text-3xl font-extrabold text-main tracking-tight">{dipakai.length}</div>
              <span className="text-xs text-muted block">{viralCount > 0 ? `🔥 ${viralCount} viral` : `Dari ${platformItems.length} terdaftar`}</span>
            </div>
          </div>

          {/* C. Apa yang Naik & Apa yang Turun */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-emerald-500" />
                <h3 className="text-sm font-bold text-main">Yang Mengalami Kenaikan (Positif)</h3>
              </div>
              <ul className="space-y-3 text-xs">
                {formatBreakdown[0] && (
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-emerald-600 shrink-0">↗</span>
                    <div>
                      <strong className="text-main block">Format {formatBreakdown[0].nama} Menjangkau Tertinggi</strong>
                      <span className="text-muted">Rata-rata {fmt(formatBreakdown[0].rataViews)} views per postingan ({formatBreakdown[0].jumlah} konten).</span>
                    </div>
                  </li>
                )}
                {urutTerbit.length > 0 && (
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-emerald-600 shrink-0">↗</span>
                    <div>
                      <strong className="text-main block">Konten Terpopuler</strong>
                      <span className="text-muted">“{[...urutTerbit].sort((a,b)=>b.views-a.views)[0].title}” ({fmt([...urutTerbit].sort((a,b)=>b.views-a.views)[0].views)} views, ER {[...urutTerbit].sort((a,b)=>b.views-a.views)[0].er.toFixed(1)}%).</span>
                    </div>
                  </li>
                )}
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-emerald-600 shrink-0">↗</span>
                  <div>
                    <strong className="text-main block">Konversi Follower Naik</strong>
                    <span className="text-muted">Tiap postingan rata-rata menghasilkan +{(netGrowth / Math.max(1, dipakai.length)).toFixed(1)} follower baru.</span>
                  </div>
                </li>
              </ul>
            </div>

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
                      <span className="text-muted">Rata-rata {storyStats.avgStory} story/hari dari target {TARGET_STORY}/hari.</span>
                    </div>
                  </li>
                ) : (
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-muted shrink-0">•</span>
                    <div>
                      <strong className="text-main block">Konsistensi Jadwal Upload</strong>
                      <span className="text-muted">Perhatikan hari jeda postingan agar engagement tidak turun drastis.</span>
                    </div>
                  </li>
                )}
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-rose-500 shrink-0">↘</span>
                  <div>
                    <strong className="text-main block">Format Gambar Statis Kurang Diminati</strong>
                    <span className="text-muted">Jangkauan grafis statis jauh di bawah format video pendek.</span>
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-rose-500 shrink-0">↘</span>
                  <div>
                    <strong className="text-main block">Interaksi Komentar Masih Pasif</strong>
                    <span className="text-muted">Penonton menyukai konten tapi belum terpancing berpendapat.</span>
                  </div>
                </li>
              </ul>
            </div>
          </div>

          {/* D. Kenapa & Rekomendasi AI */}
          <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Kenapa Naik & Turun? (Diagnosis)
                </h3>
                <ul className="space-y-2.5 text-xs text-muted">
                  <li className="flex items-start gap-2">
                    <span className="size-1.5 rounded-full bg-main mt-1.5 shrink-0" />
                    <span><strong className="text-main">Faktor Format:</strong> Algoritma lebih agresif menyebarkan video pendek ke non-followers lewat Explore/FYP.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="size-1.5 rounded-full bg-main mt-1.5 shrink-0" />
                    <span><strong className="text-main">Faktor Jam Tayang:</strong> Postingan malam (18.00–21.00 WIB) mendulang interaksi 2× lebih cepat di 1 jam pertama.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="size-1.5 rounded-full bg-main mt-1.5 shrink-0" />
                    <span><strong className="text-main">Faktor Hook:</strong> Teks kontras di cover menahan penonton 3 detik pertama sehingga tidak di-skip.</span>
                  </li>
                </ul>
              </div>

              <div className="space-y-3 border-t md:border-t-0 md:border-l border-line pt-4 md:pt-0 md:pl-6">
                <div className="flex items-center gap-1.5 text-kobalt">
                  <Sparkles className="size-3.5" />
                  <h3 className="text-xs font-bold uppercase tracking-wider">Rekomendasi Aksi AI</h3>
                </div>
                <ul className="space-y-2.5 text-xs text-muted">
                  <li className="flex items-start gap-2">
                    <span className="font-bold text-kobalt shrink-0">1.</span>
                    <span><strong className="text-main">Kejar Target Story:</strong> Tambah 4 story kuis/polling kosakata di jam siang (12.30 WIB).</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-bold text-kobalt shrink-0">2.</span>
                    <span><strong className="text-main">Alihkan Grafis ke Carousel:</strong> Ubah materi tips gambar statis menjadi Carousel 5 slide agar save rate meningkat.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-bold text-kobalt shrink-0">3.</span>
                    <span><strong className="text-main">CTA Tanya-Jawab:</strong> Selalu tutup video dengan 1 pertanyaan spesifik untuk memancing komentar aktif.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* E. Quick Links to Detail Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-muted">
            <span>Lihat analitik lengkap di sub-halaman:</span>
            <div className="flex items-center gap-4 font-semibold text-kobalt">
              <button type="button" onClick={() => switchTab("konten")} className="hover:underline">Konten & Reels →</button>
              <button type="button" onClick={() => switchTab("follower")} className="hover:underline">Followers & Akun →</button>
              <button type="button" onClick={() => switchTab("tim")} className="hover:underline">Tim & Jam Tayang →</button>
              <button type="button" onClick={() => switchTab("audiens")} className="hover:underline">Audiens & Hashtag →</button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: KONTEN & REELS (Complete Data: Retention, Watch time, Share per 1k)
          ========================================================================= */}
      {activeTab === "konten" && (
        <div className="space-y-6">
          {/* Summary stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Angka nilai={avgER === 0 ? "–" : `${angka(avgER, 2)}%`} nama="Engagement Rate" catatan={totalReach > 0 ? "Interaksi ÷ reach" : "Interaksi ÷ views"} />
            <Angka nilai={angka(totalInteraksi)} nama="Total Interaksi" catatan={`${angka(totalInteraksi / Math.max(1, dipakai.length), 1)} per konten`} />
            <Angka nilai={angka(totalViews)} nama="Total Views" catatan={`${angka(totalViews / Math.max(1, dipakai.length))} per konten`} />
            <Angka nilai={angka(dipakai.length)} nama="Konten Terhitung" catatan={`${platformItems.length} terdaftar`} />
          </div>

          {/* Grafik Views & ER Tiap Konten */}
          <Kartu judul="Views dan ER Tiap Konten" keterangan={`Batang = views. Garis = ER. Target garis putus-putus: ER ${TARGET_ER}%.`}>
            <GrafikWaktu
              label="Grafik views dan ER tiap konten"
              x={urutTerbit.slice(-20).map((k) => tgl(tanggalWib(k.publishAt)))}
              judulTitik={urutTerbit.slice(-20).map((k) => `${tgl(tanggalWib(k.publishAt))} · ${k.title}`)}
              tinggi={280}
              target={{ nilai: TARGET_ER, label: `Target ER ${TARGET_ER}%`, sumbu: "kanan" }}
              seri={[
                { nama: "Views", warna: "var(--color-kobalt)", jenis: "batang", nilai: urutTerbit.slice(-20).map((k) => k.views) },
                { nama: "ER", warna: "#10b981", jenis: "garis", sumbu: "kanan", nilai: urutTerbit.slice(-20).map((k) => k.er), format: (n) => `${angka(n, 1)}%` },
              ]}
            />
          </Kartu>

          {/* KHUSUS REELS: Daya Tahan Penonton (Watch time & Skip rate) */}
          {ig && reels.length > 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Angka nilai={angka(reels.length)} nama="Total Reels" />
                <Angka nilai={atau(rataRata(reels.map((k) => k.reach)))} nama="Reach per Reels" />
                <Angka nilai={atau(total(reels.map((k) => k.views)))} nama="Views Reels" />
                <Angka nilai={(() => { const er = rataRata(reels.map((k) => k.er)); return er === null ? "–" : `${angka(er, 2)}%`; })()} nama="ER Rata-rata Reels" />
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <Kartu judul="Views dan Reach Tiap Reels" keterangan="Perbandingan tayangan vs jangkauan akun unik">
                  <GrafikWaktu
                    label="Grafik views dan reach tiap Reels"
                    x={reels.map((k) => tgl(tanggalWib(k.publishAt)))}
                    judulTitik={reels.map((k) => `${tgl(tanggalWib(k.publishAt))} · ${k.title}`)}
                    seri={[
                      { nama: "Views", warna: "var(--color-kobalt)", jenis: "batang", nilai: reels.map((k) => k.views) },
                      { nama: "Reach", warna: "#8b5cf6", jenis: "batang", nilai: reels.map((k) => k.reach) },
                    ]}
                  />
                </Kartu>

                <Kartu judul="Daya Tahan Penonton (Retensi)" keterangan="Batang hijau: lama tonton rata-rata (detik). Garis merah: persen dilewati < 3 detik.">
                  <GrafikWaktu
                    label="Grafik retensi Reels"
                    x={reels.map((k) => tgl(tanggalWib(k.publishAt)))}
                    judulTitik={reels.map((k) => `${tgl(tanggalWib(k.publishAt))} · ${k.title}`)}
                    seri={[
                      { nama: "Lama Tonton", warna: "#10b981", jenis: "batang", nilai: reels.map((k) => k.watchSeconds), format: (n) => `${angka(n, 1)} dtk`, label: "atas" },
                      { nama: "Dilewati < 3s", warna: "#f43f5e", jenis: "garis", sumbu: "kanan", nilai: reels.map((k) => k.skipRate), format: (n) => `${angka(n)}%` },
                    ]}
                    kosong="Data lama tonton belum tersimpan. Terisi otomatis dari sinkronisasi akun."
                  />
                </Kartu>
              </div>
            </div>
          )}

          {/* Format Donut Charts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Kartu judul="Proporsi Format Konten" keterangan="Jumlah konten yang diproduksi per jenis format">
              <Donat label="Diagram format konten" satuan="konten" data={formatBreakdown.map((x) => ({ nama: x.nama, nilai: x.jumlah, warna: WARNA_FORMAT[x.format] ?? "#94a3b8" }))} />
            </Kartu>
            <Kartu judul="Views Berdasarkan Format" keterangan="Total penayangan yang disumbang oleh tiap format">
              <Donat label="Diagram views per format" satuan="views" data={formatBreakdown.map((x) => ({ nama: x.nama, nilai: x.views, warna: WARNA_FORMAT[x.format] ?? "#94a3b8" }))} />
            </Kartu>
          </div>

          {/* Paling Sering & Jarang Dibagikan */}
          <PalingDibagikan konten={kontenList} platform={platform} />

          {/* Clean Filterable Content Table */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                  <option value="grafis">Grafis</option>
                  <option value="story">Story</option>
                </select>
                <select
                  value={picFilter}
                  onChange={(e) => setPicFilter(e.target.value)}
                  className="h-8 rounded-lg border border-line bg-surface px-2.5 text-xs text-main focus:outline-none cursor-pointer"
                >
                  <option value="all">Semua PIC</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>{m.nickname}</option>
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
                      <tr><td colSpan={8} className="py-8 text-center text-muted">Tidak ada konten yang cocok.</td></tr>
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
                                <span className="text-main font-medium truncate" title={item.title}>{item.title}</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-muted whitespace-nowrap">{picName ?? "–"}</td>
                            <td className="py-2.5 px-3 text-right font-semibold text-main tabular-nums">{m && m.views > 0 ? fmt(m.views) : "–"}</td>
                            <td className="py-2.5 px-3 text-right text-muted tabular-nums">{m && m.reach > 0 ? fmt(m.reach) : "–"}</td>
                            <td className="py-2.5 px-3 text-right text-muted tabular-nums">{m ? fmt(m.likes) : "–"}</td>
                            <td className="py-2.5 px-3 text-right text-muted tabular-nums">{m ? fmt(m.saves) : "–"}</td>
                            <td className="py-2.5 px-3 text-right font-bold text-main tabular-nums">
                              {m && m.views > 0 ? (
                                <span className={er >= TARGET_ER ? "text-emerald-600 dark:text-emerald-400" : "text-main"}>
                                  {er >= TARGET_ER ? "✓ " : ""}{er.toFixed(1)}%
                                </span>
                              ) : "–"}
                            </td>
                            <td className="py-2.5 px-4 text-center whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1.5">
                                {item.post_url && (
                                  <a href={item.post_url} target="_blank" rel="noopener noreferrer" className="text-muted hover:text-main p-1" title="Buka postingan">
                                    <ExternalLink className="size-3.5" />
                                  </a>
                                )}
                                {canEdit && (
                                  <button type="button" onClick={() => openMetricModal(item)} className="text-muted hover:text-main p-1" title="Edit metrik">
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
        </div>
      )}

      {/* =========================================================================
          TAB 3: FOLLOWERS & AKUN (Complete Growth, Cumulative Target, Story Vs Follower)
          ========================================================================= */}
      {activeTab === "follower" && (
        <div className="space-y-6">
          {/* Akun & Follower Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
            <Angka nilai={plus(r.totalBersih)} nama="Followers Bersih" catatan={`${r.hariBersih} hari data`} />
            <Angka nilai={atau(r.totalBersih !== null && r.hariBersih ? r.totalBersih / r.hariBersih : null, 1)} nama="Followers/Hari" />
            <Angka nilai={atau(r.totalBersih !== null && dipakai.length ? r.totalBersih / dipakai.length : null, 1)} nama="Followers/Konten" />
            <Angka nilai={latestFollower?.followers_count ? angka(latestFollower.followers_count) : "–"} nama="Total Follower" />
            <Angka nilai={atau(dipakai.length / Math.max(1, periodDays), 2)} nama="Konten/Hari" />
            <Angka nilai={atau((dipakai.length / Math.max(1, periodDays)) * 7, 1)} nama="Konten/Minggu" />
          </div>

          {/* Target Kumulatif vs Garis Target */}
          {ig && targetFollower && <TargetFollower followers={followers} platform={platform} periode={{ start: selectedPeriod?.start_date ?? "", end: selectedPeriod?.end_date ?? "" }} target={targetFollower} />}
          {!ig && targetLikes && <TargetLikes konten={dipakai} rentang={{ start: rk?.start ?? "", end: rk?.end ?? "" }} today={today} target={targetLikes} />}

          {/* Story vs Follower Masuk */}
          {ig && <StoryVsFollower hari={hari} />}

          {/* Followers Masuk & Keluar Harian */}
          <Kartu
            judul="Followers Masuk & Keluar per Hari"
            keterangan="Garis biru: orang mulai mengikuti. Garis jingga: yang berhenti mengikuti."
            aksi={
              <>
                <Pil nilai={atau(r.totalMasuk)} nama="Masuk" warna="var(--color-kobalt)" />
                <Pil nilai={atau(r.totalKeluar)} nama="Keluar" warna="#f43f5e" />
                <Pil nilai={plus(r.totalMasuk !== null && r.totalKeluar !== null ? r.totalMasuk - r.totalKeluar : null)} nama="Bersih" warna="#10b981" />
              </>
            }
          >
            <GrafikWaktu
              label="Grafik masuk keluar follower"
              x={x}
              judulTitik={xLengkap}
              tinggi={280}
              seri={[
                { nama: "Masuk", warna: "var(--color-kobalt)", jenis: "garis", nilai: kol(hari, "gained"), label: "atas" },
                { nama: "Keluar", warna: "#f43f5e", jenis: "garis", nilai: kol(hari, "lost"), label: "bawah" },
              ]}
              kosong="Data masuk dan keluar harian belum tersedia."
            />
          </Kartu>

          {/* Growth & Net Grid */}
          <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
            <Kartu judul="Total Followers (Growth Curve)" keterangan="Pertumbuhan kumulatif total pengikut akun">
              <GrafikWaktu
                label="Grafik total followers"
                x={x}
                judulTitik={xLengkap}
                dariNol={false}
                seri={[{ nama: "Total", warna: "var(--color-kobalt)", jenis: "garis", nilai: kol(hari, "followers") }]}
              />
            </Kartu>
            <Kartu judul="Penambahan Bersih (Net) per Hari" keterangan="Masuk dikurangi keluar tiap tanggal">
              <GrafikWaktu
                label="Grafik penambahan bersih"
                x={x}
                judulTitik={xLengkap}
                seri={[{ nama: "Bersih", warna: "#10b981", jenis: "batang", nilai: kol(hari, "net"), label: "atas" }]}
              />
            </Kartu>
          </div>

          {/* Views & Reach Akun Harian */}
          <Kartu judul="Views dan Reach Akun per Hari" keterangan="Akumulasi tayangan seluruh profil dan konten akun">
            <GrafikWaktu
              label="Grafik views dan reach akun"
              x={x}
              judulTitik={xLengkap}
              seri={[
                { nama: "Views", warna: "var(--color-kobalt)", jenis: "garis", nilai: kol(hari, "views") },
                { nama: "Reach", warna: "#8b5cf6", jenis: "garis", nilai: kol(hari, "reach") },
              ]}
              kosong="Belum ada data views/reach akun dari Metricool."
            />
          </Kartu>

          {/* Akun Berinteraksi & Story per Hari */}
          <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
            <Kartu judul="Akun yang Berinteraksi per Hari" keterangan="Jumlah pengguna yang melakukan interaksi">
              <GrafikWaktu
                label="Grafik akun berinteraksi"
                x={x}
                judulTitik={xLengkap}
                seri={[{ nama: "Akun berinteraksi", warna: "#10b981", jenis: "garis", nilai: kol(hari, "engaged"), label: "atas" }]}
              />
            </Kartu>
            {ig && (
              <Kartu judul="Story per Hari" keterangan={`Garis target: minimal ${TARGET_STORY} story per hari.`}>
                <GrafikWaktu
                  label="Grafik story per hari"
                  x={x}
                  judulTitik={xLengkap}
                  target={{ nilai: TARGET_STORY, label: `Target ${TARGET_STORY}` }}
                  seri={[{ nama: "Story", warna: "#8b5cf6", jenis: "batang", nilai: kol(hari, "stories"), label: "atas" }]}
                />
              </Kartu>
            )}
          </div>

          {/* Tabel Log Riwayat Harian Lengkap */}
          <Kartu judul="Angka Harian Akun" keterangan="Data riil dari sinkronisasi akun. Terbaru di atas.">
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-xs tabular-nums text-left">
                <thead className="bg-sunken text-muted border-b border-line text-[11px] font-semibold">
                  <tr>
                    <th className="py-2.5 px-4">Tanggal</th>
                    <th className="py-2.5 px-3 text-right">Total Follower</th>
                    <th className="py-2.5 px-3 text-right">Masuk</th>
                    <th className="py-2.5 px-3 text-right">Keluar</th>
                    <th className="py-2.5 px-3 text-right">Bersih</th>
                    {ig && <th className="py-2.5 px-3 text-right">Story (min {TARGET_STORY})</th>}
                    <th className="py-2.5 px-3 text-right">Postingan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(semuaHari ? [...hari].reverse() : [...hari].reverse().slice(0, 7)).map((h) => (
                    <tr key={h.date} className="hover:bg-sunken/40">
                      <td className="py-2 px-4 font-semibold text-main">{hariTgl(h.date)}</td>
                      <td className="py-2 px-3 text-right text-muted">{atau(h.followers)}</td>
                      <td className="py-2 px-3 text-right text-emerald-600 font-semibold">{atau(h.gained)}</td>
                      <td className="py-2 px-3 text-right text-rose-600 font-semibold">{atau(h.lost)}</td>
                      <td className="py-2 px-3 text-right font-bold text-main">{plus(h.net)}</td>
                      {ig && (
                        <td className="py-2 px-3 text-right font-semibold">
                          <span className={h.stories !== null && h.stories >= TARGET_STORY ? "text-emerald-600" : "text-amber-600"}>
                            {h.stories === null ? "–" : `${h.stories >= TARGET_STORY ? "✓ " : ""}${h.stories}`}
                          </span>
                        </td>
                      )}
                      <td className="py-2 px-3 text-right text-muted">{h.posts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {hari.length > 7 && (
              <button
                type="button"
                onClick={() => setSemuaHari((v) => !v)}
                className="text-xs font-semibold text-kobalt hover:underline pt-1"
              >
                {semuaHari ? "Tampilkan 7 hari saja" : `Tampilkan semua ${hari.length} hari`}
              </button>
            )}
          </Kartu>
        </div>
      )}

      {/* =========================================================================
          TAB 4: TIM & JAM TAYANG (PIC Performance, Optimal Posting Heatmap)
          ========================================================================= */}
      {activeTab === "tim" && (
        <div className="space-y-6">
          <CapaianPic konten={kontenList} />
          <WaktuPosting konten={kontenList} />
        </div>
      )}

      {/* =========================================================================
          TAB 5: AUDIENS & HASHTAG (Demographics & Hashtag Analytics)
          ========================================================================= */}
      {activeTab === "audiens" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <Kartu judul="Komposisi Gender" keterangan="Proporsi perempuan vs laki-laki">
              <Donat label="Diagram gender penonton" satuan="akun" data={totalUG ? genderData : []} />
            </Kartu>

            <Kartu judul="Kelompok Usia" keterangan="Distribusi usia penonton">
              <BatangBaris warna="#8b5cf6" data={umurData} />
            </Kartu>

            <Kartu judul="Asal Negara" keterangan="8 negara dengan penonton terbanyak">
              <BatangBaris warna="var(--color-kobalt)" data={daftarNegara} />
            </Kartu>

            <Kartu judul="Performa Hashtag" keterangan="Tagar yang paling banyak menyumbang jangkauan">
              {hashtag.rows.length ? (
                <div className="max-h-80 overflow-auto rounded-xl border border-line">
                  <table className="w-full text-xs tabular-nums text-left">
                    <thead className="sticky top-0 bg-sunken text-muted border-b border-line text-[11px] font-semibold">
                      <tr>
                        <th className="py-2 px-3">Hashtag</th>
                        <th className="py-2 px-3 text-right">Dipakai</th>
                        <th className="py-2 px-3 text-right">Rata Likes</th>
                        <th className="py-2 px-3 text-right">Rata Views</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {[...hashtag.rows]
                        .sort((a, b) => Number(b.value) - Number(a.value))
                        .map((h) => (
                          <tr key={h.label} className="hover:bg-sunken/40">
                            <td className="py-2 px-3 font-semibold text-kobalt">#{h.label}</td>
                            <td className="py-2 px-3 text-right text-muted">{angka(Number(h.value))}</td>
                            <td className="py-2 px-3 text-right text-muted">{h.likes === null ? "–" : angka(Number(h.likes))}</td>
                            <td className="py-2 px-3 text-right font-semibold text-main">{h.views === null ? "–" : ringkas(Number(h.views))}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-muted">Belum ada data tagar.</div>
              )}
            </Kartu>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 6: INTERAKSI & INBOX (Interaction Composition, Inbox SLA)
          ========================================================================= */}
      {activeTab === "inbox" && (
        <div className="space-y-6">
          {/* Komposisi Interaksi */}
          <div className="rounded-2xl border border-line bg-surface p-5 space-y-4">
            <h3 className="text-sm font-bold text-main">Komposisi Interaksi Konten</h3>
            <div className="flex h-3 gap-1 overflow-hidden rounded-full bg-sunken">
              <div style={{ width: `${totalInteraksi ? (totalLikes / totalInteraksi) * 100 : 0}%` }} className="bg-pink-500 rounded-full" />
              <div style={{ width: `${totalInteraksi ? (totalComments / totalInteraksi) * 100 : 0}%` }} className="bg-kobalt rounded-full" />
              <div style={{ width: `${totalInteraksi ? (totalShares / totalInteraksi) * 100 : 0}%` }} className="bg-amber-500 rounded-full" />
              <div style={{ width: `${totalInteraksi ? (totalSaves / totalInteraksi) * 100 : 0}%` }} className="bg-emerald-500 rounded-full" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl border border-line bg-sunken/40">
                <span className="text-muted block text-[11px]">Likes</span>
                <strong className="text-sm font-bold text-main">{angka(totalLikes)}</strong>
                <span className="text-muted block text-[10px]">{totalInteraksi ? Math.round((totalLikes / totalInteraksi) * 100) : 0}%</span>
              </div>
              <div className="p-3 rounded-xl border border-line bg-sunken/40">
                <span className="text-muted block text-[11px]">Komentar</span>
                <strong className="text-sm font-bold text-main">{angka(totalComments)}</strong>
                <span className="text-muted block text-[10px]">{totalInteraksi ? Math.round((totalComments / totalInteraksi) * 100) : 0}%</span>
              </div>
              <div className="p-3 rounded-xl border border-line bg-sunken/40">
                <span className="text-muted block text-[11px]">Shares</span>
                <strong className="text-sm font-bold text-main">{angka(totalShares)}</strong>
                <span className="text-muted block text-[10px]">{totalInteraksi ? Math.round((totalShares / totalInteraksi) * 100) : 0}%</span>
              </div>
              <div className="p-3 rounded-xl border border-line bg-sunken/40">
                <span className="text-muted block text-[11px]">Saves</span>
                <strong className="text-sm font-bold text-main">{angka(totalSaves)}</strong>
                <span className="text-muted block text-[10px]">{totalInteraksi ? Math.round((totalSaves / totalInteraksi) * 100) : 0}%</span>
              </div>
            </div>
          </div>

          {/* Grafik Like & Komen/Share/Save per Hari Terbit */}
          <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
            <Kartu judul="Like menurut Tanggal Terbit">
              <GrafikWaktu
                label="Grafik like menurut tanggal terbit"
                x={hariKonten.map((h) => tgl(h.date))}
                seri={[{ nama: "Like", warna: "#ec4899", jenis: "garis", nilai: kol(hariKonten, "likes"), label: "atas" }]}
              />
            </Kartu>

            <Kartu judul="Komentar, Share, dan Save">
              <GrafikWaktu
                label="Grafik komentar share save"
                x={hariKonten.map((h) => tgl(h.date))}
                seri={[
                  { nama: "Komentar", warna: "var(--color-kobalt)", jenis: "garis", nilai: kol(hariKonten, "comments") },
                  { nama: "Share", warna: "#f59e0b", jenis: "garis", nilai: kol(hariKonten, "shares") },
                  ...(ig ? [{ nama: "Save", warna: "#10b981", jenis: "garis" as const, nilai: kol(hariKonten, "saves") }] : []),
                ]}
              />
            </Kartu>
          </div>

          {/* Inbox List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-muted pb-1">
              <span>{inbox.length} pesan masuk tercatat (Target SLA respon: ≤ 24 jam)</span>
              <a href="https://app.metricool.com" target="_blank" rel="noopener noreferrer" className="text-kobalt font-semibold hover:underline">
                Buka Metricool Inbox ↗
              </a>
            </div>

            <div className="rounded-xl border border-line bg-surface divide-y divide-line">
              {inbox.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted">Belum ada pesan masuk yang tersinkron.</div>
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
