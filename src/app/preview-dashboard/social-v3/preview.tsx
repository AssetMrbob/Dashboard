"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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
  X,
  Target,
  Sparkles,
  ChevronRight,
  ArrowRight,
  BarChart3,
  HelpCircle,
  Globe,
  Inbox,
  UserCheck,
  Video,
  Images,
} from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { CircularProgress } from "@/components/spv3/circular-progress";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import type { ContentMetrics, FollowerMetric, Period, Profile, Team } from "@/lib/types";
import { totalPertumbuhan } from "@/lib/pertumbuhan-follower";
import { type ContentItem, FORMAT_LABEL, CONTENT_LABEL, calculateER } from "@/lib/content";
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
import { likesTerkumpul, pakaiLikesAkun, penambahanLikes } from "@/lib/likes-tiktok";
import { wajibLinkKalender } from "@/lib/kpi-kalender";
import type { PostInfo } from "@/lib/social-posts";
import { analyticsFormat, videoRetention } from "@/lib/video-retention";
import type { InboxItem } from "@/components/performa-clean/types";
import { BatangBaris, Donat, GrafikWaktu, angka, ringkas, type Seri } from "./charts";
import {
  CapaianPic,
  TargetFollower,
  TargetLikes,
  WaktuPosting,
} from "./additional";
import { Angka, Kartu, Pil } from "./ui";
import { ContentDetail } from "./content-detail";
import { DetailGrafik, type MetrikGrafik } from "./detail-grafik";
import { MetricsManager } from "./metrics-manager";
import { AmbilDataButton } from "./ambil-data-button";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import { HubungkanKalenderDialog, type PostTanpaKalender } from "./link-calendar";
import { isVirtualItem } from "@/lib/social-posts";
import { createClient } from "@/lib/supabase/client";
import { InsightList as SharedInsightList, type InsightEntry } from "@/components/spv3/insight-list";
import { runDeepInsight } from "./deep-insight-action";
import { DeepInsightPage } from "@/components/spv3/deep-insight-page";
/** Angka ringkasan satu periode, dipakai untuk perbandingan dengan periode sebelumnya. */
export interface PeriodTotals { views: number; followers: number | null; er: number | null; konten: number; reach: number; likes: number; comments: number; shares: number; saves: number; interaksi: number }
import { DaftarKonten, KOLOM_IG, KOLOM_TIKTOK, ContentThumb, ContentSourceLink, type BarisKonten } from "./content-list";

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
        <span className="text-2xl font-semibold text-main tracking-tight tabular-nums">{pct}%</span>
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
  return <div className="s3-surface min-w-0 px-2 py-2 text-center">
    <div className="text-[11px] font-medium text-muted">{label}</div>
    <div className="mt-1 flex flex-wrap items-baseline justify-center gap-x-1.5 gap-y-0.5">
      <strong className="s3-tnum text-[21px] font-semibold leading-tight" style={color?{color}:undefined}>{value}</strong>
      {pctTarget!=null&&<span title={targetLabel} className="s3-tnum text-[11px] font-semibold" style={{color:pctTarget>=100?"var(--s3-ok)":pctTarget>=70?"var(--s3-warn)":"var(--s3-bad)"}}>{pctTarget}%</span>}
    </div>
    {subtext&&<div className="mt-0.5 text-[10px] text-muted">{subtext}</div>}
  </div>;
}

function renderInsightPost(post:NonNullable<InsightEntry["post"]>) {
  return <div className="flex min-w-0 items-center gap-3 rounded-xl bg-[var(--s3-nested)] p-2.5"><ContentThumb src={post.thumb??null} fallbackSrc={post.fallbackThumb} title={post.title} reels={post.format==="reels_video"}/><div className="min-w-0 flex-1"><p className="break-words text-[13px] font-semibold leading-snug">{post.title}</p><ContentSourceLink url={post.url}/></div></div>;
}
function InsightList(props: {items:InsightEntry[];period?:string;narrative:string;deepInsightPreview?:boolean;onDeepInsight?:()=>void}) {
  return <SharedInsightList {...props} dialogClassName="performa-v3" renderPost={renderInsightPost}/>;
}

export function PerformaPreview({
  me,
  deepInsightAccess = false,
  deepInsightEnabled,
  team,
  members,
  teams,
  periods,
  currentPeriod,
  platform,
  initialTab = "overview",
  initialOverviewMetric = "reach",
  deepView = false,
  items,
  postInfo,
  metrics,
  followers,
  followerTarget,
  followerBaseline,
  daily,
  audience,
  inbox,
  kontenNaik = [],
  today,
  theme,
  previous = null,
}: {
  me: Profile;
  deepInsightAccess?: boolean;
  deepInsightEnabled: boolean;
  team: Team | null;
  members: Profile[];
  teams: Team[];
  periods: Period[];
  currentPeriod: Period | null;
  platform: Jaringan;
  initialTab?: string;
  initialOverviewMetric?: "reach" | "followers" | "engagement" | "konten";
  deepView?: boolean;
  items: ContentItem[];
  postInfo: Record<string, PostInfo>;
  metrics: ContentMetrics[];
  followers: FollowerMetric[];
  followerTarget: number | null;
  followerBaseline: import("@/lib/follower-target-yoy").FollowerBaseline | null;
  daily: SocialDaily[];
  audience: AudienceRow[];
  inbox: InboxItem[];
  kontenNaik?: import("@/lib/konten-naik").KontenNaik[];
  today: string;
  theme: "light" | "dark";
  /** Total periode sebelumnya untuk panah naik/turun. null = belum tersedia. */
  previous?: PeriodTotals | null;
}) {
  const [focusedContent, setFocusedContent] = useState<string | null>(null);

  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [selectedOverviewMetric, setSelectedOverviewMetric] = useState<"reach" | "followers" | "engagement" | "konten" | "interaksi">(initialOverviewMetric);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(
    currentPeriod?.id ?? periods[0]?.id ?? ""
  );
  const [semuaHari, setSemuaHari] = useState(false);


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
  const linkedRequired=!!selectedPeriod&&wajibLinkKalender(selectedPeriod.start_date);
  const targetFollower = selectedPeriod?.id === currentPeriod?.id ? (followerTarget ?? 0) : 0;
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
  const bangunKonten = useCallback((daftar: ContentItem[]): Konten[] => {
    return daftar.flatMap((item) => {
      const m = metricsMap.get(item.id);
      const format = analyticsFormat(item.format, postInfo[item.id]?.kind);
      const adaMetrik = Boolean(m && (linkedRequired ? Number.isFinite(Number(m.views))&&m.views>=0 : m.views > 0));
      if (!item.publish_at || (!adaMetrik && item.content_status !== "published")) return [];
      return [
        {
          id: item.id,
          title: item.title,
          format: format ?? "lainnya",
          publishAt: item.publish_at,
          url: item.post_url,
          thumb: postInfo[item.id]?.thumb || item.thumbnail_url || null,
          views: m?.views ?? 0,
          reach: m?.reach ?? 0,
          likes: m?.likes ?? 0,
          comments: m?.comments ?? 0,
          shares: m?.shares ?? 0,
          saves: m?.saves ?? 0,
          reposts: ig ? postInfo[item.id]?.reposts ?? null : null,
          er: Number(m?.engagement_rate ?? 0),
          viral: Boolean(m?.is_viral),
          ...videoRetention(format==="reels_video",ig,postInfo[item.id],m),
          dikecualikan: Boolean(postInfo[item.id]?.kecualikan),
          adaMetrik,
          kpiEligible: !linkedRequired||postInfo[item.id]?.linked===true,
          pic: item.pic_id ? memberMap.get(item.pic_id)?.nickname ?? null : null,
        pillar: item.pillar,
        talent: item.talent || null,
        publicationStatus: item.content_status ? CONTENT_LABEL[item.content_status] : null,
        },
      ];
    });
  }, [metricsMap, postInfo, memberMap, linkedRequired, ig]);
  const kontenList: Konten[] = useMemo(() => bangunKonten(platformItems), [bangunKonten, platformItems]);

  // Detail grafik: konten platform ini pada seluruh rentang (tidak dibatasi periode), dihitung hanya saat dialog dibuka.
  const [detailGrafik, setDetailGrafik] = useState(false);
  const kontenDetail = useMemo(
    () => (detailGrafik ? bangunKonten(items.filter((it) => (ig ? it.platform === "instagram" || it.platform === "ig_story" : it.platform === "tiktok"))).filter((k) => k.adaMetrik) : []),
    [detailGrafik, bangunKonten, items, ig]
  );

  const dipakai = useMemo(
    () => kontenList.filter((k) => !k.dikecualikan && k.adaMetrik && k.kpiEligible!==false),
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

  // Satu rumus dengan Absen & KPI: masuk - keluar; hari yang belum dirilis Meta memakai selisih total.
  const netGrowth = useMemo(
    () => (selectedPeriod ? totalPertumbuhan(followers, platform, selectedPeriod.start_date, selectedPeriod.end_date) : 0),
    [followers, platform, selectedPeriod]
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
  const kpiRepostValues = dipakai.flatMap(k => k.reposts == null ? [] : [k.reposts]);
  const totalReposts = kpiRepostValues.length ? kpiRepostValues.reduce((n,v)=>n+v,0) : null;
  const totalInteraksi = totalLikes + totalComments + totalShares + totalSaves + (totalReposts ?? 0);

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

  // Likes KPI TikTok: penambahan total likes akun (termasuk video lama). Periode sebelum 8 Des 2026 memakai likes video.
  const likesAkunAktif = !ig && pakaiLikesAkun(selectedPeriod?.start_date);
  const likesAkun = useMemo(
    () => (likesAkunAktif && selectedPeriod ? penambahanLikes(followers.filter((f) => f.sumber === "api"), selectedPeriod.start_date, selectedPeriod.end_date) : null),
    [likesAkunAktif, followers, selectedPeriod]
  );
  const likesKpi = likesAkunAktif ? likesAkun?.nilai ?? null : dipakai.length ? totalLikes : null;
  const rentangLikes = likesAkunAktif && selectedPeriod ? { start: selectedPeriod.start_date, end: selectedPeriod.end_date } : { start: rk?.start ?? "", end: rk?.end ?? "" };
  const likesTercapai = likesAkunAktif
    ? likesTerkumpul(likesAkun, rentangLikes.start, rentangLikes.end)
    : deretTanggal(rentangLikes.start, rentangLikes.end).map((d) => (d <= today && dipakai.length ? dipakai.filter((k) => tanggalWib(k.publishAt) <= d).reduce((n, k) => n + k.likes, 0) : null));
  const keteranganLikes = likesAkunAktif
    ? `Penambahan total likes akun dari semua video, termasuk yang lama.${likesAkun ? ` Dihitung dari ${likesAkun.dasar.total.toLocaleString("id-ID")} (${formatDate(likesAkun.dasar.tanggal)}) sampai ${likesAkun.terakhir.total.toLocaleString("id-ID")} (${formatDate(likesAkun.terakhir.tanggal)}).` : ""}`
    : "Jumlah likes pada video yang tayang di rentang konten periode ini.";

  const targetKpi = ig ? targetFollower : targetLikes;
  const capaianKpi = ig ? netGrowth : likesKpi ?? 0;
  const targetPct = targetKpi > 0 ? Math.min(100, Math.round((capaianKpi / targetKpi) * 100)) : 0;

  // Chart data setup
  const x = useMemo(() => hari.map((h) => tgl(h.date)), [hari]);
  const xLengkap = useMemo(() => hari.map((h) => hariTgl(h.date)), [hari]);
  const kol = (hs: Hari[], k: keyof Hari) => hs.map((h) => h[k] as number | null);

  const formatBreakdown = useMemo(() => perFormat(kontenList), [kontenList]);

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

  const canKecualikan =
    me.role === "super_admin" ||
    (me.role === "leader" && teams.find((t) => t.id === me.team_id)?.name === "Sosmed");

  const canEditMetrics = me.role === "super_admin" || (!!me.team_id && teams.find((t) => t.id === me.team_id)?.name === "Sosmed");
  const [manageOpen, setManageOpen] = useState(false);
  const [linkPost, setLinkPost] = useState<PostTanpaKalender | null>(null);
  const memberName = useCallback((id: string | null) => (id ? memberMap.get(id)?.nickname ?? null : null), [memberMap]);
  const [kpiBusy, setKpiBusy] = useState<string | null>(null);
  const [kpiMsg, setKpiMsg] = useState("");
  async function toggleKecualikan(itemId: string) {
    const info = postInfo[itemId];
    if (!info || kpiBusy) return;
    const next = !info.kecualikan;
    if (!(await askConfirm({ title: next ? "Kecualikan konten dari KPI?" : "Sertakan kembali konten ke KPI?", message: "Perubahan ini memengaruhi perhitungan KPI periode berjalan.", confirmLabel: next ? "Kecualikan" : "Sertakan" }))) return;
    setKpiBusy(itemId); setKpiMsg("");
    const { error } = await createClient().rpc("set_kecualikan_kpi", { p_post: info.postId, p_kecualikan: next, p_alasan: "" });
    setKpiBusy(null);
    if (error) return setKpiMsg(`Gagal mengubah status KPI. ${pesanError(error)}`);
    startTransition(() => router.refresh());
  }

  // BarisKonten for DaftarKonten
  const baris: BarisKonten[] = useMemo(() => {
    return platformItems.map((item) => {
      const m = metricsMap.get(item.id);
      const info=postInfo[item.id];
      const format=analyticsFormat(item.format,info?.kind);
      const video=format==="reels_video";
      const {hookRate,watchSeconds}=videoRetention(video,ig,info,m);
      return {
        id: item.id,
        hookRate,watchSeconds,
        reposts: ig ? info?.reposts ?? null : null,
        title: item.title,
        format: format ?? "lainnya",
        formatLabel: format ? FORMAT_LABEL[format] : ig ? "Instagram" : "TikTok",
        publishAt: item.publish_at,
        url: item.post_url,
        thumb: postInfo[item.id]?.thumb || item.thumbnail_url || null,
        fallbackThumb: item.thumbnail_url || null,
        pic: item.pic_id ? memberMap.get(item.pic_id)?.nickname ?? null : null,
        pillar: item.pillar,
        talent: item.talent || null,
        publicationStatus: item.content_status ? CONTENT_LABEL[item.content_status] : null,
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
        kpiEligible: !linkedRequired||postInfo[item.id]?.linked===true,
      };
    });
  }, [platformItems, metricsMap, postInfo, memberMap, ig, linkedRequired]);

  function switchPlatform(p: Jaringan) {
    const params = new URLSearchParams(window.location.search);
    params.set("platform", p);
    router.push(`/preview-dashboard/social-v3?${params.toString()}`);
  }

  function switchPeriod(pId: string) {
    setSelectedPeriodId(pId);
    const params = new URLSearchParams(window.location.search);
    params.set("p", pId);
    router.push(`/preview-dashboard/social-v3?${params.toString()}`);
  }

  function navigateInsight(open: boolean) {
    const params = new URLSearchParams(window.location.search);
    params.set("platform",platform);
    params.set("tab",activeTab);
    params.set("metric",selectedOverviewMetric);
    if(selectedPeriodId)params.set("p",selectedPeriodId);
    if(document.documentElement.dataset.spv3==="dark")params.set("tema","gelap");else params.delete("tema");
    if(open)params.set("view","deep");else params.delete("view");
    router.push(`/preview-dashboard/social-v3?${params.toString()}`);
  }

  function switchTab(t: string) {
    setActiveTab(t);
    const params = new URLSearchParams(window.location.search);
    params.set("tab", t);
    window.history.replaceState(null, "", `/preview-dashboard/social-v3?${params.toString()}`);
  }

  const selectedContent = baris.find(b=>b.id===focusedContent);
  const uploadSlots=[{label:"00–09",from:0,to:9},{label:"09–12",from:9,to:12},{label:"12–15",from:12,to:15},{label:"15–18",from:15,to:18},{label:"18–24",from:18,to:24}];
  const uploadColors=["#7896b7","#a38af5","#13c4e9","#efb65f","#5bcf9a"];
  const uploadDates=hariKonten.map(h=>h.date);
  const uploadEntries=kontenList.filter(k=>k.format!=="story"&&uploadDates.includes(tanggalWib(k.publishAt)));
  const uploadCounts=new Map<string,number[]>();
  const hourFormatter=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Jakarta",hour:"2-digit",hourCycle:"h23"});
  for(const item of uploadEntries){
    const date=tanggalWib(item.publishAt), hour=Number(hourFormatter.format(new Date(item.publishAt)));
    const index=uploadSlots.findIndex(slot=>hour>=slot.from&&hour<slot.to);
    if(index<0)continue;
    const counts=uploadCounts.get(date)??[0,0,0,0,0];
    counts[index]+=1;uploadCounts.set(date,counts);
  }

  // Report includes published-period content even when excluded from KPI.
  const reportIds = new Set(kontenList.map(k=>k.id));
  const reportRows = baris.filter(b=>reportIds.has(b.id));
  const measuredRows = reportRows.filter(b=>b.m!==null);
  const repostValues = measuredRows.flatMap(b => b.reposts == null ? [] : [b.reposts]);
  const reportReposts = repostValues.length ? repostValues.reduce((n,v)=>n+v,0) : null;
  const retentionRows=reportRows.filter(b=>b.format==="reels_video");
  const retentionMean=(values:(number|null|undefined)[])=>{const measured=values.filter((v):v is number=>v!=null&&Number.isFinite(v));return {mean:measured.length?measured.reduce((n,v)=>n+v,0)/measured.length:null,count:measured.length};};
  const reportHook=retentionMean(retentionRows.map(b=>b.hookRate));
  const reportWatch=retentionMean(retentionRows.map(b=>b.watchSeconds));
  const retentionMetrics=[{label:"Hook Retention 3s",value:reportHook.mean===null?"—":fmt(reportHook.mean,1)+"%",coverage:reportHook.count},{label:"Avg. Watch Time",value:reportWatch.mean===null?"—":fmt(reportWatch.mean,1)+" dtk",coverage:reportWatch.count},{label:"Retention Rate",value:"—",coverage:0},...(!ig?[{label:"Completion Rate",value:"—",coverage:0}]:[])];

  const sumReport = (key:"views"|"reach"|"likes"|"comments"|"shares"|"saves") => measuredRows.reduce((n,b)=>n+(b.m?.[key]??0),0);
  const reportViews=sumReport("views"), reportReach=sumReport("reach"), reportLikes=sumReport("likes"), reportComments=sumReport("comments"), reportShares=sumReport("shares"), reportSaves=sumReport("saves");
  const reportInteractions=reportLikes+reportComments+reportShares+reportSaves+(reportReposts??0);
  const reportBase=reportReach>0?reportReach:reportViews;
  const reportER=reportBase>0?reportInteractions/reportBase*100:null;
  const reportVal=(n:number)=>measuredRows.length?fmt(n):"—";
  const reportMetrics=[
    {label:"Views",value:reportVal(reportViews)}, ...(ig?[{label:"Reach",value:reportVal(reportReach)}]:[]),
    {label:"Likes",value:reportVal(reportLikes)},{label:"Komentar",value:reportVal(reportComments)},
    {label:"Share",value:reportVal(reportShares)},...(ig?[{label:"Save",value:reportVal(reportSaves)}]:[]),{label:"Repost",value:reportReposts===null?"—":fmt(reportReposts)},
    {label:"Interaksi",value:reportVal(reportInteractions)},{label:"ER",value:reportER===null?"—":fmt(reportER,2)+"%"},{label:"Konten",value:fmt(reportRows.length)}
  ];
  // KPI averages use the same eligible measured cohort as the existing KPI totals.
  const grafisKpi=dipakai.filter(k=>k.format==="grafis"||k.format==="carousel");
  const reelsKpi=dipakai.filter(k=>k.format==="reels_video");
  const avgViews=(ks:Konten[])=>ks.length?fmt(ks.reduce((n,k)=>n+k.views,0)/ks.length):"—";
  const avgLikes= dipakai.length?totalLikes/dipakai.length:null;
  const likeDates=hariKonten.map(h=>h.date);
  const likesAt=(date:string)=>{const ks=dipakai.filter(k=>tanggalWib(k.publishAt)===date);return ks.length?ks.reduce((n,k)=>n+k.likes,0):null;};
  const likesSeries=likeDates.map(likesAt);
  const topLikes=[...dipakai].sort((a,b)=>b.likes-a.likes)[0];
  const likePct=targetLikes>0&&likesKpi!==null?likesKpi/targetLikes*100:null;
  const rankedFormats=[...formatBreakdown].sort((a,b)=>b.rataViews-a.rataViews);
  const formatWin=rankedFormats[0], formatRunner=rankedFormats[1];
  const formatDelta=formatWin&&formatRunner&&formatRunner.rataViews>0?(formatWin.rataViews/formatRunner.rataViews-1)*100:null;
  const formatComparable=Boolean(formatWin&&formatRunner&&formatWin.jumlah>=2&&formatRunner.jumlah>=2&&formatDelta!==null);
  const topViews=[...dipakai].sort((a,b)=>b.views-a.views)[0];
  const topER=[...dipakai].filter(k=>Number.isFinite(k.er)).sort((a,b)=>b.er-a.er)[0];
  const topShare=bagikanPer1000(kontenList).find(k=>k.skor>0);
  const shortTitle=(v:string)=>v.length>75?v.slice(0,72)+"…":v;
  const likeAkunText=likesAkunAktif?(likesAkun?`Total likes akun bertambah ${fmt(likesAkun.nilai)}, dari ${fmt(likesAkun.dasar.total)} (${formatDate(likesAkun.dasar.tanggal)}) menjadi ${fmt(likesAkun.terakhir.total)} (${formatDate(likesAkun.terakhir.tanggal)})${likePct!==null?`, ${fmt(likePct,1)}% dari target ${fmt(targetLikes)}`:""}. Angka ini mencakup semua video, termasuk yang lama. `:"Total likes akun belum tersedia untuk periode ini. "):"";
  const likeNarrative=likeAkunText+(dipakai.length?`${likesAkunAktif?"Rincian per video:":"Sebanyak"} ${fmt(totalLikes)} likes dari ${dipakai.length} video KPI, rata-rata ${fmt(avgLikes??0)} likes per video${!likesAkunAktif&&likePct!==null?` (${fmt(likePct,1)}% dari target ${fmt(targetLikes)})`:""}. ${topLikes?`“${shortTitle(topLikes.title)}” menyumbang ${fmt(totalLikes?topLikes.likes/totalLikes*100:0,1)}% likes video KPI. Uji dua variasi topik tersebut dan bandingkan likes per video serta ER pada umur publikasi yang setara.`:"Belum ada video rujukan."}`:"Belum ada video KPI dengan metrik likes.");
  const passedER=dipakai.filter(k=>k.er>=TARGET_ER).length;
  const peakLoss=[...hari].filter(h=>h.lost!==null).sort((a,b)=>(b.lost??0)-(a.lost??0))[0];
  const peakGain=[...hari].filter(h=>h.gained!==null).sort((a,b)=>(b.gained??0)-(a.gained??0))[0];
  const lossRatio=r.totalMasuk!==null&&r.totalMasuk>0&&r.totalKeluar!==null?r.totalKeluar/r.totalMasuk*100:null;
  const rawTargetPct=targetKpi>0&&(ig||likesKpi!==null)?capaianKpi/targetKpi*100:null;
  const formatFinding=formatComparable&&formatWin&&formatRunner
    ? `${formatWin.nama} rata-rata ${fmt(formatWin.rataViews)} views/konten, ${fmt(formatDelta!,1)}% lebih tinggi dari ${formatRunner.nama} (${fmt(formatRunner.rataViews)}). Sampel ${formatWin.jumlah} vs ${formatRunner.jumlah}.`
    : formatWin?`${formatWin.nama}: ${fmt(formatWin.rataViews)} views/konten dari ${formatWin.jumlah} konten; pembanding format belum cukup.`:"Belum ada metrik konten yang bisa dibandingkan.";
  const formatAction=formatComparable&&formatWin&&formatRunner
    ? `Uji 2 publikasi ${formatWin.nama} tambahan menggantikan 2 ${formatRunner.nama} pada periode berikutnya. Pertahankan tema dan slot tayang sebanding; ukur views/konten dan ER sebelum menetapkan porsi baru.`
    : topViews?`Buat 2 variasi dari format dan angle “${shortTitle(topViews.title)}”; ubah satu elemen hook/cover per variasi, bandingkan views dan ER.`:"Lengkapi sinkronisasi metrik dan kumpulkan minimal 2 konten per format sebelum mengubah strategi.";
  const followerFinding=r.totalMasuk!==null&&r.totalKeluar!==null
    ? `Gain ${fmt(r.totalMasuk)}; loss ${fmt(r.totalKeluar)}${lossRatio===null?"":` (${fmt(lossRatio,1)}% dari gain)`}. Net KPI ${plus(netGrowth)}${peakLoss?`; loss tertinggi ${fmt(peakLoss.lost??0)} pada ${tgl(peakLoss.date)}`:""}.`
    : "Data gain/loss harian belum lengkap; net KPI tetap mengikuti catatan periode.";
  const gainPost=peakGain?[...dipakai].filter(k=>tanggalWib(k.publishAt)===peakGain.date).sort((a,b)=>b.views-a.views)[0]:undefined;
  const followerAction=peakLoss&&peakGain&&r.totalMasuk!==null&&r.totalKeluar!==null
    ? `${gainPost?`Uji 2 variasi dari “${shortTitle(gainPost.title)}”, yang terbit pada hari gain tertinggi (${tgl(peakGain.date)}).`:`Uji 2 konten edukasi dengan CTA follow untuk seri berikutnya; gain tertinggi tercatat ${tgl(peakGain.date)}.`} Untuk menekan loss, uji satu minggu dengan porsi edukasi lebih tinggi dan bandingkan rasio loss/gain; penyebab unfollow belum terbukti.`
    : "Pastikan sinkronisasi gain/loss lengkap, lalu jalankan uji 2 konten dengan CTA follow dan bandingkan pertumbuhan bersih per hari.";
  const engagementFinding=dipakai.length
    ? `ER periode ${fmt(avgER,2)}%; ${passedER}/${dipakai.length} mencapai ${TARGET_ER}%. ${topER?`ER tertinggi ${fmt(topER.er,2)}% pada “${shortTitle(topER.title)}”.`:""}`
    : "Belum ada data ER yang bisa dinilai.";
  const engagementAction=topShare&&topER
    ? `Buat 2 variasi konten dari “${shortTitle(topShare.title)}” (share+save ${fmt(topShare.skor,1)}/1.000 ${dasarKonten(kontenList)}). Tambahkan satu CTA simpan atau bagikan yang relevan; targetkan ER ≥ ${TARGET_ER}% dan skor share+save tidak turun.`
    : topER?`Uji ulang angle “${shortTitle(topER.title)}” dengan hook/cover berbeda. Targetkan ER ≥ ${TARGET_ER}% dengan jumlah views sebanding.`:"Sinkronkan metrik interaksi sebelum menetapkan target per format.";
  const metricInsight=selectedOverviewMetric==="followers"?{title:"Pertumbuhan & retensi",finding:followerFinding,action:followerAction}:selectedOverviewMetric==="engagement"?{title:"Kualitas interaksi",finding:engagementFinding,action:engagementAction}:selectedOverviewMetric==="konten"?{title:"Efisiensi produksi",finding:formatFinding,action:formatAction}:{title:"Efektivitas format",finding:formatFinding,action:formatAction};

  const bestPosting = useMemo(()=>[...waktuPosting(kontenList)].sort((a,b)=>b.rata-a.rata)[0], [kontenList]);

  const periodLabel=selectedPeriod? tgl(selectedPeriod.start_date)+" – "+tgl(selectedPeriod.end_date):"Periode terpilih";
  const metric=(label:string,value:string)=>({label,value});
  const postEvidence=(p:{id:string;title:string;thumb?:string|null;format?:string;url?:string|null})=>{const row=baris.find(b=>b.id===p.id);return {...p,thumb:row?.thumb??p.thumb??null,url:row?.url??p.url??null,fallbackThumb:row?.fallbackThumb};};
  const perView=dipakai.length?totalViews/dipakai.length:0;
  const netKnown=r.totalBersih??(followerPeriode.length?netGrowth:null);
  const followerInsights:InsightEntry[]=[
    {title:netKnown===null?"Data pertumbuhan belum tersedia":netKnown>=0?"Followers bertambah "+fmt(netKnown):"Followers berkurang "+fmt(Math.abs(netKnown)),summary:lossRatio!==null?`${fmt(lossRatio,1)}% gain terimbangi oleh loss`:"Gain/loss perlu cakupan data lengkap",context:"Followers & Akun",finding:followerFinding,action:followerAction,metrics:[metric("Gain",atau(r.totalMasuk)),metric("Loss",atau(r.totalKeluar)),metric("Net",plus(netKnown)),metric("Total followers",atau(terakhir(hari,"followers")?.followers??null))],comparison:r.totalMasuk!==null&&r.totalKeluar!==null?[{label:"Gain",value:r.totalMasuk,display:fmt(r.totalMasuk)},{label:"Loss",value:r.totalKeluar,display:fmt(r.totalKeluar)}]:undefined,success:"Net positif dengan rasio loss/gain lebih rendah dari baseline.",tone:netKnown===null?"warn":netKnown>=0?"ok":"bad",post:gainPost?postEvidence(gainPost):undefined},
    ...(peakLoss?[{title:"Loss tertinggi pada "+tgl(peakLoss.date),summary:fmt(peakLoss.lost??0)+" akun berhenti mengikuti",context:"Retensi followers",finding:`Loss pada tanggal itu ${atau(peakLoss.lost)}; gain ${atau(peakLoss.gained)}; net ${plus(peakLoss.net)}.`,action:"Uji satu minggu dengan seri edukasi konsisten dan CTA follow yang menjelaskan manfaat mengikuti akun; bandingkan rasio loss/gain dengan periode sebelumnya.",metrics:[metric("Gain hari itu",atau(peakLoss.gained)),metric("Loss hari itu",atau(peakLoss.lost)),metric("Net hari itu",plus(peakLoss.net))],success:"Loss/gain menurun tanpa menurunkan gain rata-rata harian.",limits:"Tanggal loss tinggi tidak membuktikan konten tertentu menyebabkan unfollow.",tone:"warn" as const}]:[])
  ];
  const formatInsight:InsightEntry={title:formatComparable&&formatWin&&formatDelta!==null?`${formatWin.nama} unggul ${fmt(formatDelta,1)}% views/konten`:formatWin?`${formatWin.nama}: ${fmt(formatWin.rataViews)} views/konten`:"Belum ada perbandingan format",summary:formatWin?`${formatWin.jumlah} konten dianalisis${formatRunner?" · "+formatRunner.jumlah+" konten pembanding":""}`:"Belum ada data yang cukup",context:"Efisiensi produksi",finding:formatFinding,action:formatAction,comparison:rankedFormats.map(f=>({label:f.nama+" · "+f.jumlah+" konten",value:f.rataViews,display:fmt(f.rataViews)})),comparisonLabel:"Rata-rata views per konten",strategy:formatComparable&&formatWin&&formatRunner?[{label:formatWin.nama,from:formatWin.jumlah,to:formatWin.jumlah+2},{label:formatRunner.nama,from:formatRunner.jumlah,to:formatRunner.jumlah-2}]:undefined,success:"Views/konten meningkat dan ER tidak turun pada publikasi dengan umur yang setara.",limits:"Total views terakumulasi dapat dipengaruhi umur konten dan distribusi berbayar; format bukan penyebab yang terbukti.",tone:formatComparable?"ok":"brand"};
  const topContentInsight:InsightEntry|undefined=topViews?{title:"Konten terbaik menyumbang "+fmt(totalViews?topViews.views/totalViews*100:0,1)+"% views KPI",summary:shortTitle(topViews.title),context:"Distribusi konten",finding:`Views ${fmt(topViews.views)}; ER ${fmt(topViews.er,2)}%. Rata-rata views semua konten KPI ${fmt(perView)}. ${perView>0?fmt(topViews.views/perView,1)+"× rata-rata views.":""}`,action:"Buat sekuel dengan pertanyaan atau angle baru.",actions:["Buat sekuel dengan angle baru, pertahankan pesan utama.","Uji satu variasi pembuka atau cover tanpa mengubah tema; bandingkan dua versi."],post:postEvidence(topViews),metrics:[metric("Views",fmt(topViews.views)),metric("ER",fmt(topViews.er,2)+"%"),metric("Likes",fmt(topViews.likes)),metric("Share",fmt(topViews.shares))],comparison:[{label:"Konten ini",value:topViews.views,display:fmt(topViews.views)},{label:"Rata-rata KPI",value:perView,display:fmt(perView)}],success:"Views/konten dan ER minimal setara baseline konten asal setelah usia publikasi yang sama.",limits:"Metrik tidak membuktikan hook atau visual tertentu efektif tanpa melihat materi asli.",tone:"ok"}:undefined;
  const engagementInsights:InsightEntry[]=[{title:dipakai.length?(avgER>=TARGET_ER?"ER mencapai target":"ER belum mencapai target"):"Data engagement belum tersedia",summary:dipakai.length?`${fmt(avgER,2)}% vs ${TARGET_ER}% · ${passedER}/${dipakai.length} konten lolos`:"Belum ada konten terukur",context:"Kualitas engagement",finding:engagementFinding,action:engagementAction,metrics:[metric("ER agregat",dipakai.length?fmt(avgER,2)+"%":"—"),metric("Target ER",TARGET_ER+"%"),metric("Konten lolos",fmt(passedER)),metric("Total interaksi",fmt(totalInteraksi))],comparison:dipakai.length?[{label:"ER periode",value:avgER,display:fmt(avgER,2)+"%"},{label:"Target",value:TARGET_ER,display:TARGET_ER+"%"}]:undefined,success:`ER mencapai ${TARGET_ER}% dan proporsi konten yang lolos meningkat.`,tone:avgER>=TARGET_ER?"ok":"warn"},
    ...(topShare?[{title:"Konten teratas untuk dibagikan"+(ig?" atau disimpan":""),summary:fmt(topShare.skor,1)+" interaksi share"+(ig?"+save":"")+" / 1.000 "+dasarKonten(kontenList),context:"Kualitas interaksi",finding:topShare.title,action:"Adaptasi topik menjadi dua konten praktis: satu format tanya-jawab dan satu format contoh penggunaan, dengan CTA share"+(ig?" atau save":"")+".",metrics:[metric("Skor per 1.000",fmt(topShare.skor,1)),metric("Dasar",fmt(topShare.dasar))],post:postEvidence(topShare),success:"Share"+(ig?"+save":"")+" per 1.000 minimal setara baseline konten rujukan; ER tidak turun.",tone:"ok" as const}]:[])];
  const reelsMeasured=dipakai.filter(k=>k.format==="reels_video"&&k.skipRate!==null&&Number.isFinite(k.skipRate));
  const skipAverage=reelsMeasured.length?reelsMeasured.reduce((n,k)=>n+(k.skipRate??0),0)/reelsMeasured.length:null;
  const worstRetention=[...reelsMeasured].sort((a,b)=>(b.skipRate??0)-(a.skipRate??0))[0];
  const retentionInsight:InsightEntry|undefined=worstRetention&&skipAverage!==null&&reelsMeasured.length>=2?{title:"Retensi awal perlu diperbaiki",summary:fmt(worstRetention.skipRate??0,1)+"% skip < 3 detik · rata-rata "+fmt(skipAverage,1)+"%",context:"Retensi Reels",finding:`“${shortTitle(worstRetention.title)}” memiliki skip awal tertinggi dalam ${reelsMeasured.length} Reels dengan data retensi. Selisih terhadap rata-rata ${fmt((worstRetention.skipRate??0)-skipAverage,1)} poin persentase.`,action:"Uji ulang pembuka, bukan seluruh video.",actions:["Buat versi pembuka langsung ke manfaat atau pertanyaan utama pada 3 detik pertama.","Bandingkan dengan versi pembuka yang menampilkan respons/aksi talent sejak awal.","Pertahankan isi dan durasi yang sebanding agar pengujian lebih terarah."],metrics:[metric("Skip < 3 detik",fmt(worstRetention.skipRate??0,1)+"%"),metric("Rata-rata skip",fmt(skipAverage,1)+"%"),metric("Waktu tonton",worstRetention.watchSeconds===null?"—":fmt(worstRetention.watchSeconds,1)+" dtk"),metric("ER",fmt(worstRetention.er,2)+"%")],comparison:[{label:"Konten ini",value:worstRetention.skipRate??0,display:fmt(worstRetention.skipRate??0,1)+"%"},{label:"Rata-rata Reels",value:skipAverage,display:fmt(skipAverage,1)+"%"}],post:postEvidence(worstRetention),success:"Skip awal turun dibanding konten asal dengan ER dan waktu tonton tidak memburuk.",limits:"Analisis ini berdasarkan metrik retensi, belum menonton video. Penyebab spesifik pada visual dan hook belum dapat dipastikan.",tone:"warn"}:undefined;
  const likesInsights:InsightEntry[]=[{title:likesKpi!==null?(likesKpi>=targetLikes?"Target likes tercapai":"Likes masih di bawah target"):"Data likes belum tersedia",summary:likesKpi!==null?`${fmt(likesKpi)} / ${fmt(targetLikes)} likes`:"Belum ada data likes terukur",context:"Likes & Akun",finding:likeNarrative,action:topLikes?"Buat dua variasi video dari topik rujukan dengan hook berbeda.":"Sinkronkan metrik likes video.",metrics:[metric("Likes KPI",likesKpi!==null?fmt(likesKpi):"—"),metric("Target likes",fmt(targetLikes)),metric("Likes/video",avgLikes===null?"—":fmt(avgLikes)),metric("Capaian",likePct===null?"—":fmt(likePct,1)+"%")],comparison:likesKpi!==null?[{label:"Likes KPI",value:likesKpi,display:fmt(likesKpi)},{label:"Target",value:targetLikes,display:fmt(targetLikes)}]:undefined,post:topLikes?postEvidence(topLikes):undefined,success:"Likes per video meningkat tanpa menurunkan ER pada umur tayang sebanding.",tone:likesKpi!==null&&likesKpi>=targetLikes?"ok":"warn"}];
  const overviewInsights=selectedOverviewMetric==="followers"?(ig?followerInsights:likesInsights):selectedOverviewMetric==="engagement"?[...engagementInsights,...(retentionInsight?[retentionInsight]:[])]:[formatInsight,...(topContentInsight?[topContentInsight]:[]),...(selectedOverviewMetric==="konten"&&retentionInsight?[retentionInsight]:[])];
  const bestAge=[...umurData].sort((a,b)=>b.nilai-a.nilai)[0];
  const noPic=dipakai.filter(k=>!k.pic).length;
  const postingInsights:InsightEntry[]=[{title:bestPosting?`Slot ${HARI_SINGKAT[bestPosting.hari]} ${SLOT_JAM[bestPosting.slot]?.label} WIB unggul dalam sampel`:"Jam unggulan belum tersedia",summary:bestPosting?`${fmt(bestPosting.rata)} ${dasarKonten(kontenList)}/konten · ${bestPosting.jumlah} sampel`:"Belum cukup data publikasi",context:"Tim & Jam Tayang",finding:bestPosting?`Slot ini memiliki rata-rata ${dasarKonten(kontenList)} tertinggi dalam data KPI saat ini.`:"Belum ada data waktu tayang.",action:bestPosting?`Jadwalkan 2 konten uji di slot ${HARI_SINGKAT[bestPosting.hari]} ${SLOT_JAM[bestPosting.slot]?.label} dan 2 pada slot lain dengan tema/format setara.`:"Catat waktu publikasi aktual sebelum uji jadwal.",metrics:bestPosting?[metric("Rata-rata "+dasarKonten(kontenList),fmt(bestPosting.rata)),metric("Jumlah sampel",fmt(bestPosting.jumlah))]:undefined,success:"Rata-rata reach/views dan ER lebih baik pada slot uji dengan umur publikasi sebanding.",limits:"Slot dengan sampel kecil tidak membuktikan jam terbaik.",tone:"brand"},...(noPic?[{title:fmt(noPic)+" konten belum punya PIC",summary:"Kontribusi anggota belum dapat dibandingkan lengkap",context:"Atribusi tim",finding:`${noPic} dari ${dipakai.length} konten KPI tidak memiliki PIC.`,action:"Hubungkan publikasi tersebut dengan PIC di kalender konten sebelum briefing; gunakan metrik per konten untuk pembagian kerja.",metrics:[metric("Tanpa PIC",fmt(noPic)),metric("Konten KPI",fmt(dipakai.length))],success:"Seluruh konten yang dinilai memiliki PIC terverifikasi.",tone:"warn" as const}]:[])];
  const audienceInsights:InsightEntry[]=[{title:bestAge?`Audiens terbesar berusia ${bestAge.label}`:"Demografi belum tersinkron",summary:bestAge?bestAge.teks+" dari snapshot usia/gender":"Belum ada data usia",context:"Audiens & Hashtag",finding:bestAge?`Snapshot ${tgl(umurGender.tanggal)}; kelompok ${bestAge.label} paling besar. ${daftarNegara.length?"Negara teratas: "+daftarNegara[0].label+".":""}`:"Data belum tersedia.",action:bestAge?"Uji konten English for Career dan English for daily conversation sebagai dua angle pembanding; pilih yang menghasilkan share dan ER lebih baik.":"Sinkronkan snapshot audiens sebelum menetapkan segmentasi.",metrics:bestAge?[metric("Usia terbesar",bestAge.label),metric("Proporsi",bestAge.teks),metric("Snapshot",tgl(umurGender.tanggal))]:undefined,comparison:umurData.map(m=>({label:m.label,value:m.nilai,display:m.teks})),success:"ER dan share per 1.000 views pada angle uji meningkat.",limits:"Demografi snapshot akun bukan bukti demografi penonton setiap konten atau konversi hashtag.",tone:"brand"}];
  const pendingInbox=inbox.filter(i=>i.reply_status!=="replied").length;
  const interactionInsights:InsightEntry[]=[...engagementInsights,...(inbox.length?[{title:pendingInbox?fmt(pendingInbox)+" interaksi inbox belum dibalas":"Semua interaksi inbox tercatat dibalas",summary:`${inbox.length-pendingInbox}/${inbox.length} berstatus dibalas`,context:"Inbox",finding:"Status berdasarkan daftar inbox yang tersinkron; tidak membuktikan durasi respons.",action:"Prioritaskan pesan tertua yang belum dibalas dan pertanyaan terkait program; tetapkan PIC serta periksa timestamp respons sebelum menilai SLA.",metrics:[metric("Tercatat",fmt(inbox.length)),metric("Dibalas",fmt(inbox.length-pendingInbox)),metric("Pending",fmt(pendingInbox))],success:"Pending berkurang dan waktu respons terukur sesuai target SLA.",limits:"Daftar inbox dibatasi cakupan sinkronisasi; bukan seluruh pesan akun.",tone:pendingInbox?"warn" as const:"ok" as const}]:[])];
  // Narrative summaries connect measured evidence, implications, and a practical next step.
  const followerNarrative=r.totalMasuk!==null&&r.totalKeluar!==null
    ? `Akun memperoleh ${fmt(r.totalMasuk)} followers baru, tetapi ${fmt(r.totalKeluar)} akun berhenti mengikuti${lossRatio!==null?` — setara ${fmt(lossRatio,1)}% dari jumlah gain`:""}. ${netKnown!==null?`Pertumbuhan bersih ${plus(netKnown)}.`:""} ${lossRatio!==null&&lossRatio>=50?"Akuisisi belum sepenuhnya diimbangi retensi; kemungkinan konten kurang konsisten dengan ekspektasi sebagian audiens.":"Pertahankan akuisisi sambil memantau retensi."}${peakLoss?` Loss tertinggi terjadi pada ${tgl(peakLoss.date)} (${fmt(peakLoss.lost??0)} akun).`:""} ${lossRatio!==null&&lossRatio>=50?"Uji seri edukasi konsisten selama satu minggu dan ukur rasio loss/gain; data belum membuktikan alasan orang unfollow.":"Uji CTA follow yang menonjolkan manfaat seri konten dan bandingkan hasilnya."}`
    : netKnown!==null?`Pertumbuhan bersih tercatat ${plus(netKnown)} followers, tetapi data gain dan loss belum lengkap. Retensi belum dapat dinilai secara terpisah; lengkapi data sebelum menyimpulkan alasan pertumbuhan.`:"Data pertumbuhan followers belum tersedia untuk periode ini. Belum ada dasar untuk menilai akuisisi maupun retensi akun.";
  const formatNarrative=formatComparable&&formatWin&&formatRunner&&formatDelta!==null
    ? `Dari ${dipakai.length} konten KPI, ${formatWin.nama} menghasilkan rata-rata ${fmt(formatWin.rataViews)} views/konten, ${fmt(formatDelta,1)}% lebih tinggi dari ${formatRunner.nama} (${fmt(formatRunner.rataViews)}). Ini menunjukkan peluang distribusi yang lebih efisien, bukan bukti bahwa formatnya sendiri menjadi penyebab. Uji dua publikasi tambahan dari format unggulan dengan tema dan waktu tayang setara, sambil menjaga ER.`
    : topViews?`Sebanyak ${dipakai.length} konten KPI menghasilkan ${fmt(totalViews)} views. “${shortTitle(topViews.title)}” menyumbang ${fmt(totalViews?topViews.views/totalViews*100:0,1)}% dari views tersebut. Ketergantungan pada konten unggulan dapat dikurangi dengan menguji dua sekuel atau variasi pembuka dari topik yang sama.`:"Belum ada konten terukur untuk menyimpulkan efektivitas distribusi.";
  const contentNarrative=dipakai.length?`${dipakai.length} konten masuk perhitungan KPI dan ${reportRows.length} publikasi tercatat dalam report periode. ${formatComparable&&formatWin&&formatDelta!==null?`${formatWin.nama} unggul ${fmt(formatDelta,1)}% views per konten, sehingga volume produksi sebaiknya dipertimbangkan bersama efisiensinya.`:topViews?`Konten terbaik menyumbang ${fmt(totalViews?topViews.views/totalViews*100:0,1)}% views KPI; produksi belum cukup dinilai dari jumlah saja.`:"Belum cukup pembanding efektivitas format."} ${retentionInsight&&skipAverage!==null?`Rata-rata skip awal Reels terukur ${fmt(skipAverage,1)}%; prioritaskan pengujian pembuka sebelum menambah volume.`:"Uji variasi konten unggulan dengan kualitas interaksi sebagai tolok ukur."}`:"Belum ada konten KPI terukur; efektivitas produksi belum bisa disimpulkan.";
  const engagementNarrative=dipakai.length?`ER periode mencapai ${fmt(avgER,2)}%, ${avgER>=TARGET_ER?"memenuhi":"belum memenuhi"} target ${TARGET_ER}%, dengan ${passedER} dari ${dipakai.length} konten lolos. ${passedER<=dipakai.length/2?"Artinya interaksi yang kuat belum merata ke mayoritas konten.":"Sebagian besar konten sudah memenuhi ambang, tetapi konsistensi tetap perlu dijaga."} ${topShare?`Konten “${shortTitle(topShare.title)}” mencatat ${fmt(topShare.skor,1)} share${ig?"+save":""} per 1.000 ${dasarKonten(kontenList)}; jadikan topiknya referensi seri praktis dengan CTA yang relevan.`:"Uji satu variasi hook dan CTA dari konten dengan ER tertinggi, lalu bandingkan pada umur tayang setara."}`:"Belum ada metrik interaksi yang cukup untuk menilai engagement.";
  const postingNarrative=bestPosting?`Publikasi pada ${HARI_SINGKAT[bestPosting.hari]} pukul ${SLOT_JAM[bestPosting.slot]?.label} WIB mencatat rata-rata ${fmt(bestPosting.rata)} ${dasarKonten(kontenList)} per konten dari ${bestPosting.jumlah} sampel. Slot tersebut layak diuji, tetapi jumlah sampel dan format konten dapat memengaruhi hasilnya. ${noPic?`Sebanyak ${noPic} konten belum memiliki PIC; atribusi kinerja anggota belum lengkap. `:""}Jadwalkan dua konten pada slot unggulan dan dua pada slot pembanding dengan format setara.`:"Belum ada data waktu publikasi yang memadai untuk menentukan slot tayang unggulan.";
  const audienceNarrative=bestAge?`Snapshot ${tgl(umurGender.tanggal)} menunjukkan kelompok usia ${bestAge.label} paling dominan (${bestAge.teks})${daftarNegara.length?`, dengan ${daftarNegara[0].label} sebagai negara teratas`:""}. Ini membuka peluang menguji topik yang relevan dengan kelompok tersebut, bukan menyimpulkan minat mereka secara langsung. Bandingkan dua angle: English for Career dan percakapan sehari-hari, menggunakan ER serta share per 1.000 views sebagai indikator.`:"Snapshot demografi belum tersedia. Segmentasi dan minat audiens belum bisa disimpulkan dari data yang ada.";
  const inboxNarrative=`${engagementNarrative}${inbox.length?` Pada inbox tersinkron, ${pendingInbox} dari ${inbox.length} interaksi belum berstatus dibalas${pendingInbox?"; utamakan pertanyaan program dan pesan tertua.":"; waktu respons masih perlu diperiksa sebelum menilai SLA."}`:" Data inbox belum tersedia pada sinkronisasi ini."}`;
  const overviewNarrative=selectedOverviewMetric==="followers"?(ig?followerNarrative:likeNarrative):selectedOverviewMetric==="engagement"?engagementNarrative:selectedOverviewMetric==="konten"?contentNarrative:formatNarrative;

  if(deepView&&deepInsightAccess){
    const section=activeTab==="follower"?{items:ig?followerInsights:likesInsights,label:ig?"Followers & Akun":"Likes & Akun"}:activeTab==="tim"?{items:postingInsights,label:"Tim & Jam Tayang"}:activeTab==="audiens"?{items:audienceInsights,label:"Audiens & Hashtag"}:activeTab==="inbox"?{items:interactionInsights,label:"Interaksi & Inbox"}:{items:overviewInsights,label:({reach:"Views & Reach",followers:ig?"Followers":"Likes",engagement:"Engagement",konten:"Konten",interaksi:"Interaksi"} as const)[selectedOverviewMetric]};
    return <AppShell role={me.role} teamSlug={team?.slug} activeHref={ig?"/performa-clean?platform=instagram":"/performa-clean?platform=tiktok"} initialTheme={theme}><div className="performa-v3 min-w-0 w-full"><DeepInsightPage items={section.items} period={periodLabel} scope={(ig?"Instagram":"TikTok")+" · "+section.label} onBack={()=>navigateInsight(false)} request={deepInsightEnabled?(facts)=>runDeepInsight(facts,{platform:ig?"instagram":"tiktok",section:section.label,period:periodLabel}):undefined} usageHref={me.role==="super_admin"?"/preview-dashboard/ai-usage":undefined} renderPost={renderInsightPost}/></div></AppShell>;
  }

  return (
    <AppShell role={me.role} teamSlug={team?.slug} activeHref={ig ? "/performa-clean?platform=instagram" : "/performa-clean?platform=tiktok"} initialTheme={theme}>
    <div className="performa-v3 space-y-3 min-w-0 w-full pb-3">
      {/* =========================================================================
          1. HEADER & CONTROLS
          ========================================================================= */}
      <PageHeader title={ig ? "Performa Instagram" : "Performa TikTok"} indicator={<PreviewIndicator>{canEditMetrics ? "OPERASIONAL" : "PRATINJAU · BACA SAJA"}</PreviewIndicator>} action={<div className="flex flex-wrap items-center justify-end gap-2">
        <Select value={selectedPeriodId || undefined} onValueChange={switchPeriod}>
          <SelectTrigger aria-label="Pilih periode" className="w-full sm:w-[200px]"><SelectValue placeholder="Pilih periode" /></SelectTrigger>
          <SelectContent>{periods.map(p=><SelectItem key={p.id} value={p.id}>{formatDate(p.start_date)} – {formatDate(p.end_date, {day:"numeric",month:"short"})}</SelectItem>)}</SelectContent>
        </Select>
        {ig && (me.role === "super_admin" || (me.role === "leader" && team?.slug === "sosmed")) && <AmbilDataButton />}
        {canEditMetrics && <Button variant="secondary" size="sm" onClick={() => setManageOpen(true)}>Kelola metrik</Button>}
        {kpiMsg && <span role="status" className="text-xs text-[var(--s3-muted)]">{kpiMsg}</span>}
        {canEditMetrics && <MetricsManager open={manageOpen} onOpenChange={setManageOpen} items={platformItems} metricsMap={metricsMap} onSaved={() => startTransition(() => router.refresh())} />}
      </div>} />



      {/* =========================================================================
          2. SUB-PAGE NAVIGATION TABS
          ========================================================================= */}
      <div className="border-b border-line">
        <nav className="grid grid-cols-2 gap-1 pb-1 md:flex md:overflow-x-auto" aria-label="Tabs">
          {[
            { id: "overview", label: "Ringkasan Utama" },
            { id: "konten", label: `${ig ? "Konten & Reels" : "Konten & Video"} (${dipakai.length})` },
            { id: "follower", label: ig?"Followers & Akun":"Likes & Akun" },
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
                  "s3-focus rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer max-md:text-center md:whitespace-nowrap",
                  active
                    ? "bg-[var(--s3-soft)] text-[var(--s3-action-text)]"
                    : "text-muted hover:bg-[var(--s3-nested)] hover:text-main"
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
        <div className="space-y-3">
          <div className="grid min-w-0 items-stretch gap-3">
            <div className="social-overview-metrics grid min-w-0 grid-cols-3 gap-2 md:gap-3 xl:grid-cols-6" title={previous?"Perubahan dibanding periode sebelumnya":undefined}>
              {(() => {
                const followerNow=ig?(r.totalBersih??(followerPeriode.length?netGrowth:null)):likesKpi;
                const cells:{key:string;chart:"reach"|"followers"|"engagement"|"konten"|"interaksi"|null;label:string;value:string;now:number|null;prev:number|null|undefined;pp?:boolean;Icon:typeof Eye;sub?:string}[]=[
                  {key:"views",chart:"reach",label:"Views KPI",value:fmt(totalViews),now:totalViews,prev:previous?.views,Icon:Eye,sub:ig?`Grafis ${avgViews(grafisKpi)} · Reels ${avgViews(reelsKpi)}`:`Rata-rata ${avgViews(dipakai)} / video`},
                  ig?{key:"reach",chart:"reach",label:"Reach",value:reportVal(reportReach),now:measuredRows.length?reportReach:null,prev:previous?.reach,Icon:Globe}
                    :{key:"comments",chart:"interaksi",label:"Komentar",value:reportVal(reportComments),now:measuredRows.length?reportComments:null,prev:previous?.comments,Icon:MessageCircle},
                  {key:"followers",chart:"followers",label:ig?"Followers":"Likes KPI",value:ig?plus(followerNow):followerNow===null?"—":fmt(followerNow),now:followerNow,prev:previous?.followers,Icon:ig?Users:Heart},
                  {key:"er",chart:"engagement",label:"Engagement",value:fmt(avgER,2)+"%",now:avgER,prev:previous?.er,pp:true,Icon:Flame},
                  {key:"konten",chart:"konten",label:"Konten",value:fmt(dipakai.length),now:dipakai.length,prev:previous?.konten,Icon:Film},
                  {key:"interaksi",chart:"interaksi",label:"Interaksi",value:reportVal(reportInteractions),now:measuredRows.length?reportInteractions:null,prev:previous?.interaksi,Icon:UserCheck,sub:measuredRows.length?`${ig?"Like":"Likes"} ${fmt(reportLikes)} · Komen ${fmt(reportComments)}`:undefined},
                ];
                return cells.map(c=>{
                  const diff=c.now!==null&&c.prev!==null&&c.prev!==undefined?c.now-c.prev:null;
                  const pct=diff!==null&&!c.pp&&c.prev?diff/Math.abs(c.prev)*100:null;
                  const tone=diff===null||diff===0?"text-[var(--s3-muted)]":diff>0?"text-[var(--s3-ok)]":"text-[var(--s3-bad)]";
                  const Arrow=diff!==null&&diff<0?TrendingDown:TrendingUp;
                  const active=c.key!=="reach"&&!!c.chart&&selectedOverviewMetric===c.chart;
                  return <button key={c.key} type="button" aria-pressed={active} onClick={()=>c.chart&&setSelectedOverviewMetric(c.chart)}
                    className={clsx("s3-surface s3-focus flex min-w-0 cursor-pointer flex-col gap-1 px-2.5 py-2 text-left md:px-4 md:py-3 transition-colors hover:!bg-[var(--s3-soft)]",active&&"!border-[var(--s3-brand)] !bg-[var(--s3-soft)]")}>
                    <span className="flex items-start justify-between gap-2">
                      <span className="min-w-0 truncate text-[11px] font-semibold text-[var(--s3-text)] md:text-[13px]">{c.label}</span>
                      <span aria-hidden className="hidden size-7 shrink-0 md:grid place-items-center rounded-lg bg-[var(--s3-soft)] text-[var(--s3-action-text)]"><c.Icon className="size-4"/></span>
                    </span>
                    <strong className={clsx("s3-tnum block text-[18px] font-bold leading-none tracking-tight md:text-[26px]",active&&"text-[var(--s3-action-text)]")}>{c.value}</strong>
                    {diff!==null?<span className={clsx("s3-tnum flex flex-wrap items-center gap-x-1 text-[11px] font-semibold md:text-[12.5px]",tone)}>{diff>0?"+":diff<0?"−":""}{c.pp?fmt(Math.abs(diff),2)+" pp":fmt(Math.abs(diff))}{diff!==0&&<Arrow className="size-3.5" aria-hidden/>}{pct!==null&&<span>({diff>0?"+":diff<0?"−":""}{fmt(Math.abs(pct),0)}%)</span>}</span>
                      :<span className="truncate text-[11px] text-[var(--s3-muted)] md:text-[12px]">{c.sub??"vs periode lalu belum ada"}</span>}
                  </button>;
                });
              })()}
            </div>
            <Card className="min-w-0 space-y-1.5 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[16px] font-bold">Tren {selectedOverviewMetric==="reach"?(hari.some(h=>h.views!==null)?(ig?"Views & Reach akun":"Views akun"):"Views konten KPI menurut tanggal terbit"):selectedOverviewMetric==="followers"?(ig?"Followers":"Likes video KPI menurut tanggal terbit"):selectedOverviewMetric==="engagement"?"Engagement Rate":selectedOverviewMetric==="interaksi"?"Interaksi konten":"Konten Terbit"}</h3>
                <Button variant="ghost" size="sm" onClick={()=>setDetailGrafik(true)}>Buka detail <ArrowRight className="size-3.5"/></Button>
              </div>
              {selectedOverviewMetric==="reach"&&(hari.some(h=>h.views!==null)?<GrafikWaktu label="Tren views dan reach harian akun" x={x} judulTitik={xLengkap} tinggi={240} tampilTabel={false} seri={[{nama:"Views",warna:"var(--s3-brand)",jenis:"garis",nilai:kol(hari,"views")},...(ig?[{nama:"Reach",warna:"var(--s3-social-purple)",jenis:"garis" as const,nilai:kol(hari,"reach")}]:[])]}/>:<GrafikWaktu label="Views konten KPI menurut tanggal publikasi, bukan views akun harian" x={hariKonten.map(h=>tgl(h.date))} judulTitik={hariKonten.map(h=>hariTgl(h.date))} tinggi={240} tampilTabel={false} seri={[{nama:"Views konten KPI",warna:"var(--s3-brand)",jenis:"garis",nilai:hariKonten.map(h=>{const ks=dipakai.filter(k=>tanggalWib(k.publishAt)===h.date);return ks.length?ks.reduce((n,k)=>n+k.views,0):null;})}]}/> )}
              {selectedOverviewMetric==="followers"&&ig&&<GrafikWaktu label="Gain dan Loss followers per tanggal; Net tersedia pada tooltip" tooltipOnly={["Net"]} x={x} judulTitik={xLengkap} tinggi={240} tampilTabel={false} seri={[
                {nama:"Gain",warna:"var(--s3-brand)",jenis:"garis",nilai:kol(hari,"gained"),format:n=>plus(n)},
                {nama:"Loss",warna:"var(--s3-bad)",jenis:"garis",nilai:kol(hari,"lost"),format:n=>n===0?"0":"−"+fmt(Math.abs(n))},
                {nama:"Net",warna:"var(--s3-ok)",jenis:"garis",nilai:kol(hari,"net"),format:n=>plus(n)}
              ]}/>}
              {selectedOverviewMetric==="followers"&&!ig&&<GrafikWaktu label="Likes tersimpan dari video KPI menurut tanggal publikasi" x={likeDates.map(tgl)} judulTitik={likeDates.map(hariTgl)} tinggi={240} tampilTabel={false} seri={[{nama:"Likes",warna:"var(--s3-brand)",jenis:"garis",nilai:likesSeries}]}/>}
              {selectedOverviewMetric==="engagement"&&<GrafikWaktu label="Rata-rata ER konten menurut tanggal terbit" x={hariKonten.map(h=>tgl(h.date))} judulTitik={hariKonten.map(h=>hariTgl(h.date))} tinggi={240} tampilTabel={false} target={{nilai:TARGET_ER,label:`Target ER ${TARGET_ER}%`}} seri={[{nama:"ER",warna:"var(--s3-brand)",jenis:"garis",nilai:hariKonten.map(h=>rataRata(dipakai.filter(k=>tanggalWib(k.publishAt)===h.date).map(k=>k.er))),format:n=>fmt(n,2)+"%"}]}/>}
              {selectedOverviewMetric==="interaksi"&&<GrafikWaktu label="Interaksi konten menurut tanggal terbit" x={hariKonten.map(h=>tgl(h.date))} judulTitik={hariKonten.map(h=>hariTgl(h.date))} tinggi={240} tampilTabel={false} seri={([["Likes","likes","var(--s3-brand)"],["Komentar","comments","var(--s3-output-3)"],["Share","shares","var(--s3-social-purple)"],...(ig?[["Save","saves","var(--s3-warn-fill)"],["Repost","reposts","var(--s3-ok)"]]:[])] as [string,"likes"|"comments"|"shares"|"saves"|"reposts",string][]).map(([nama,key,warna])=>({nama,warna,jenis:"garis" as const,nilai:hariKonten.map(h=>{const ks=dipakai.filter(k=>tanggalWib(k.publishAt)===h.date);const vals=ks.flatMap(k=>k[key]==null?[]:[k[key] as number]);return vals.length?vals.reduce((n,v)=>n+v,0):null;})}))}/>}
              {selectedOverviewMetric==="konten"&&<GrafikWaktu label="Jumlah konten terbit per hari" x={hariKonten.map(h=>tgl(h.date))} judulTitik={hariKonten.map(h=>hariTgl(h.date))} tinggi={240} tampilTabel={false} seri={[{nama:"Konten terbit",warna:"var(--s3-brand)",jenis:"garis",nilai:kol(hariKonten,"posts")}]}/>}
            </Card>
          </div>
          <InsightList deepInsightPreview={deepInsightAccess} onDeepInsight={()=>navigateInsight(true)} key={selectedOverviewMetric} items={overviewInsights} period={periodLabel} narrative={overviewNarrative}/>
          <div className="grid min-w-0 gap-3 lg:grid-cols-2">
            <Card className="space-y-2 p-3"><h3 className="text-[16px] font-bold">Content efficiency</h3>{rankedFormats.map((f,i)=><div key={f.format} className="space-y-1"><div className="flex justify-between gap-2 text-[12px]"><span>{f.nama} · {f.jumlah} konten</span><strong className="s3-tnum">{fmt(f.rataViews)} / konten</strong></div><div className="h-2 rounded-full bg-[var(--s3-nested)]"><div className="h-2 rounded-full" style={{width:`${formatWin?.rataViews?f.rataViews/formatWin.rataViews*100:0}%`,background:i===0?"var(--s3-brand)":"var(--s3-social-purple)"}}/></div></div>)}{!rankedFormats.length&&<p className="text-xs text-muted">Belum ada data.</p>}</Card>
            <Card className="space-y-2 p-3"><h3 className="text-[16px] font-bold" title={ig?(targetFollower>0?(followerBaseline?"Target otomatis · +10% YoY":"Target manual dari KPI Leader Sosmed"):"Target followers belum ditetapkan"):undefined}>Target performance</h3>{[{label:ig?"Followers":"Likes",actual:fmt(capaianKpi)+" / "+(targetKpi>0?fmt(targetKpi):"—"),pct:rawTargetPct},{label:"Engagement",actual:fmt(avgER,2)+"% / "+TARGET_ER+"%",pct:avgER/TARGET_ER*100}].map(t=><div key={t.label} className="space-y-1"><div className="flex justify-between gap-2 text-[12px]"><span>{t.label}</span><strong className="s3-tnum">{t.actual} · <span style={{color:(t.pct??0)>=100?"var(--s3-ok)":"var(--s3-warn)"}}>{t.pct===null?"—":fmt(t.pct,1)+"%"}</span></strong></div><div className="h-2 rounded-full bg-[var(--s3-nested)]"><div className="h-2 rounded-full" style={{width:`${Math.min(100,Math.max(0,t.pct??0))}%`,background:(t.pct??0)>=100?"var(--s3-ok)":"var(--s3-warn)"}}/></div></div>)}</Card>
          </div>
          <Card className="min-w-0 space-y-2 p-3">
            <div className="flex items-center justify-between gap-2"><h3 className="text-[16px] font-bold">Konten sedang naik</h3><span className="text-[11px] text-[var(--s3-muted)]">Semua postingan, termasuk yang lama</span></div>
            {kontenNaik.length===0?<p className="text-xs text-[var(--s3-muted)]">Belum ada kenaikan terdeteksi. Riwayat harian baru mulai terkumpul 10 Des 2026, jadi perbandingan muncul setelah minimal 2 hari data.</p>:
            <div className="divide-y divide-[var(--s3-border)]">
              {kontenNaik.map(k=><div key={k.postKey} className="flex min-w-0 items-center gap-2 py-1.5">
                <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium" title={k.judul}>{k.judul}</span><span className="block text-[11px] text-[var(--s3-muted)]">{k.terbit?`Terbit ${formatDate(k.terbit,{day:"numeric",month:"short",year:"numeric"})}`:"Tanggal terbit tidak diketahui"}{k.umurHari!==null?` · ${k.umurHari} hari lalu`:""}</span></span>
                {k.bangkit&&<span className="shrink-0 rounded-full bg-[var(--s3-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--s3-ok)]">Bangkit · coba ulang</span>}
                <div className="shrink-0 text-right"><strong className="s3-tnum block text-[13px] font-semibold text-[var(--s3-ok)]">+{fmt(k.selisih)}</strong><span className="text-[10px] text-[var(--s3-muted)]">views / {k.hari} hari · {fmt(Math.round(k.perHari))}/hari</span></div>
                {k.url&&<ContentSourceLink url={k.url} compact/>}
              </div>)}
            </div>}
          </Card>
          <div className="grid min-w-0 items-stretch gap-3 lg:grid-cols-[minmax(210px,1fr)_minmax(0,2fr)]">
            <Card className="min-w-0 space-y-2 p-3">
              <h3 className="text-[16px] font-bold">Content Opportunities</h3>
              {topViews&&<div className="flex min-w-0 items-center gap-2 rounded-xl bg-[var(--s3-nested)] pr-2"><button type="button" onClick={()=>{setFocusedContent(topViews.id);switchTab("konten");}} className="s3-focus flex flex-1 min-w-0 items-start gap-2 rounded-xl bg-[var(--s3-nested)] p-2 text-left hover:bg-[var(--s3-soft)]">
                <ContentThumb src={topViews.thumb??null} fallbackSrc={baris.find(b=>b.id===topViews.id)?.fallbackThumb} title={topViews.title} reels={topViews.format==="reels_video"}/>
                <span className="min-w-0 flex-1 space-y-0.5"><span className="block text-[10px] font-semibold text-[var(--s3-ok)]">Scale</span><strong className="block truncate text-[12px]" title={topViews.title}>{topViews.title}</strong><span className="block text-[11px] text-muted">{fmt(topViews.views)} views · ER {fmt(topViews.er,2)}%</span><span className="block text-[11px]">Buat 1 sekuel + 1 variasi hook</span></span><ChevronRight className="size-4 shrink-0 self-center"/>
              </button><ContentSourceLink url={postEvidence(topViews).url} compact/></div>}
              {topShare&&<div className="flex min-w-0 items-center gap-2 rounded-xl bg-[var(--s3-nested)] pr-2"><button type="button" onClick={()=>{setFocusedContent(topShare.id);switchTab("konten");}} className="s3-focus flex flex-1 min-w-0 items-start gap-2 rounded-xl bg-[var(--s3-nested)] p-2 text-left hover:bg-[var(--s3-soft)]">
                <ContentThumb src={topShare.thumb??null} fallbackSrc={baris.find(b=>b.id===topShare.id)?.fallbackThumb} title={topShare.title} reels={topShare.format==="reels_video"}/>
                <span className="min-w-0 flex-1 space-y-0.5"><span className="block text-[10px] font-semibold text-[var(--s3-action-text)]">Improve</span><strong className="block truncate text-[12px]" title={topShare.title}>{topShare.title}</strong><span className="block text-[11px] text-muted">{fmt(topShare.skor,1)} share+save / 1.000 {dasarKonten(kontenList)}</span><span className="block text-[11px]">Adaptasi jadi seri materi praktis</span></span><ChevronRight className="size-4 shrink-0 self-center"/>
              </button><ContentSourceLink url={postEvidence(topShare).url} compact/></div>}
              {!topViews&&!topShare&&<p className="text-xs text-muted">Belum ada data konten.</p>}
            </Card>
            <Card className="min-w-0 p-3 sm:p-4">
              <div className="flex items-center justify-between gap-2 pb-1"><h3 className="text-[16px] font-bold">Top Content</h3><Button variant="ghost" size="sm" onClick={()=>{setFocusedContent(null);switchTab("konten");}}>Semua konten <ArrowRight className="size-3.5"/></Button></div>
              <div className="divide-y divide-[var(--s3-border)]">
                {[...urutTerbit].sort((a,b)=>b.views-a.views).slice(0,3).map(item=><div key={item.id} className="flex min-w-0 items-center gap-2"><button type="button" title={item.title} onClick={()=>{setFocusedContent(item.id);switchTab("konten");window.scrollTo({top:0,behavior:"smooth"});}} className="s3-focus flex flex-1 min-w-0 items-center gap-2 rounded-md py-2 text-left hover:bg-[var(--s3-soft)]">
                  <ContentThumb src={item.thumb??null} fallbackSrc={baris.find(b=>b.id===item.id)?.fallbackThumb} title={item.title} reels={item.format==="reels_video"}/>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{item.title}</span>
                  <div className="shrink-0 text-right"><strong className="s3-tnum block text-[13px] font-semibold">{fmt(item.views)}</strong><span className="text-[10px] text-[var(--s3-muted)]">Views</span></div>
                  <div className="w-[52px] shrink-0 text-right"><strong className="s3-tnum block text-[13px] font-semibold" style={{color:item.er>=TARGET_ER?"var(--s3-ok)":"var(--s3-text)"}}>{fmt(item.er,1)}%</strong><span className="text-[10px] text-[var(--s3-muted)]">ER</span></div>
                </button><ContentSourceLink url={postEvidence(item).url} compact/></div>)}
                {!dipakai.length&&<p className="py-4 text-center text-xs text-[var(--s3-muted)]">Belum ada konten dengan metrik views.</p>}
              </div>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "konten" && (
        <div className="space-y-3">
          <Card className="min-w-0 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-[16px] font-bold">Report performance konten</h3><span className="text-[11px] text-[var(--s3-muted)]">{measuredRows.length}/{reportRows.length} konten punya metrik · termasuk di luar KPI · Repost {repostValues.length}/{reportRows.length}</span></div>
            <div className={clsx("grid grid-cols-2 gap-y-2 sm:grid-cols-4",ig?"xl:grid-cols-10":"xl:grid-cols-8")}>{reportMetrics.map((m,i)=><div key={m.label} className={clsx("min-w-0 px-2 py-1 text-center",i%2===1&&"border-l border-[var(--s3-border)]",i>0&&"xl:border-l xl:border-[var(--s3-border)]")}><span className="block text-[11px] text-[var(--s3-muted)]">{m.label}</span><strong className="s3-tnum block text-[19px] font-semibold leading-tight">{m.value}</strong></div>)}</div>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 border-t border-[var(--s3-border)] pt-2 text-[11px] text-muted"><span>Rata-rata views KPI</span>{ig?<><span>Grafis + Carousel <strong className="s3-tnum text-[var(--s3-text)]">{avgViews(grafisKpi)}</strong> · {grafisKpi.length} konten</span><span>Reels <strong className="s3-tnum text-[var(--s3-text)]">{avgViews(reelsKpi)}</strong> · {reelsKpi.length} konten</span></>:<span>Video <strong className="s3-tnum text-[var(--s3-text)]">{avgViews(dipakai)}</strong> · {dipakai.length} konten</span>}</div>
            {retentionMetrics.some(m=>m.coverage>0)?<div className="border-t border-[var(--s3-border)] pt-2">
              <span className="text-[12px] font-semibold" title="Rata-rata per video terukur, termasuk di luar KPI. Retention Rate memerlukan durasi video; Completion Rate memerlukan data penonton sampai akhir.">Video retention</span>
              <div className={clsx("mt-1 grid grid-cols-2 gap-y-2",ig?"sm:grid-cols-3":"sm:grid-cols-4")}>{retentionMetrics.map((m,i)=><div key={m.label} className={clsx("min-w-0 px-2 py-1 text-center",i>0&&"sm:border-l sm:border-[var(--s3-border)]")}><span className="block text-[11px] text-muted">{m.label}</span><strong className="s3-tnum block text-[19px] font-semibold leading-tight">{m.value}</strong><span className="block text-[10px] text-muted">{m.coverage}/{retentionRows.length} video</span></div>)}</div>
            </div>:<p className="border-t border-[var(--s3-border)] pt-2 text-[12px] text-muted"><span className="font-semibold text-[var(--s3-text)]">Video retention</span> · belum tersedia dari sinkronisasi (0/{retentionRows.length} video)</p>}
            <details className="text-[11px] text-[var(--s3-muted)]"><summary className="s3-focus cursor-pointer select-none font-semibold text-[var(--s3-action-text)]">Cara hitung</summary><p className="mt-1">Akumulasi metrik tersimpan untuk konten terbit dalam periode, bukan aktivitas akun per hari. ER agregat: total interaksi dibagi {reportReach>0?"reach":"views"} (termasuk repost Instagram yang tersedia; jika belum tersedia, ER hanya mencakup interaksi terukur). Konten tanpa metrik tidak dihitung dalam total; jumlah cakupan ditampilkan di atas.</p></details>
          </Card>


          {/* DAFTAR KONTEN LENGKAP DENGAN AKSI ASLI */}
          <div className="min-w-0">
            <DaftarKonten
              judul="All Content"
              baris={reportRows}
              onDetail={setFocusedContent}
              kolom={ig ? KOLOM_IG : KOLOM_TIKTOK}
              aksi={(b) => {
                return (
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    <Button size="sm" variant="ghost" onClick={()=>setFocusedContent(b.id)}>Detail</Button>
                    {canEditMetrics && !b.dikecualikan && b.kpiEligible===false && isVirtualItem(b.id) && postInfo[b.id] && (
                      <Button size="sm" variant="primary" onClick={() => setLinkPost({ rowId: b.id, postId: postInfo[b.id].postId, title: b.title, url: b.url, publishAt: b.publishAt })}>Hubungkan ke Kalender</Button>
                    )}
                    {canKecualikan && postInfo[b.id] && (
                      <Button size="sm" variant="secondary" disabled={kpiBusy === b.id} onClick={() => void toggleKecualikan(b.id)}>{postInfo[b.id].kecualikan ? "Sertakan KPI" : "Kecualikan KPI"}</Button>
                    )}
                  </div>
                );
              }}
              kosong="Belum ada konten pada periode ini."
            />
          </div>
          {canEditMetrics && <HubungkanKalenderDialog post={linkPost} items={items} platform={ig ? "instagram" : "tiktok"} memberName={memberName} onClose={() => setLinkPost(null)} onLinked={() => { setLinkPost(null); startTransition(() => router.refresh()); }} />}
          <Dialog open={Boolean(selectedContent)} onOpenChange={open=>{if(!open)setFocusedContent(null);}}>
            <DialogContent open={Boolean(selectedContent)} title="Content Performance" description={periodLabel} size="xl" className="performa-v3">
              {selectedContent&&<ContentDetail row={selectedContent} item={platformItems.find(it=>it.id===selectedContent.id)} metric={metricsMap.get(selectedContent.id)} info={postInfo[selectedContent.id]} peers={dipakai} ig={ig} period={periodLabel}/>}
            </DialogContent>
          </Dialog>
        </div>
      )}

      {/* =========================================================================
          TAB 3: FOLLOWERS & AKUN (Grafik Asli: Masuk/Keluar, Target, Story vs Follower)
          ========================================================================= */}
      {activeTab === "follower" && (
        <div className="space-y-3">
          {/* AI Section Insight Banner (Gambar 7) */}
          <InsightList deepInsightPreview={deepInsightAccess} onDeepInsight={()=>navigateInsight(true)} items={ig?followerInsights:likesInsights} period={periodLabel} narrative={ig?followerNarrative:likeNarrative}/>

          {ig&&<>
          {/* Metrik ringkas dengan Target Tracking (Gambar 6) */}
          <div className="social-stat-strip grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-1">
            <StatCardTarget
              label="Followers bersih"
              value={plus(r.totalBersih)}
              subtext={r.totalBersih !== null && r.hariBersih ? `${plus(r.totalBersih / r.hariBersih, 1)} / hari` : undefined}
              pctTarget={ig&&rawTargetPct!==null?Math.round(rawTargetPct*10)/10:null}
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
            judul="Followers Gain, Loss & Net"
            keterangan="Hover atau tap tanggal untuk melihat gain, loss, dan net."
            aksi={
              <>
                <Pil nilai={atau(r.totalMasuk)} nama="Masuk" warna="var(--color-kobalt)" />
                <Pil nilai={atau(r.totalKeluar)} nama="Keluar" warna="#f43f5e" />
                <Pil nilai={plus(r.totalMasuk !== null && r.totalKeluar !== null ? r.totalMasuk - r.totalKeluar : null)} nama="Bersih" warna="var(--color-hijau)" />
              </>
            }
          >
            <GrafikWaktu
              label="Grafik garis followers masuk dan keluar per hari; Net tersedia pada tooltip"
              tooltipOnly={["Net"]}
              x={x}
              judulTitik={xLengkap}
              tinggi={320}
              seri={[
                { nama: "Gain", warna: "var(--s3-brand)", jenis: "garis", nilai: kol(hari, "gained"), format:n=>plus(n) },
                { nama: "Loss", warna: "var(--s3-bad)", jenis: "garis", nilai: kol(hari, "lost"), format:n=>n===0?"0":"−"+fmt(Math.abs(n)) },
                { nama: "Net", warna: "var(--s3-ok)", jenis: "garis", nilai: kol(hari, "net"), format:n=>plus(n) },
              ]}
              kosong="Data masuk dan keluar harian belum tersedia untuk periode ini."
            />
          </Kartu>

          {/* Compact comparison: keep both growth charts in a single row on desktop. */}
          <div className="grid min-w-0 items-stretch gap-3 lg:grid-cols-2">
            {ig && targetFollower>0 ? <TargetFollower followers={followers} platform={platform} periode={{ start: selectedPeriod?.start_date ?? "", end: selectedPeriod?.end_date ?? "" }} target={targetFollower} /> : null}
            <Kartu judul="Total followers (Growth)" keterangan="Perkembangan total followers harian.">
              <GrafikWaktu label="Grafik total followers per hari" x={x} judulTitik={xLengkap} dariNol={false}
                seri={[{ nama: "Total followers", warna: "var(--s3-brand)", jenis: "garis", nilai: kol(hari, "followers") }]}/>
            </Kartu>
          </div>

          </>}
          {!ig&&<>
            <div className="social-stat-strip grid grid-cols-2 gap-1 lg:grid-cols-4">
              <StatCardTarget label="Likes KPI" value={likesKpi!==null?fmt(likesKpi):"—"} pctTarget={likePct!==null?Math.round(likePct*10)/10:null} targetLabel="Target periode"/>
              <StatCardTarget label="Likes per video" value={avgLikes===null?"—":fmt(avgLikes,1)}/>
              <StatCardTarget label="Rata-rata views per video" value={avgViews(dipakai)}/>
              <StatCardTarget label="Video KPI" value={fmt(dipakai.length)}/>
            </div>
            <div className="grid min-w-0 items-start gap-3 lg:grid-cols-2">
              <TargetLikes rentang={rentangLikes} target={targetLikes} tercapai={likesTercapai} keterangan={keteranganLikes}/>
              <Kartu judul="Likes per tanggal publikasi" keterangan="Metrik tersimpan pada video KPI, bukan likes akun harian."><GrafikWaktu label="Likes video KPI per tanggal publikasi" x={likeDates.map(tgl)} judulTitik={likeDates.map(hariTgl)} tinggi={240} seri={[{nama:"Likes",warna:"var(--s3-brand)",jenis:"garis",nilai:likesSeries}]}/></Kartu>
            </div>
          </>}
          <div className={clsx("grid min-w-0 items-start gap-3",ig&&"lg:grid-cols-2")}>
            {ig&&<Kartu judul="Story terupload per hari" keterangan="Jumlah Story dari sinkronisasi akun · WIB.">
              <GrafikWaktu label="Jumlah story per hari" x={x} judulTitik={xLengkap} tinggi={210}
                seri={[{nama:"Story",warna:"var(--s3-brand)",jenis:"batang",nilai:kol(hari,"stories")}]}
                target={{nilai:TARGET_STORY,label:"Target story harian"}} kosong="Data jumlah Story belum tersedia."/>
            </Kartu>}
            <Kartu judul="Konten terupload per hari & jam" keterangan="Jumlah publikasi termasuk di luar KPI · dikelompokkan menurut jam WIB.">
              <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">{uploadSlots.map((slot,i)=><span key={slot.label} className="flex items-center gap-1.5"><span className="size-2 rounded-sm" style={{background:uploadColors[i]}}/>{slot.label}</span>)}</div>
              {uploadDates.length&&uploadEntries.length ? <div className="max-h-[210px] overflow-auto rounded-lg border border-[var(--s3-border)]">
                <table className="w-full min-w-[330px] text-[11px] s3-tnum"><thead className="sticky top-0 z-10 bg-[var(--s3-nested)]"><tr><th className="px-2 py-1.5 text-left font-medium">Tanggal</th>{uploadSlots.map(slot=><th key={slot.label} className="px-1 py-1.5 text-center font-medium">{slot.label}</th>)}<th className="px-2 py-1.5 text-center">Total</th></tr></thead><tbody>{uploadDates.map(date=>{const row=uploadCounts.get(date)??[0,0,0,0,0];return <tr key={date} className="border-t border-[var(--s3-border)]"><th className="whitespace-nowrap px-2 py-1 text-left font-medium">{tgl(date)}</th>{row.map((count,i)=><td key={i} className="px-1 py-1 text-center"><span className="block rounded py-1" title={date+" · "+uploadSlots[i].label+" WIB · "+count+" konten"} style={count?{background:uploadColors[i],color:"#101820",fontWeight:600}:undefined}>{count||"–"}</span></td>)}<td className="px-2 py-1 text-center font-semibold">{row.reduce((n,c)=>n+c,0)}</td></tr>})}</tbody></table>
              </div>:<p className="py-6 text-center text-xs text-muted">Belum ada publikasi tercatat pada periode ini.</p>}
              <p className="mt-2 text-[10px] text-muted">Tanda – berarti tidak ada konten tercatat di slot tersebut, bukan data jam aktif audiens.</p>
            </Kartu>
          </div>

          {/* Tabel Angka Harian Akun */}
          <Kartu judul="Angka harian" keterangan="Terbaru di atas. Tanda – berarti datanya belum ada.">
            <div className="overflow-x-auto rounded-2xl border border-line">
              <table className="s3-stack w-full min-w-[520px] text-sm tabular-nums">
                <thead className="bg-sunken text-xs text-muted">
                  <tr>
                    {["Tanggal", ...(ig?["Total", "Masuk", "Keluar", "Bersih", `Story (min ${TARGET_STORY})`]:["Likes video KPI"]), "Konten", "Views akun", ...(ig?["Reach akun"]:[]), "Akun berinteraksi"].map((h, i) => (
                      <th key={h} scope="col" className={`px-3 py-2.5 font-semibold ${i ? "text-right" : "text-left"}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(semuaHari ? [...hari].reverse() : [...hari].reverse().slice(0, 7)).map((h) => (
                    <tr key={h.date} className="border-t border-line">
                      <th scope="row" className="whitespace-nowrap px-3 py-2.5 text-left font-bold text-main">{hariTgl(h.date)}</th>
                      {ig?<><td className="px-3 py-2.5 text-right font-bold text-main">{atau(h.followers)}</td>
                      <td className="px-3 py-2.5 text-right font-bold" style={{ color: "var(--color-kobalt)" }}>{atau(h.gained)}</td>
                      <td className="px-3 py-2.5 text-right font-bold" style={{ color: "#f43f5e" }}>{atau(h.lost)}</td>
                      <td className="px-3 py-2.5 text-right font-semibold text-main">{plus(h.net)}</td></>:<td className="px-3 py-2.5 text-right font-semibold">{atau(likesAt(h.date))}</td>}
                      {ig && (
                        <td className="px-3 py-2.5 text-right font-bold" style={{ color: h.stories === null || h.date >= today ? "var(--muted)" : h.stories >= TARGET_STORY ? "var(--color-hijau)" : "#f43f5e" }}>
                          {h.stories === null ? "–" : `${h.date >= today ? "" : h.stories >= TARGET_STORY ? "✓ " : "✗ "}${h.stories}`}
                        </td>
                      )}
                      <td className="px-3 py-2.5 text-right font-semibold text-main">{h.posts}</td><td className="px-3 py-2.5 text-right">{atau(h.views)}</td>{ig&&<td className="px-3 py-2.5 text-right">{atau(h.reach)}</td>}<td className="px-3 py-2.5 text-right">{atau(h.engaged)}</td>
                    </tr>
                  ))}
                  {!hari.length && (
                    <tr><td colSpan={ig ? 10 : 5} className="px-3 py-8 text-left text-muted">Belum ada data.</td></tr>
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
        <div className="space-y-3">
          {/* AI Section Insight Banner (Gambar 7) */}
          <InsightList deepInsightPreview={deepInsightAccess} onDeepInsight={()=>navigateInsight(true)} items={postingInsights} period={periodLabel} narrative={postingNarrative}/>

          <CapaianPic konten={kontenList} />
          <WaktuPosting konten={kontenList} />
        </div>
      )}

      {/* =========================================================================
          TAB 5: AUDIENS & HASHTAG (Gender Donat, Umur Bar, Negara Bar, Hashtag Table)
          ========================================================================= */}
      {activeTab === "audiens" && (
        <div className="space-y-3">
          {/* AI Section Insight Banner (Gambar 7) */}
          <InsightList deepInsightPreview={deepInsightAccess} onDeepInsight={()=>navigateInsight(true)} items={audienceInsights} period={periodLabel} narrative={audienceNarrative}/>

          <div className="grid grid-cols-1 items-start xl:grid-cols-2 gap-3">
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
                          <th key={h} scope="col" className={`px-3 py-2 font-semibold ${i ? "text-right" : "text-left"}`}>{h}</th>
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
        <div className="space-y-3">
          {/* AI Section Insight Banner (Gambar 7) */}
          <InsightList deepInsightPreview={deepInsightAccess} onDeepInsight={()=>navigateInsight(true)} items={interactionInsights} period={periodLabel} narrative={inboxNarrative}/>

          {/* Komposisi Interaksi */}
          <Kartu judul="Komposisi interaksi" keterangan="Bagian tiap jenis interaksi dari seluruh konten.">
            <div className="flex h-5 gap-0.5 overflow-hidden rounded-full border border-line bg-sunken" aria-hidden>
              <div style={{ width: `${totalInteraksi ? (totalLikes / totalInteraksi) * 100 : 0}%`, background: "var(--s3-brand)" }} />
              <div style={{ width: `${totalInteraksi ? (totalComments / totalInteraksi) * 100 : 0}%`, background: "var(--s3-social-purple)" }} />
              <div style={{ width: `${totalInteraksi ? (totalShares / totalInteraksi) * 100 : 0}%`, background: "var(--s3-warn)" }} />
              <div style={{ width: `${totalInteraksi ? (totalSaves / totalInteraksi) * 100 : 0}%`, background: "var(--s3-ok)" }} />
              {ig && totalReposts!==null && <div style={{ width: `${totalInteraksi ? (totalReposts / totalInteraksi) * 100 : 0}%`, background: "var(--s3-output-3)" }} />}
            </div>
            <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
              {[
                { nama: "Like", nilai: totalLikes, warna: "var(--s3-brand)", Ikon: Heart },
                { nama: "Komentar", nilai: totalComments, warna: "var(--s3-social-purple)", Ikon: MessageCircle },
                { nama: "Share", nilai: totalShares, warna: "var(--s3-warn)", Ikon: Share2 },
                { nama: "Save", nilai: totalSaves, warna: "var(--s3-ok)", Ikon: Bookmark },
              ].map(({ nama, nilai, warna, Ikon }) => {
                const pct = totalInteraksi ? (nilai / totalInteraksi) * 100 : 0;
                return (
                  <li key={nama} className="flex items-center gap-2.5 rounded-2xl border border-line bg-sunken p-3">
                    <Ikon className="size-5 shrink-0" style={{ color: warna }} aria-hidden />
                    <div>
                      <div className="text-xs font-bold text-muted">{nama}</div>
                      <div className="font-semibold text-main tabular-nums">
                        {angka(nilai)} <span className="font-semibold text-muted text-xs">({angka(pct, 1)}%)</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl border border-line bg-sunken p-3"><div><div className="text-xs font-bold text-muted">Repost</div><div className="text-xs text-muted">{ig?`Meta Graph API · ${kpiRepostValues.length}/${dipakai.length} konten KPI · termasuk total interaksi dan ER`:'Tidak tersedia dari API TikTok'}</div></div><strong className="font-semibold tabular-nums">{totalReposts===null?'—':angka(totalReposts)}</strong></div>
          </Kartu>

          {/* Like & Komen/Share/Save per Hari Terbit */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            <Kartu judul="Like per hari terbit" keterangan="Dijumlah menurut tanggal konten terbit.">
              <GrafikWaktu
                label="Grafik like menurut tanggal terbit"
                x={hariKonten.map((h) => tgl(h.date))}
                seri={[{ nama: "Like", warna: "var(--s3-brand)", jenis: "garis", nilai: kol(hariKonten, "likes"), label: "atas" }]}
              />
            </Kartu>

            <Kartu judul="Komentar, share, dan save per hari terbit" keterangan="Dipisah dari like supaya angkanya terbaca.">
              <GrafikWaktu
                label="Grafik komentar, share, dan save menurut tanggal terbit"
                x={hariKonten.map((h) => tgl(h.date))}
                seri={[
                  { nama: "Komentar", warna: "var(--s3-social-purple)", jenis: "garis", nilai: kol(hariKonten, "comments") },
                  { nama: "Share", warna: "var(--s3-warn)", jenis: "garis", nilai: kol(hariKonten, "shares") },
                  ...(ig ? [{ nama: "Save", warna: "var(--s3-ok)", jenis: "garis" as const, nilai: kol(hariKonten, "saves") }] : []),
                ]}
              />
            </Kartu>
          </div>

          {/* Inbox List */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted pb-1">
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

      <DetailGrafik open={detailGrafik} onClose={()=>setDetailGrafik(false)} metric={selectedOverviewMetric as MetrikGrafik} platform={platform} daily={daily} followers={followers} konten={kontenDetail} today={today} awalPeriode={selectedPeriod?.start_date??null} akhirPeriode={selectedPeriod?.end_date??null}/>
    </div>
    </AppShell>
  );
}
