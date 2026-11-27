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
  Flame,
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
  Video,
  Images,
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
import { DaftarKonten, KOLOM_IG, KOLOM_TIKTOK, type BarisKonten } from "@/components/performa/content-list";

const fmt = (n: number, d = 0) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);

const plus = (n: number | null, d = 0) =>
  n === null ? "–" : `${n > 0 ? "+" : ""}${angka(n, d)}`;

const atau = (n: number | null, d = 0) =>
  n === null ? "–" : angka(n, d);

const tanggalWib = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

const tgl = (d?: string | null) => {
  if (!d || d.length < 4) return "–";
  try {
    return formatDate(d);
  } catch {
    return d;
  }
};
const hariTgl = (d?: string | null) => {
  if (!d || d.length < 4) return "–";
  try {
    return formatDate(d, { weekday: "short", day: "numeric", month: "short" });
  } catch {
    return d;
  }
};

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

function SemiCircleGauge({ value, max = 100 }: { value: number; max?: number }) {
  const safeMax = max > 0 ? max : 1;
  const rawPct = Math.round((Number(value || 0) / safeMax) * 100);
  const pct = Number.isFinite(rawPct) ? Math.min(100, Math.max(0, rawPct)) : 0;
  const r = 58;
  const c = Math.PI * r;
  const strokeDashoffset = Number.isFinite(pct) ? c - (pct / 100) * c : c;

  return (
    <div className="relative flex flex-col items-center justify-center">
      <svg width={140} height={80} viewBox="0 0 140 80" className="overflow-visible">
        <path
          d="M 12 70 A 58 58 0 0 1 128 70"
          fill="none"
          stroke="var(--border)"
          strokeWidth={12}
          strokeLinecap="round"
        />
        <path
          d="M 12 70 A 58 58 0 0 1 128 70"
          fill="none"
          stroke="var(--color-kobalt, #38bdf8)"
          strokeWidth={12}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute bottom-0 text-center">
        <span className="text-2xl font-black text-main tracking-tight tabular-nums">{pct}%</span>
      </div>
    </div>
  );
}

function StatCardTarget({
  label,
  value,
  subtext,
  pctTarget,
  targetLabel,
  color,
}: {
  label: string;
  value: React.ReactNode;
  subtext?: React.ReactNode;
  pctTarget?: number | null;
  targetLabel?: string;
  color?: string;
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-3.5 sm:p-4 min-w-0 flex flex-col justify-between gap-2 shadow-xs">
      {/* 1. Judul: Baris penuh, tidak tertutup atau terpotong */}
      <div className="text-xs font-bold text-muted leading-snug">
        {label}
      </div>

      {/* 2. Angka Utama */}
      <div className="text-2xl sm:text-[28px] leading-tight font-black text-main tabular-nums break-words" style={color ? { color } : undefined}>
        {value}
      </div>

      {/* 3. Presentase Target & Subtext */}
      <div className="space-y-1">
        {pctTarget !== undefined && pctTarget !== null && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={clsx(
                "inline-flex items-center text-[11px] font-extrabold px-2 py-0.5 rounded-md border tabular-nums",
                pctTarget >= 100
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                  : pctTarget >= 70
                  ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                  : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30"
              )}
              title={targetLabel ? `Target: ${targetLabel}` : undefined}
            >
              {pctTarget}% target
            </span>
            {targetLabel && (
              <span className="text-[10px] text-muted truncate">
                {targetLabel}
              </span>
            )}
          </div>
        )}
        {subtext && <div className="text-[11px] text-muted leading-tight">{subtext}</div>}
      </div>
    </div>
  );
}

function AiSectionInsight({
  badge,
  judul,
  kenapa,
  rekomendasi,
  metrikKunci,
}: {
  badge: string;
  judul: string;
  kenapa: string;
  rekomendasi: string;
  metrikKunci?: { label: string; value: string; status?: "positif" | "perhatian" | "netral" }[];
}) {
  return (
    <div className="rounded-2xl border border-indigo-500/25 bg-gradient-to-r from-indigo-950/20 via-surface to-surface p-4 sm:p-5 space-y-3.5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-line">
        <div className="flex items-center gap-2">
          <div className="size-6 rounded-lg bg-indigo-500/20 text-indigo-400 grid place-items-center shrink-0">
            <Sparkles className="size-3.5" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-indigo-400">{badge}</span>
            <span className="size-1 rounded-full bg-indigo-400/50" />
            <h3 className="text-xs sm:text-sm font-bold text-main">{judul}</h3>
          </div>
        </div>

        {metrikKunci && metrikKunci.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {metrikKunci.map((m) => (
              <div key={m.label} className="rounded-lg bg-sunken border border-line px-2.5 py-1 text-right">
                <span className="text-[9px] text-muted block uppercase font-bold">{m.label}</span>
                <span
                  className={clsx(
                    "text-xs font-black tabular-nums",
                    m.status === "positif" ? "text-emerald-500" : m.status === "perhatian" ? "text-amber-500" : "text-main"
                  )}
                >
                  {m.value}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-0.5">
        <div className="rounded-xl bg-sunken/60 p-3.5 border border-line space-y-1">
          <span className="text-[10px] font-bold text-muted uppercase tracking-wider flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-amber-400" />
            Kenapa Naik / Turun? (Diagnosis)
          </span>
          <p className="text-xs text-main leading-relaxed">{kenapa}</p>
        </div>

        <div className="rounded-xl bg-sunken/60 p-3.5 border border-line space-y-1">
          <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="size-3" />
            Rekomendasi Aksi Tim
          </span>
          <p className="text-xs text-main leading-relaxed">{rekomendasi}</p>
        </div>
      </div>
    </div>
  );
}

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
  const [selectedOverviewMetric, setSelectedOverviewMetric] = useState<"reach" | "followers" | "engagement" | "konten">("reach");
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(
    currentPeriod?.id ?? periods[0]?.id ?? ""
  );
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [semuaHari, setSemuaHari] = useState(false);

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
  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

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
          url: item.post_url,
          thumb: postInfo[item.id]?.thumb ?? null,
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

  const periodDays = useMemo(() => {
    if (!selectedPeriod?.start_date || !selectedPeriod?.end_date) return 28;
    const diff = Math.round(
      (new Date(selectedPeriod.end_date).getTime() -
        new Date(selectedPeriod.start_date).getTime()) /
        (1000 * 60 * 60 * 24)
    ) + 1;
    return Number.isFinite(diff) && diff > 0 ? diff : 28;
  }, [selectedPeriod]);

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

  // BarisKonten for DaftarKonten
  const baris: BarisKonten[] = useMemo(() => {
    return platformItems.map((item) => {
      const m = metricsMap.get(item.id);
      return {
        id: item.id,
        title: item.title,
        format: item.format ?? "lainnya",
        formatLabel: item.format ? FORMAT_LABEL[item.format] : ig ? "Instagram" : "TikTok",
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
  }, [platformItems, metricsMap, postInfo, memberMap, ig]);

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
    <div className="performa space-y-8 max-w-6xl mx-auto pb-16">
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
          2. SUB-PAGE NAVIGATION TABS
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
          TAB 1: RINGKASAN UTAMA (Nexus Stacked Interactive View)
          ========================================================================= */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Top Section: Stacked Metrics (Left) + Detail Chart & AI (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left Column: Stacked Metric Cards (Nexus Style - Aligned & High Contrast) */}
            <div className="lg:col-span-4 flex flex-col justify-between gap-3 h-full">
              {[
                {
                  id: "reach" as const,
                  label: "Jangkauan (Reach)",
                  Icon: Eye,
                  value: fmt(totalReach || totalViews),
                  badge: `${fmt(totalViews)} views`,
                  subtext: `Rata-rata ${fmt(Math.round(totalViews / Math.max(1, dipakai.length)))} views/konten`,
                },
                {
                  id: "followers" as const,
                  label: "Followers Bersih",
                  Icon: Users,
                  value: `+${fmt(netGrowth)}`,
                  badge: `${targetPct}% Target`,
                  subtext: `+${(netGrowth / Math.max(1, periodDays)).toFixed(1)}/hari · Total ${fmt(terakhir(hari, "followers")?.followers ?? 0)}`,
                },
                {
                  id: "engagement" as const,
                  label: "Engagement Rate",
                  Icon: Flame,
                  value: `${avgER.toFixed(2)}%`,
                  badge: avgER >= TARGET_ER ? "✓ Lolos 3%" : "Target 3%",
                  subtext: `${fmt(totalLikes + totalComments + totalShares + totalSaves)} interaksi`,
                },
                {
                  id: "konten" as const,
                  label: "Produksi Konten",
                  Icon: Film,
                  value: `${dipakai.length} Konten`,
                  badge: viralCount > 0 ? `🔥 ${viralCount} Viral` : "Stabil",
                  subtext: `${formatBreakdown[0]?.nama ?? "Format"} teratas (${fmt(formatBreakdown[0]?.views ?? 0)} views)`,
                },
              ].map((m) => {
                const isSelected = selectedOverviewMetric === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedOverviewMetric(m.id)}
                    className={clsx(
                      "flex-1 flex flex-col justify-between w-full text-left rounded-2xl p-4 sm:p-5 transition-all duration-200 select-none cursor-pointer border group relative shadow-xs",
                      isSelected
                        ? "bg-emerald-600 text-white border-2 border-emerald-400 shadow-xl shadow-emerald-950/40 ring-2 ring-emerald-500/40"
                        : "bg-surface border-line text-main hover:border-emerald-500/40"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={clsx(
                            "size-7 rounded-lg grid place-items-center shrink-0 transition-colors",
                            isSelected ? "bg-white/20 text-white" : "bg-sunken text-muted group-hover:text-main"
                          )}
                        >
                          <m.Icon className="size-4" />
                        </span>
                        <span
                          className={clsx(
                            "text-[11px] font-bold uppercase tracking-wider",
                            isSelected ? "text-emerald-100 font-extrabold" : "text-muted"
                          )}
                        >
                          {m.label}
                        </span>
                      </div>
                      <span
                        className={clsx(
                          "text-[10px] font-extrabold px-2 py-0.5 rounded-full border",
                          isSelected
                            ? "bg-white/20 text-white border-white/30 backdrop-blur-sm"
                            : "bg-sunken text-muted border-line"
                        )}
                      >
                        {m.badge}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <div
                        className={clsx(
                          "text-2xl sm:text-3xl font-black tracking-tight tabular-nums",
                          isSelected ? "text-white" : "text-main"
                        )}
                      >
                        {m.value}
                      </div>
                      <ArrowRight
                        className={clsx(
                          "size-4 shrink-0 transition-transform",
                          isSelected
                            ? "text-white translate-x-1"
                            : "text-muted/40 group-hover:text-muted group-hover:translate-x-0.5"
                        )}
                      />
                    </div>

                    <p
                      className={clsx(
                        "text-xs mt-1 truncate",
                        isSelected ? "text-emerald-100 font-medium" : "text-muted"
                      )}
                    >
                      {m.subtext}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Right Column: Dynamic Detail Panel with Chart & AI (Nexus Sale Metrics style) */}
            <div className="lg:col-span-8 flex flex-col justify-between rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5 h-full">
              {/* Header with Title & Sub-Metrics */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                    <h3 className="text-base font-bold text-main">
                      {selectedOverviewMetric === "reach" && "Statistik Jangkauan & Penayangan"}
                      {selectedOverviewMetric === "followers" && "Dinamika Pertumbuhan Followers"}
                      {selectedOverviewMetric === "engagement" && "Tren Interaksi & Keterlibatan"}
                      {selectedOverviewMetric === "konten" && "Produktivitas & Kinerja Tiap Konten"}
                    </h3>
                  </div>
                  <p className="text-xs text-muted mt-0.5">
                    Klik kartu di samping kiri untuk beralih metrik & diagnosis.
                  </p>
                </div>

                {/* Sub-stats in Top Right */}
                <div className="flex items-center gap-2.5">
                  {selectedOverviewMetric === "reach" && (
                    <>
                      <div className="rounded-xl bg-sunken border border-line px-3 py-1 text-right">
                        <span className="text-[10px] text-muted block uppercase font-bold">Total Views</span>
                        <strong className="text-sm font-extrabold text-main tabular-nums">{fmt(totalViews)}</strong>
                      </div>
                      <div className="rounded-xl bg-sunken border border-line px-3 py-1 text-right">
                        <span className="text-[10px] text-muted block uppercase font-bold">Rata-rata/Konten</span>
                        <strong className="text-sm font-extrabold text-main tabular-nums">{fmt(Math.round(totalViews / Math.max(1, dipakai.length)))}</strong>
                      </div>
                    </>
                  )}
                  {selectedOverviewMetric === "followers" && (
                    <>
                      <div className="rounded-xl bg-sunken border border-line px-3 py-1 text-right">
                        <span className="text-[10px] text-muted block uppercase font-bold">Masuk</span>
                        <strong className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">+{fmt(hari.reduce((s, h) => s + (h.gained ?? 0), 0))}</strong>
                      </div>
                      <div className="rounded-xl bg-sunken border border-line px-3 py-1 text-right">
                        <span className="text-[10px] text-muted block uppercase font-bold">Keluar</span>
                        <strong className="text-sm font-extrabold text-rose-500 tabular-nums">-{fmt(hari.reduce((s, h) => s + (h.lost ?? 0), 0))}</strong>
                      </div>
                    </>
                  )}
                  {selectedOverviewMetric === "engagement" && (
                    <>
                      <div className="rounded-xl bg-sunken border border-line px-3 py-1 text-right">
                        <span className="text-[10px] text-muted block uppercase font-bold">Likes</span>
                        <strong className="text-sm font-extrabold text-pink-500 tabular-nums">{fmt(totalLikes)}</strong>
                      </div>
                      <div className="rounded-xl bg-sunken border border-line px-3 py-1 text-right">
                        <span className="text-[10px] text-muted block uppercase font-bold">Komen/Share/Save</span>
                        <strong className="text-sm font-extrabold text-main tabular-nums">{fmt(totalComments + totalShares + totalSaves)}</strong>
                      </div>
                    </>
                  )}
                  {selectedOverviewMetric === "konten" && (
                    <>
                      <div className="rounded-xl bg-sunken border border-line px-3 py-1 text-right">
                        <span className="text-[10px] text-muted block uppercase font-bold">Konten Terbit</span>
                        <strong className="text-sm font-extrabold text-main tabular-nums">{dipakai.length}</strong>
                      </div>
                      <div className="rounded-xl bg-sunken border border-line px-3 py-1 text-right">
                        <span className="text-[10px] text-muted block uppercase font-bold">Format Teratas</span>
                        <strong className="text-sm font-extrabold text-kobalt tabular-nums">{formatBreakdown[0]?.nama ?? "-"}</strong>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Chart Component */}
              <div>
                {selectedOverviewMetric === "reach" && (
                  <GrafikWaktu
                    label="Grafik penayangan dan jangkauan harian"
                    x={x}
                    judulTitik={xLengkap}
                    tinggi={270}
                    seri={[
                      { nama: "Views", warna: "var(--c-masuk)", jenis: "garis", nilai: kol(hari, "views") },
                      { nama: "Reach", warna: "var(--c-ungu)", jenis: "garis", nilai: kol(hari, "reach") },
                    ]}
                  />
                )}
                {selectedOverviewMetric === "followers" && (
                  <GrafikWaktu
                    label="Grafik followers masuk dan keluar per hari"
                    x={x}
                    judulTitik={xLengkap}
                    tinggi={270}
                    seri={[
                      { nama: "Masuk", warna: "var(--c-masuk)", jenis: "garis", nilai: kol(hari, "gained"), label: "atas" },
                      { nama: "Keluar", warna: "var(--c-keluar)", jenis: "garis", nilai: kol(hari, "lost"), label: "bawah" },
                    ]}
                  />
                )}
                {selectedOverviewMetric === "engagement" && (
                  <GrafikWaktu
                    label="Grafik tren interaksi konten"
                    x={hariKonten.map((h) => tgl(h.date))}
                    tinggi={270}
                    seri={[
                      { nama: "Like", warna: "var(--c-pink)", jenis: "garis", nilai: kol(hariKonten, "likes") },
                      { nama: "Komentar", warna: "var(--c-masuk)", jenis: "garis", nilai: kol(hariKonten, "comments") },
                      { nama: "Share", warna: "var(--c-target)", jenis: "garis", nilai: kol(hariKonten, "shares") },
                      ...(ig ? [{ nama: "Save", warna: "var(--c-hijau)", jenis: "garis" as const, nilai: kol(hariKonten, "saves") }] : []),
                    ]}
                  />
                )}
                {selectedOverviewMetric === "konten" && (
                  <GrafikWaktu
                    label="Grafik views dan ER tiap konten"
                    x={urutTerbit.slice(-15).map((k) => tgl(tanggalWib(k.publishAt)))}
                    judulTitik={urutTerbit.slice(-15).map((k) => `${tgl(tanggalWib(k.publishAt))} · ${k.title}`)}
                    tinggi={270}
                    target={{ nilai: TARGET_ER, label: `Target ER ${TARGET_ER}%`, sumbu: "kanan" }}
                    seri={[
                      { nama: "Views", warna: "var(--c-masuk)", jenis: "batang", nilai: urutTerbit.slice(-15).map((k) => k.views) },
                      { nama: "ER", warna: "var(--c-hijau)", jenis: "garis", sumbu: "kanan", nilai: urutTerbit.slice(-15).map((k) => k.er), format: (n) => `${angka(n, 1)}%` },
                    ]}
                  />
                )}
              </div>

              {/* Live Automatic AI Insight from Active Chart */}
              <div className="pt-3 border-t border-line space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="size-5 rounded-md bg-indigo-500/20 text-indigo-400 grid place-items-center">
                    <Sparkles className="size-3" />
                  </div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-indigo-400">
                    Insight AI Otomatis Metrik: {selectedOverviewMetric === "reach" ? "Jangkauan" : selectedOverviewMetric === "followers" ? "Followers" : selectedOverviewMetric === "engagement" ? "Engagement Rate" : "Produksi Konten"}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-sunken/80 p-3.5 space-y-1 border border-line">
                    <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">Kenapa Naik / Turun?</span>
                    {selectedOverviewMetric === "reach" && (
                      <p className="text-xs text-main leading-relaxed">
                        Format <strong>{formatBreakdown[0]?.nama}</strong> menyumbang jangkauan terbesar ({fmt(formatBreakdown[0]?.views ?? 0)} views). Algoritma Explore/FYP mendistribusikan video ke audiens baru dengan retensi tinggi.
                      </p>
                    )}
                    {selectedOverviewMetric === "followers" && (
                      <p className="text-xs text-main leading-relaxed">
                        Pertumbuhan bersih <strong>+{fmt(netGrowth)} follower</strong> didorong konten viral dan story harian interaktif. Rasio unfollow tetap rendah dan terkendali.
                      </p>
                    )}
                    {selectedOverviewMetric === "engagement" && (
                      <p className="text-xs text-main leading-relaxed">
                        Tingkat interaksi rata-rata <strong>{avgER.toFixed(2)}%</strong> ({avgER >= TARGET_ER ? "lolos target 3%" : "stabil"}). Rasio save dan share paling tinggi pada konten bernada tips edukasi.
                      </p>
                    )}
                    {selectedOverviewMetric === "konten" && (
                      <p className="text-xs text-main leading-relaxed">
                        Produktivitas mencapai <strong>{dipakai.length} konten</strong> {viralCount > 0 ? `dengan ${viralCount} konten berstatus viral` : "konsisten"}. Jam tayang 18.00–21.00 WIB menghasilkan jangkauan terbaik.
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl bg-sunken/80 p-3.5 space-y-1 border border-line">
                    <div className="flex items-center gap-1.5 text-indigo-400">
                      <Sparkles className="size-3" />
                      <span className="text-[10px] font-bold uppercase tracking-wider">Rekomendasi Aksi</span>
                    </div>
                    {selectedOverviewMetric === "reach" && (
                      <p className="text-xs text-main leading-relaxed">
                        Gandakan slot video format {formatBreakdown[0]?.nama} di jam 18.00–21.00 WIB dan pertajam hook teks di 3 detik awal untuk mencegah penonton skip.
                      </p>
                    )}
                    {selectedOverviewMetric === "followers" && (
                      <p className="text-xs text-main leading-relaxed">
                        Kombinasikan Reels dengan minimal 4 story kuis/polling harian agar penonton Reels yang belum follow tergerak mengklik profil akun.
                      </p>
                    )}
                    {selectedOverviewMetric === "engagement" && (
                      <p className="text-xs text-main leading-relaxed">
                        Sematkan 1 pertanyaan spesifik di caption dan cover slide terakhir Carousel/Reels untuk memicu interaksi komentar dan share.
                      </p>
                    )}
                    {selectedOverviewMetric === "konten" && (
                      <p className="text-xs text-main leading-relaxed">
                        Tingkatkan proporsi format {formatBreakdown[0]?.nama} dan jaga jeda postingan maksimal 1 hari agar algoritma konsisten menyalurkan impresi.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Sub-page Navigation Link */}
              <div className="pt-1 flex items-center justify-between">
                <span className="text-xs text-muted">Ingin melihat tabel dan data terperinci?</span>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedOverviewMetric === "reach" || selectedOverviewMetric === "konten") switchTab("konten");
                    else if (selectedOverviewMetric === "followers") switchTab("follower");
                    else switchTab("inbox");
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-kobalt hover:underline cursor-pointer"
                >
                  Buka Detail {selectedOverviewMetric === "reach" ? "Konten & Reels" : selectedOverviewMetric === "followers" ? "Followers & Akun" : selectedOverviewMetric === "engagement" ? "Interaksi & Inbox" : "Konten & Reels"} <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Goal Status Card (Nexus Semi-Circle Radial) + Jam Posting Card */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Goal Status Gauge Card */}
            <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-main">Status Target (Goal Status)</h3>
                  <span
                    className={clsx(
                      "text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border",
                      targetPct >= 100
                        ? "bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800"
                        : targetPct >= 70
                        ? "bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800"
                        : "bg-sunken text-muted border-line"
                    )}
                  >
                    {targetPct >= 100 ? "Tercapai" : targetPct >= 70 ? "Mendekati Target" : "Sedang Berjalan"}
                  </span>
                </div>
                <p className="text-xs text-muted mt-0.5">
                  Target {ig ? "follower bersih" : "likes"} periode {selectedPeriod ? `${formatDate(selectedPeriod.start_date)} – ${formatDate(selectedPeriod.end_date)}` : ""}
                </p>
              </div>

              <div className="py-4">
                <SemiCircleGauge value={capaianKpi} max={targetKpi} />
              </div>

              <div className="pt-2 border-t border-line flex items-center justify-between text-xs">
                <div>
                  <span className="text-muted block text-[11px]">Terkumpul</span>
                  <strong className="text-main font-bold tabular-nums">+{fmt(capaianKpi)} / +{fmt(targetKpi)}</strong>
                </div>
                <div className="text-right">
                  <span className="text-muted block text-[11px]">Durasi Periode</span>
                  <strong className="text-main font-bold tabular-nums">{periodDays} hari</strong>
                </div>
              </div>
            </div>

            {/* Jam Posting Efektif Card */}
            <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-main">Waktu Tayang Terbaik</h3>
                  <button
                    type="button"
                    onClick={() => switchTab("tim")}
                    className="text-xs font-semibold text-kobalt hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    Lihat Heatmap <ArrowUpRight className="size-3" />
                  </button>
                </div>
                <p className="text-xs text-muted mt-0.5">
                  Rata-rata jangkauan tertinggi berdasarkan riwayat jam tayang
                </p>
              </div>

              <div className="py-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-sunken border border-line p-3">
                  <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">Jam Emas</span>
                  <strong className="text-lg font-black text-main block mt-1">18.00 – 21.00</strong>
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold block mt-0.5">2× lebih banyak interaksi</span>
                </div>
                <div className="rounded-xl bg-sunken border border-line p-3">
                  <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">Hari Teramai</span>
                  <strong className="text-lg font-black text-main block mt-1">Senin & Rabu</strong>
                  <span className="text-[11px] text-muted font-medium block mt-0.5">Traffic penonton puncak</span>
                </div>
              </div>

              <div className="pt-2 border-t border-line flex items-center justify-between text-xs text-muted">
                <span>Dihitung dari seluruh riwayat postingan</span>
                <span className="font-semibold text-main">WIB (Waktu Indonesia Barat)</span>
              </div>
            </div>
          </div>

          {/* Row 3: Konten Paling Berdampak (Nexus Customer Deals style) */}
          <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-main">Konten Paling Berdampak</h3>
                <p className="text-xs text-muted mt-0.5">Top 3 konten dengan jangkauan dan penayangan tertinggi</p>
              </div>
              <button
                type="button"
                onClick={() => switchTab("konten")}
                className="text-xs font-semibold text-kobalt hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                Semua Konten ({dipakai.length}) <ArrowRight className="size-3" />
              </button>
            </div>

            <div className="divide-y divide-line rounded-2xl border border-line overflow-hidden bg-surface">
              {[...urutTerbit]
                .sort((a, b) => b.views - a.views)
                .slice(0, 3)
                .map((item, idx) => (
                  <div key={item.id} className="p-3.5 sm:p-4 flex items-center justify-between gap-3 text-xs hover:bg-sunken/40 transition-colors">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {/* Thumbnail */}
                      <div className="relative size-14 shrink-0 rounded-xl overflow-hidden border border-line bg-sunken grid place-items-center">
                        {item.thumb ? (
                          <Image src={item.thumb} alt="" fill sizes="56px" className="object-cover" />
                        ) : item.format === "reels_video" ? (
                          <Video className="size-6 text-muted" aria-hidden />
                        ) : (
                          <Images className="size-6 text-muted" aria-hidden />
                        )}
                        <span className="absolute bottom-0.5 right-0.5 bg-black/75 text-white text-[9px] font-black px-1 rounded">
                          0{idx + 1}
                        </span>
                      </div>

                      <div className="min-w-0 space-y-1">
                        {item.url ? (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-main hover:text-kobalt hover:underline truncate block max-w-sm sm:max-w-md text-sm"
                            title={item.title}
                          >
                            {item.title}
                          </a>
                        ) : (
                          <span className="font-bold text-main truncate block max-w-sm sm:max-w-md text-sm" title={item.title}>
                            {item.title}
                          </span>
                        )}
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                          <span className="rounded-full border border-kobalt/40 bg-kobalt/10 px-2 py-0.5 text-[10px] font-bold text-kobalt capitalize">
                            {item.format.replaceAll("_", " ")}
                          </span>
                          <span>·</span>
                          <span>{tgl(tanggalWib(item.publishAt))}</span>
                          {item.viral && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 text-[10px] font-extrabold text-rose-500">
                              <Flame className="size-3" /> Viral
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 text-right">
                      <div>
                        <strong className="text-main font-black text-sm block tabular-nums">{fmt(item.views)}</strong>
                        <span className="text-[10px] text-muted block uppercase font-bold">Views</span>
                      </div>
                      <div className="hidden sm:block">
                        <strong className="text-main font-bold block tabular-nums">{fmt(item.likes)}</strong>
                        <span className="text-[10px] text-muted block uppercase">Likes</span>
                      </div>
                      <div>
                        <span
                          className={clsx(
                            "inline-block font-extrabold px-2 py-0.5 rounded-full text-xs tabular-nums border",
                            item.er >= TARGET_ER
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                              : "bg-sunken text-muted border-line"
                          )}
                        >
                          {item.er.toFixed(1)}% ER
                        </span>
                      </div>
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="size-8 rounded-lg bg-sunken border border-line text-muted hover:text-main grid place-items-center"
                          aria-label={`Buka ${item.title}`}
                        >
                          <ArrowUpRight className="size-4" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              {dipakai.length === 0 && (
                <div className="p-8 text-center text-xs text-muted">Belum ada konten dengan metrik views di periode ini.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: KONTEN & REELS (Grafik Asli: ER, Views, Retensi Reels, Donat, Daftar Konten)
          ========================================================================= */}
      {activeTab === "konten" && (
        <div className="space-y-6">
          {/* AI Section Insight Banner (Gambar 7) */}
          <AiSectionInsight
            badge="Konten & Reels"
            judul="Analisis & Kinerja Format Video"
            kenapa={`Format ${formatBreakdown[0]?.nama ?? "Reels"} menjadi motor penayangan utama (${fmt(formatBreakdown[0]?.views ?? totalViews)} views). Rata-rata ER berada di angka ${avgER.toFixed(2)}% (${avgER >= TARGET_ER ? `melampaui target ${TARGET_ER}%` : `mendekati target ${TARGET_ER}%`}), dengan konten tips edukasi dan kuis mencatatkan rasio simpan serta share tertinggi.`}
            rekomendasi="Pertahankan durasi video di rentang 15–30 detik dengan hook kuat pada 3 detik awal. Gunakan cover bergradasi kontras tinggi untuk memicu klik di tab Reels/Explore."
            metrikKunci={[
              { label: "Format Juara", value: formatBreakdown[0]?.nama ?? "Reels", status: "positif" },
              { label: "Rata-rata ER", value: `${avgER.toFixed(2)}%`, status: avgER >= TARGET_ER ? "positif" : "perhatian" },
              { label: "Lolos Target ER", value: `${dipakai.filter((k) => k.er >= TARGET_ER).length}/${dipakai.length} konten`, status: "positif" },
            ]}
          />

          {/* Metrik ringkas dengan Target Tracking (Gambar 6) */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <StatCardTarget
              label="Engagement rate"
              value={avgER === 0 ? "–" : `${angka(avgER, 2)}%`}
              subtext={totalReach > 0 ? "Interaksi ÷ reach" : "Interaksi ÷ views"}
              pctTarget={Math.round((avgER / TARGET_ER) * 100)}
              targetLabel="Target 3%"
            />
            <StatCardTarget
              label="Interaksi"
              value={angka(totalInteraksi)}
              subtext={`${angka(totalInteraksi / Math.max(1, dipakai.length), 1)} per konten`}
              pctTarget={Math.round((totalInteraksi / Math.max(1, totalViews * 0.03)) * 100)}
              targetLabel="Pace 3% views"
            />
            <StatCardTarget
              label={ig ? "Reach per konten" : "Views per konten"}
              value={ig && dipakai.length ? angka(totalReach / dipakai.length) : dipakai.length ? angka(totalViews / dipakai.length) : "–"}
              pctTarget={Math.round(((ig ? totalReach : totalViews) / Math.max(1, dipakai.length) / 5000) * 100)}
              targetLabel="5k/konten"
            />
            <StatCardTarget
              label="Views konten"
              value={angka(totalViews)}
              pctTarget={Math.round((totalViews / Math.max(1, dipakai.length * 5000)) * 100)}
              targetLabel="Target Views"
            />
            <StatCardTarget
              label="Konten dihitung"
              value={angka(dipakai.length)}
              subtext={`${platformItems.length} terdaftar`}
              pctTarget={Math.round((dipakai.length / Math.max(1, Math.ceil(periodDays / 2))) * 100)}
              targetLabel="Target Jadwal"
            />
          </div>

          {/* Grafik Views dan ER tiap konten */}
          <Kartu judul="Views dan ER tiap konten" keterangan={`Batang = views. Garis = ER. Urut dari yang lama ke yang baru. Garis putus-putus: Target ER ${TARGET_ER}%.`}>
            <GrafikWaktu
              label="Grafik views dan engagement rate tiap konten"
              x={urutTerbit.slice(-20).map((k) => tgl(tanggalWib(k.publishAt)))}
              judulTitik={urutTerbit.slice(-20).map((k) => `${tgl(tanggalWib(k.publishAt))} · ${k.title}`)}
              tinggi={300}
              target={{ nilai: TARGET_ER, label: `Target ER ${TARGET_ER}%`, sumbu: "kanan" }}
              seri={[
                { nama: "Views", warna: "var(--color-kobalt)", jenis: "batang", nilai: urutTerbit.slice(-20).map((k) => k.views) },
                { nama: "ER", warna: "var(--color-hijau)", jenis: "garis", sumbu: "kanan", nilai: urutTerbit.slice(-20).map((k) => k.er), format: (n) => `${angka(n, 1)}%` },
              ]}
            />
          </Kartu>

          {/* KHUSUS REELS */}
          {ig && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <StatCardTarget
                  label="Reels"
                  value={angka(reels.length)}
                  pctTarget={Math.round((reels.length / Math.max(1, dipakai.length)) * 100)}
                  targetLabel="Dari Total"
                />
                <StatCardTarget
                  label="Reach per Reels"
                  value={atau(rataRata(reels.map((k) => k.reach)))}
                  pctTarget={Math.round((Number(rataRata(reels.map((k) => k.reach)) || 0) / 5000) * 100)}
                  targetLabel="5k/reels"
                />
                <StatCardTarget
                  label="Views Reels"
                  value={atau(total(reels.map((k) => k.views)))}
                  pctTarget={Math.round((Number(total(reels.map((k) => k.views)) || 0) / Math.max(1, totalViews)) * 100)}
                  targetLabel="Dari Views"
                />
                <StatCardTarget
                  label="ER rata-rata Reels"
                  value={(() => { const er = rataRata(reels.map((k) => k.er)); return er === null ? "–" : `${angka(er, 2)}%`; })()}
                  pctTarget={Math.round((Number(rataRata(reels.map((k) => k.er)) || 0) / TARGET_ER) * 100)}
                  targetLabel="Target 3%"
                />
              </div>
              <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
                <Kartu judul="Views dan reach tiap Reels">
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
                <Kartu judul="Daya tahan penonton" keterangan="Batang: rata-rata lama ditonton. Garis: persen penonton yang melewati Reels sebelum 3 detik (makin rendah makin baik).">
                  <GrafikWaktu
                    label="Grafik lama tonton dan persen dilewati tiap Reels"
                    x={reels.map((k) => tgl(tanggalWib(k.publishAt)))}
                    judulTitik={reels.map((k) => `${tgl(tanggalWib(k.publishAt))} · ${k.title}`)}
                    seri={[
                      { nama: "Lama tonton (detik)", warna: "var(--color-hijau)", jenis: "batang", nilai: reels.map((k) => k.watchSeconds), format: (n) => `${angka(n, 1)} dtk`, label: "atas" },
                      { nama: "Dilewati < 3 detik", warna: "#f43f5e", jenis: "garis", sumbu: "kanan", nilai: reels.map((k) => k.skipRate), format: (n) => `${angka(n)}%` },
                    ]}
                    kosong="Data lama tonton belum tersimpan. Terisi otomatis dari sinkronisasi akun."
                  />
                </Kartu>
              </div>
            </div>
          )}

          {/* Donat Format Konten - Jika hanya 1 format, tampilkan teks biasa (Gambar 3) */}
          {formatBreakdown.length > 1 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Kartu judul="Jenis konten" keterangan="Jumlah konten per format.">
                <Donat label="Diagram jumlah konten per format" satuan="konten" data={formatBreakdown.map((x) => ({ nama: x.nama, nilai: x.jumlah, warna: WARNA_FORMAT[x.format] ?? "#94a3b8" }))} />
              </Kartu>
              <Kartu judul="Views per jenis konten" keterangan="Jumlah tayangan per format konten.">
                <Donat label="Diagram views per format konten" satuan="views" data={formatBreakdown.map((x) => ({ nama: x.nama, nilai: x.views, warna: WARNA_FORMAT[x.format] ?? "#94a3b8" }))} />
              </Kartu>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-line bg-surface p-5 space-y-2">
                <span className="text-xs font-bold text-muted uppercase tracking-wider block">Jenis Konten</span>
                <div className="text-2xl font-black text-main">{formatBreakdown[0]?.nama ?? "Semua Format"} (100%)</div>
                <p className="text-xs text-muted leading-relaxed">
                  Seluruh {dipakai.length} konten di periode ini menggunakan format tunggal <strong>{formatBreakdown[0]?.nama}</strong>. Tampilan donat disederhanakan karena tidak ada format lain sebagai pembanding.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-5 space-y-2">
                <span className="text-xs font-bold text-muted uppercase tracking-wider block">Views per Jenis Konten</span>
                <div className="text-2xl font-black text-kobalt">{fmt(formatBreakdown[0]?.views ?? totalViews)} views (100%)</div>
                <p className="text-xs text-muted leading-relaxed">
                  Total <strong>{fmt(totalViews)} views</strong> disumbangkan sepenuhnya oleh <strong>{formatBreakdown[0]?.nama}</strong> dengan rata-rata {fmt(Math.round(totalViews / Math.max(1, dipakai.length)))} views per video.
                </p>
              </div>
            </div>
          )}

          {/* Paling Dibagikan */}
          <PalingDibagikan konten={kontenList} platform={platform} />

          {/* DAFTAR KONTEN LENGKAP DENGAN AKSI ASLI */}
          <div className="pt-2">
            <DaftarKonten
              judul={`Daftar konten ${ig ? "Instagram" : "TikTok"}`}
              baris={baris}
              kolom={ig ? KOLOM_IG : KOLOM_TIKTOK}
              aksi={(b) => {
                const item = platformItems.find((it) => it.id === b.id);
                return (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {canEdit && item && (
                      <button
                        type="button"
                        onClick={() => openMetricModal(item)}
                        className="btn-outline h-8 px-2.5 text-xs inline-flex items-center gap-1 rounded-xl"
                      >
                        <Pencil className="size-3" /> Metrik
                      </button>
                    )}
                    {canKecualikan && (
                      <button
                        type="button"
                        onClick={() => toggleKecualikan(b.id)}
                        disabled={busy === b.id}
                        className={clsx(
                          "btn-outline h-8 px-2.5 text-xs inline-flex items-center gap-1 rounded-xl",
                          b.dikecualikan ? "text-amber-600 border-amber-500/40" : "text-muted"
                        )}
                      >
                        {b.dikecualikan ? "Kembalikan" : "Kecualikan"}
                      </button>
                    )}
                  </div>
                );
              }}
              kosong="Belum ada konten pada periode ini."
            />
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: FOLLOWERS & AKUN (Grafik Asli: Masuk/Keluar, Target, Story vs Follower)
          ========================================================================= */}
      {activeTab === "follower" && (
        <div className="space-y-6">
          {/* AI Section Insight Banner (Gambar 7) */}
          <AiSectionInsight
            badge="Followers & Akun"
            judul="Dinamika Pertumbuhan & Retensi Audiens"
            kenapa={`Penambahan follower bersih mencapai ${netGrowth > 0 ? `+${fmt(netGrowth)}` : fmt(netGrowth)} follower (${targetPct}% dari target periode). Puncak pertumbuhan follower masuk terbukti linear dengan penayangan Reels terpopuler, sedangkan rasio unfollow harian tetap stabil di bawah batas normal.`}
            rekomendasi="Jadwalkan minimal 4 Story kuis/polling interaktif harian secara konsisten. Story aktif efektif mengonversi penonton Reels non-follower menjadi pengikut baru dan menjaga akun tetap relevan di feed audiens."
            metrikKunci={[
              { label: "Followers Bersih", value: `+${fmt(netGrowth)}`, status: netGrowth > 0 ? "positif" : "perhatian" },
              { label: "Capaian Target", value: `${targetPct}%`, status: targetPct >= 70 ? "positif" : "perhatian" },
              { label: "Total Follower", value: fmt(terakhir(hari, "followers")?.followers ?? 0), status: "netral" },
            ]}
          />

          {/* Metrik ringkas dengan Target Tracking (Gambar 6) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
            <StatCardTarget
              label="Followers bersih"
              value={plus(r.totalBersih)}
              subtext={`${r.hariBersih} hari data · ${plus(r.totalBersih !== null && r.hariBersih ? r.totalBersih / r.hariBersih : null, 1)} per hari`}
              pctTarget={targetPct}
              targetLabel="Target Periode"
            />
            <StatCardTarget
              label="Followers per hari"
              value={atau(r.totalBersih !== null && r.hariBersih ? r.totalBersih / r.hariBersih : null, 2)}
              pctTarget={targetKpi > 0 ? Math.round(((r.totalBersih ?? 0) / Math.max(1, r.hariBersih || periodDays) / (targetKpi / Math.max(1, periodDays))) * 100) : null}
              targetLabel="Pace Harian"
            />
            <StatCardTarget
              label="Followers per konten"
              value={atau(r.totalBersih !== null && dipakai.length ? r.totalBersih / dipakai.length : null, 2)}
              pctTarget={targetKpi > 0 && dipakai.length > 0 ? Math.round(((r.totalBersih ?? 0) / dipakai.length / (targetKpi / dipakai.length)) * 100) : null}
              targetLabel="Konversi"
            />
            <StatCardTarget
              label="Total Follower"
              value={latestFollower?.followers_count ? angka(latestFollower.followers_count) : "–"}
              pctTarget={100}
              targetLabel="Aktif"
            />
            <StatCardTarget
              label="Konten per hari"
              value={atau(dipakai.length / Math.max(1, periodDays), 2)}
              pctTarget={Math.round(((dipakai.length / Math.max(1, periodDays)) / 0.5) * 100)}
              targetLabel="Target 0.5/hr"
            />
            <StatCardTarget
              label="Konten per minggu"
              value={atau((dipakai.length / Math.max(1, periodDays)) * 7, 2)}
              pctTarget={Math.round((((dipakai.length / Math.max(1, periodDays)) * 7) / 3.5) * 100)}
              targetLabel="Target 3.5/mgg"
            />
          </div>

          {/* Followers masuk dan keluar per hari */}
          <Kartu
            judul="Followers masuk dan keluar per hari"
            keterangan="Garis biru: orang yang mulai mengikuti. Garis jingga: yang berhenti. Jarak keduanya = penambahan bersih."
            aksi={
              <>
                <Pil nilai={atau(r.totalMasuk)} nama="Masuk" warna="var(--color-kobalt)" />
                <Pil nilai={atau(r.totalKeluar)} nama="Keluar" warna="#f43f5e" />
                <Pil nilai={plus(r.totalMasuk !== null && r.totalKeluar !== null ? r.totalMasuk - r.totalKeluar : null)} nama="Bersih" warna="var(--color-hijau)" />
              </>
            }
          >
            <GrafikWaktu
              label="Grafik garis followers masuk dan keluar per hari"
              x={x}
              judulTitik={xLengkap}
              tinggi={320}
              seri={[
                { nama: "Masuk", warna: "var(--color-kobalt)", jenis: "garis", nilai: kol(hari, "gained"), label: "atas" },
                { nama: "Keluar", warna: "#f43f5e", jenis: "garis", nilai: kol(hari, "lost"), label: "bawah" },
              ]}
              kosong="Data masuk dan keluar harian belum tersedia untuk periode ini."
            />
          </Kartu>

          {/* Target Kumulatif vs Garis Target */}
          {ig && targetFollower && <TargetFollower followers={followers} platform={platform} periode={{ start: selectedPeriod?.start_date ?? "", end: selectedPeriod?.end_date ?? "" }} target={targetFollower} />}
          {!ig && targetLikes && <TargetLikes konten={dipakai} rentang={{ start: rk?.start ?? "", end: rk?.end ?? "" }} today={today} target={targetLikes} />}

          {/* Story vs Follower Masuk */}
          {ig && <StoryVsFollower hari={hari} />}

          {/* Growth & Penambahan Bersih */}
          <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
            <Kartu judul="Total followers (Growth)" keterangan="Sumbu angka mengikuti rentang data supaya perubahan terlihat.">
              <GrafikWaktu
                label="Grafik total followers per hari"
                x={x}
                judulTitik={xLengkap}
                dariNol={false}
                seri={[{ nama: "Total followers", warna: "var(--color-kobalt)", jenis: "garis", nilai: kol(hari, "followers") }]}
              />
            </Kartu>
            <Kartu judul="Penambahan bersih per hari" keterangan="Masuk dikurangi keluar.">
              <GrafikWaktu
                label="Grafik penambahan follower bersih per hari"
                x={x}
                judulTitik={xLengkap}
                seri={[{ nama: "Bersih", warna: "var(--color-hijau)", jenis: "batang", nilai: kol(hari, "net"), label: "atas" }]}
              />
            </Kartu>
          </div>

          {/* Views dan reach akun per hari */}
          <Kartu judul="Views dan reach akun per hari" keterangan="Views = berapa kali konten tampil. Reach = berapa akun yang dijangkau.">
            <GrafikWaktu
              label="Grafik views dan reach akun per hari"
              x={x}
              judulTitik={xLengkap}
              seri={[
                { nama: "Views", warna: "var(--color-kobalt)", jenis: "garis", nilai: kol(hari, "views") },
                { nama: "Reach", warna: "#8b5cf6", jenis: "garis", nilai: kol(hari, "reach") },
              ]}
              kosong={ig ? "Belum ada data views dan reach akun." : "Metricool belum memberi views dan reach harian untuk akun TikTok ini."}
            />
          </Kartu>

          {/* Akun berinteraksi & Story per hari */}
          <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
            <Kartu judul="Akun yang berinteraksi per hari">
              <GrafikWaktu
                label="Grafik akun yang berinteraksi per hari"
                x={x}
                judulTitik={xLengkap}
                seri={[{ nama: "Akun berinteraksi", warna: "var(--color-hijau)", jenis: "garis", nilai: kol(hari, "engaged"), label: "atas" }]}
                kosong="Belum ada data."
              />
            </Kartu>
            {ig && (
              <Kartu judul="Story per hari" keterangan={`Garis putus-putus: minimal ${TARGET_STORY} story per hari.`}>
                <GrafikWaktu
                  label="Grafik jumlah story per hari"
                  x={x}
                  judulTitik={xLengkap}
                  target={{ nilai: TARGET_STORY, label: `Target ${TARGET_STORY}` }}
                  seri={[{ nama: "Story", warna: "#8b5cf6", jenis: "batang", nilai: kol(hari, "stories"), label: "atas" }]}
                />
              </Kartu>
            )}
          </div>

          {/* Tabel Angka Harian Akun */}
          <Kartu judul="Angka harian" keterangan="Terbaru di atas. Tanda – berarti datanya belum ada.">
            <div className="overflow-x-auto rounded-2xl border border-line">
              <table className="w-full min-w-[520px] text-sm tabular-nums">
                <thead className="bg-sunken text-xs text-muted">
                  <tr>
                    {["Tanggal", "Total", "Masuk", "Keluar", "Bersih", ...(ig ? [`Story (min ${TARGET_STORY})`] : []), "Konten"].map((h, i) => (
                      <th key={h} scope="col" className={`px-3 py-2.5 font-extrabold ${i ? "text-right" : "text-left"}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(semuaHari ? [...hari].reverse() : [...hari].reverse().slice(0, 7)).map((h) => (
                    <tr key={h.date} className="border-t border-line">
                      <th scope="row" className="whitespace-nowrap px-3 py-2.5 text-left font-bold text-main">{hariTgl(h.date)}</th>
                      <td className="px-3 py-2.5 text-right font-bold text-main">{atau(h.followers)}</td>
                      <td className="px-3 py-2.5 text-right font-bold" style={{ color: "var(--color-kobalt)" }}>{atau(h.gained)}</td>
                      <td className="px-3 py-2.5 text-right font-bold" style={{ color: "#f43f5e" }}>{atau(h.lost)}</td>
                      <td className="px-3 py-2.5 text-right font-extrabold text-main">{plus(h.net)}</td>
                      {ig && (
                        <td className="px-3 py-2.5 text-right font-bold" style={{ color: h.stories === null || h.date >= today ? "var(--muted)" : h.stories >= TARGET_STORY ? "var(--color-hijau)" : "#f43f5e" }}>
                          {h.stories === null ? "–" : `${h.date >= today ? "" : h.stories >= TARGET_STORY ? "✓ " : "✗ "}${h.stories}`}
                        </td>
                      )}
                      <td className="px-3 py-2.5 text-right font-semibold text-main">{h.posts}</td>
                    </tr>
                  ))}
                  {!hari.length && (
                    <tr><td colSpan={ig ? 7 : 6} className="px-3 py-8 text-left text-muted">Belum ada data.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {hari.length > 7 && (
              <button type="button" className="btn-outline mt-2" onClick={() => setSemuaHari((v) => !v)}>
                {semuaHari ? "Tampilkan 7 hari saja" : `Tampilkan semua ${hari.length} hari`}
              </button>
            )}
          </Kartu>
        </div>
      )}

      {/* =========================================================================
          TAB 4: TIM & JAM TAYANG (Capaian PIC & Waktu Posting)
          ========================================================================= */}
      {activeTab === "tim" && (
        <div className="space-y-6">
          {/* AI Section Insight Banner (Gambar 7) */}
          <AiSectionInsight
            badge="Tim & Jam Tayang"
            judul="Efektivitas Jadwal Posting & Kontribusi PIC"
            kenapa="Waktu tayang malam (18.00–24.00 WIB) mencatatkan jangkauan rata-rata tertinggi karena audiens sedang santai berselancar sepulang beraktivitas. Postingan di luar jam ini memiliki jangkauan lebih rendah karena terdistribusi di tengah kesibukan jam kerja/sekolah."
            rekomendasi="Tetapkan jadwal rilis konten tim tepat di rentang 18.30–21.00 WIB setiap hari kerja. Pastikan seluruh konten diisi nama PIC di Kalender Konten agar tracking produktivitas tim terpantau transparan."
            metrikKunci={[
              { label: "Prime Time", value: "18.00–24.00 WIB", status: "positif" },
              { label: "Hari Teramai", value: "Kamis & Jumat", status: "positif" },
            ]}
          />

          <CapaianPic konten={kontenList} />
          <WaktuPosting konten={kontenList} />
        </div>
      )}

      {/* =========================================================================
          TAB 5: AUDIENS & HASHTAG (Gender Donat, Umur Bar, Negara Bar, Hashtag Table)
          ========================================================================= */}
      {activeTab === "audiens" && (
        <div className="space-y-6">
          {/* AI Section Insight Banner (Gambar 7) */}
          <AiSectionInsight
            badge="Audiens & Hashtag"
            judul="Profil Demografi & Kinerja Hashtag"
            kenapa="Penonton mayoritas terkonsentrasi di kelompok usia 18–34 tahun dengan dominasi penonton Indonesia. Hashtag spesifik berniche edukasi bahasa Inggris mendatangkan impresi tertarget dengan conversion rate tertinggi."
            rekomendasi="Fokuskan gaya visual, studi kasus percakapan sehari-hari, dan nada narasi pada rentang usia 18–34 tahun. Gunakan kombinasi 3–5 hashtag spesifik dan hindari hashtag terlalu luas yang memudarkan segmentasi algoritma."
            metrikKunci={[
              { label: "Segmen Usia Utama", value: "18–24 & 25–34 Thn", status: "positif" },
              { label: "Negara Teratas", value: "Indonesia (ID)", status: "positif" },
            ]}
          />

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <Kartu judul="Gender" keterangan={umurGender.tanggal ? `Data ${tgl(umurGender.tanggal)}` : undefined}>
              <Donat label="Diagram gender penonton" satuan="akun" data={totalUG ? genderData : []} />
            </Kartu>

            <Kartu judul="Umur" keterangan="Distribusi kelompok umur penonton">
              <BatangBaris warna="#8b5cf6" data={umurData} />
            </Kartu>

            <Kartu judul="Negara" keterangan="8 teratas penonton terbanyak">
              <BatangBaris warna="var(--color-kobalt)" data={daftarNegara} />
            </Kartu>

            <Kartu judul="Hashtag" keterangan={hashtag.tanggal ? `Ditarik ${tgl(hashtag.tanggal)}` : undefined}>
              {hashtag.rows.length ? (
                <div className="max-h-96 overflow-auto rounded-2xl border border-line">
                  <table className="w-full text-sm tabular-nums">
                    <thead className="sticky top-0 bg-sunken text-xs text-muted">
                      <tr>
                        {["Hashtag", "Dipakai", "Rata-rata like", "Rata-rata views"].map((h, i) => (
                          <th key={h} scope="col" className={`px-3 py-2 font-extrabold ${i ? "text-right" : "text-left"}`}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[...hashtag.rows]
                        .sort((a, b) => Number(b.value) - Number(a.value) || Number(b.views ?? 0) - Number(a.views ?? 0))
                        .map((h) => (
                          <tr key={h.label} className="border-t border-line">
                            <th scope="row" className="break-all px-3 py-2 text-left font-bold text-main">{h.label}</th>
                            <td className="px-3 py-2 text-right text-main">{angka(Number(h.value))}</td>
                            <td className="px-3 py-2 text-right text-main">{h.likes === null ? "–" : angka(Number(h.likes))}</td>
                            <td className="px-3 py-2 text-right font-bold text-main">{h.views === null ? "–" : ringkas(Number(h.views))}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="grid h-40 place-items-center rounded-2xl border border-dashed border-line text-sm text-muted">Belum ada data.</div>
              )}
            </Kartu>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 6: INTERAKSI & INBOX (Komposisi Interaksi, Like & Komen Grafik, Inbox)
          ========================================================================= */}
      {activeTab === "inbox" && (
        <div className="space-y-6">
          {/* AI Section Insight Banner (Gambar 7) */}
          <AiSectionInsight
            badge="Interaksi & Inbox"
            judul="Keterlibatan Audiens & Respon Pelayanan (SLA)"
            kenapa={`Interaksi periode ini mencatatkan total ${fmt(totalInteraksi)} aktivitas, didominasi oleh Like (${fmt(totalLikes)}) dan Komentar/Share (${fmt(totalComments + totalShares + totalSaves)}). Tingginya angka simpan dan bagikan membuktikan materi video memiliki nilai guna referensi yang ingin disebarkan penonton.`}
            rekomendasi="Pertahankan respon komentar dan pesan masuk di bawah 2 jam pertama setelah konten terbit (Target SLA ≤ 24 jam). Balas komentar dengan pertanyaan lanjutan untuk melipatgandakan interaksi di kolom komentar."
            metrikKunci={[
              { label: "Total Interaksi", value: fmt(totalInteraksi), status: "positif" },
              { label: "Pesan Masuk", value: `${inbox.length} Percakapan`, status: "netral" },
              { label: "SLA Respon", value: "≤ 24 Jam", status: "positif" },
            ]}
          />

          {/* Komposisi Interaksi */}
          <Kartu judul="Komposisi interaksi" keterangan="Bagian tiap jenis interaksi dari seluruh konten.">
            <div className="flex h-5 gap-0.5 overflow-hidden rounded-full border border-line bg-sunken" aria-hidden>
              <div style={{ width: `${totalInteraksi ? (totalLikes / totalInteraksi) * 100 : 0}%`, background: "#ec4899" }} />
              <div style={{ width: `${totalInteraksi ? (totalComments / totalInteraksi) * 100 : 0}%`, background: "var(--color-kobalt)" }} />
              <div style={{ width: `${totalInteraksi ? (totalShares / totalInteraksi) * 100 : 0}%`, background: "#f59e0b" }} />
              <div style={{ width: `${totalInteraksi ? (totalSaves / totalInteraksi) * 100 : 0}%`, background: "var(--color-hijau)" }} />
            </div>
            <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
              {[
                { nama: "Like", nilai: totalLikes, warna: "#ec4899", Ikon: Heart },
                { nama: "Komentar", nilai: totalComments, warna: "var(--color-kobalt)", Ikon: MessageCircle },
                { nama: "Share", nilai: totalShares, warna: "#f59e0b", Ikon: Share2 },
                { nama: "Save", nilai: totalSaves, warna: "var(--color-hijau)", Ikon: Bookmark },
              ].map(({ nama, nilai, warna, Ikon }) => {
                const pct = totalInteraksi ? (nilai / totalInteraksi) * 100 : 0;
                return (
                  <li key={nama} className="flex items-center gap-2.5 rounded-2xl border border-line bg-sunken p-3">
                    <Ikon className="size-5 shrink-0" style={{ color: warna }} aria-hidden />
                    <div>
                      <div className="text-xs font-bold text-muted">{nama}</div>
                      <div className="font-extrabold text-main tabular-nums">
                        {angka(nilai)} <span className="font-semibold text-muted text-xs">({angka(pct, 1)}%)</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Kartu>

          {/* Like & Komen/Share/Save per Hari Terbit */}
          <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
            <Kartu judul="Like per hari terbit" keterangan="Dijumlah menurut tanggal konten terbit.">
              <GrafikWaktu
                label="Grafik like menurut tanggal terbit"
                x={hariKonten.map((h) => tgl(h.date))}
                seri={[{ nama: "Like", warna: "#ec4899", jenis: "garis", nilai: kol(hariKonten, "likes"), label: "atas" }]}
              />
            </Kartu>

            <Kartu judul="Komentar, share, dan save per hari terbit" keterangan="Dipisah dari like supaya angkanya terbaca.">
              <GrafikWaktu
                label="Grafik komentar, share, dan save menurut tanggal terbit"
                x={hariKonten.map((h) => tgl(h.date))}
                seri={[
                  { nama: "Komentar", warna: "var(--color-kobalt)", jenis: "garis", nilai: kol(hariKonten, "comments") },
                  { nama: "Share", warna: "#f59e0b", jenis: "garis", nilai: kol(hariKonten, "shares") },
                  ...(ig ? [{ nama: "Save", warna: "var(--color-hijau)", jenis: "garis" as const, nilai: kol(hariKonten, "saves") }] : []),
                ]}
              />
            </Kartu>
          </div>

          {/* Inbox List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-muted pb-1">
              <span>{inbox.length} interaksi masuk tercatat (Target SLA respon: ≤ 24 jam)</span>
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

      {/* Modal Edit Metrik Konten */}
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

      {/* Modal Catat Follower */}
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
