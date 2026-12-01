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
  Zap,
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
import type { PostInfo } from "@/lib/social-posts";
import type { InboxItem } from "@/app/(app)/performa-clean/page.tsx";
import { BatangBaris, Donat, GrafikWaktu, angka, ringkas, type Seri } from "./charts";
import {
  CapaianPic,
  TargetFollower,
  TargetLikes,
  WaktuPosting,
} from "./additional";
import { Angka, Kartu, Pil } from "./ui";
import { DaftarKonten, KOLOM_IG, KOLOM_TIKTOK, ContentThumb, type BarisKonten } from "./content-list";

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

type InsightEntry={title:string;summary:string;context:string;finding:string;action:string;metrics?:{label:string;value:string;status?:"positif"|"perhatian"|"netral"}[];tone?:"ok"|"warn"|"bad"|"brand"};
function InsightList({items}:{items:InsightEntry[]}) {
  const [selected,setSelected]=useState<number|null>(null);
  const item=selected===null?undefined:items[selected];
  const tones={ok:"var(--s3-ok)",warn:"var(--s3-warn)",bad:"var(--s3-bad)",brand:"var(--s3-brand)"};
  return <>
    <Card className="min-w-0 self-start space-y-2 p-3">
      <div className="flex items-center gap-2"><Zap className="size-5 shrink-0 text-[var(--s3-action-text)]"/><h3 className="text-[16px] font-bold">Insight</h3></div>
      {items.map((it,i)=><button key={i} type="button" onClick={()=>setSelected(i)} className="s3-focus flex w-full min-w-0 items-center gap-2.5 rounded-xl bg-[var(--s3-nested)] px-3 py-2.5 text-left hover:bg-[var(--s3-soft)]"><span className="size-2 shrink-0 rounded-full" style={{background:tones[it.tone??"brand"]}}/><span className="min-w-0 flex-1"><strong className="block text-[13px] font-semibold leading-snug">{it.title}</strong><span className="mt-0.5 block text-[11px] leading-snug text-[var(--s3-muted)]">{it.summary}</span></span><ChevronRight className="size-4 shrink-0"/></button>)}
    </Card>
    <Dialog open={!!item} onOpenChange={open=>{if(!open)setSelected(null);}}>
      <DialogContent open={!!item} title={item?.title??"Insight"} description="Insight performa" size="xl">
        {item&&<div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--s3-border)] pb-3"><span className="rounded-md bg-[var(--s3-soft)] px-2 py-1 text-[11px] font-semibold text-[var(--s3-action-text)]">{item.context}</span><span className="text-[11px] text-muted">Analisis berbasis data & aturan · belum AI</span></div>
          <div className="rounded-xl bg-[var(--s3-nested)] p-4"><h4 className="text-[11px] font-semibold uppercase text-muted">Ringkasan analisis</h4><p className="mt-2 text-[14px] font-semibold">{item.summary}</p><p className="mt-1 text-[13px] leading-relaxed text-muted">{item.finding}</p></div>
          {!!item.metrics?.length&&<div className="space-y-2"><h4 className="text-[15px] font-semibold">Metrik pendukung</h4><div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{item.metrics.map(m=><div key={m.label} className="rounded-xl bg-[var(--s3-nested)] p-3"><span className="text-[11px] text-muted">{m.label}</span><strong className="s3-tnum block text-[21px] font-semibold" style={{color:m.status==="positif"?"var(--s3-ok)":m.status==="perhatian"?"var(--s3-warn)":"var(--s3-text)"}}>{m.value}</strong></div>)}</div></div>}
          <div className="space-y-2"><h4 className="text-[15px] font-semibold">Rekomendasi aksi</h4><p className="text-[13px] leading-relaxed">{item.action}</p></div>
        </div>}
      </DialogContent>
    </Dialog>
  </>;
}
function AiSectionInsight({badge,judul,kenapa,rekomendasi,metrikKunci}:{badge:string;judul:string;kenapa:string;rekomendasi:string;metrikKunci?:InsightEntry["metrics"]}){
  return <InsightList items={[{title:judul,summary:metrikKunci?.slice(0,2).map(m=>m.label+": "+m.value).join(" · ")??"Temuan dan rekomendasi",context:badge,finding:kenapa,action:rekomendasi,metrics:metrikKunci,tone:metrikKunci?.some(m=>m.status==="perhatian")?"warn":"brand"}]}/>;
}

export function PerformaPreview({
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
  theme,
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
  theme: "light" | "dark";
}) {
  const [focusedContent, setFocusedContent] = useState<string | null>(null);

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
          thumb: postInfo[item.id]?.thumb || item.thumbnail_url || null,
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
        pillar: item.pillar,
        talent: item.talent || null,
        publicationStatus: item.content_status ? CONTENT_LABEL[item.content_status] : null,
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

  async function toggleKecualikan(_itemId: string) { setMsg("Pratinjau UI — pengecualian KPI tidak disimpan."); }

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
        thumb: postInfo[item.id]?.thumb || item.thumbnail_url || null,
        fallbackThumb: item.thumbnail_url || null,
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
    router.push(`/preview-dashboard/social-v3?${params.toString()}`);
  }

  function switchPeriod(pId: string) {
    setSelectedPeriodId(pId);
    const params = new URLSearchParams(window.location.search);
    params.set("p", pId);
    router.push(`/preview-dashboard/social-v3?${params.toString()}`);
  }

  function switchTab(t: string) {
    setActiveTab(t);
    const params = new URLSearchParams(window.location.search);
    params.set("tab", t);
    window.history.replaceState(null, "", `/preview-dashboard/social-v3?${params.toString()}`);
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

  async function saveMetric() { setModalItem(null); setMsg("Pratinjau UI — metrik tidak disimpan."); }
  async function saveFollower() { setShowFollowerModal(false); setMsg("Pratinjau UI — follower tidak disimpan."); }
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
  const sumReport = (key:"views"|"reach"|"likes"|"comments"|"shares"|"saves") => measuredRows.reduce((n,b)=>n+(b.m?.[key]??0),0);
  const reportViews=sumReport("views"), reportReach=sumReport("reach"), reportLikes=sumReport("likes"), reportComments=sumReport("comments"), reportShares=sumReport("shares"), reportSaves=sumReport("saves");
  const reportInteractions=reportLikes+reportComments+reportShares+reportSaves;
  const reportBase=reportReach>0?reportReach:reportViews;
  const reportER=reportBase>0?reportInteractions/reportBase*100:null;
  const reportVal=(n:number)=>measuredRows.length?fmt(n):"—";
  const reportMetrics=[
    {label:"Views",value:reportVal(reportViews)}, ...(ig?[{label:"Reach",value:reportVal(reportReach)}]:[]),
    {label:"Likes",value:reportVal(reportLikes)},{label:"Komentar",value:reportVal(reportComments)},
    {label:"Share",value:reportVal(reportShares)},...(ig?[{label:"Save",value:reportVal(reportSaves)}]:[]),
    {label:"Interaksi",value:reportVal(reportInteractions)},{label:"ER",value:reportER===null?"—":fmt(reportER,2)+"%"},{label:"Konten",value:fmt(reportRows.length)}
  ];
  const rankedFormats=[...formatBreakdown].sort((a,b)=>b.rataViews-a.rataViews);
  const formatWin=rankedFormats[0], formatRunner=rankedFormats[1];
  const formatDelta=formatWin&&formatRunner&&formatRunner.rataViews>0?(formatWin.rataViews/formatRunner.rataViews-1)*100:null;
  const formatComparable=Boolean(formatWin&&formatRunner&&formatWin.jumlah>=2&&formatRunner.jumlah>=2&&formatDelta!==null);
  const topViews=[...dipakai].sort((a,b)=>b.views-a.views)[0];
  const topER=[...dipakai].filter(k=>Number.isFinite(k.er)).sort((a,b)=>b.er-a.er)[0];
  const topShare=bagikanPer1000(kontenList).find(k=>k.skor>0);
  const shortTitle=(v:string)=>v.length>75?v.slice(0,72)+"…":v;
  const passedER=dipakai.filter(k=>k.er>=TARGET_ER).length;
  const peakLoss=[...hari].filter(h=>h.lost!==null).sort((a,b)=>(b.lost??0)-(a.lost??0))[0];
  const peakGain=[...hari].filter(h=>h.gained!==null).sort((a,b)=>(b.gained??0)-(a.gained??0))[0];
  const lossRatio=r.totalMasuk!==null&&r.totalMasuk>0&&r.totalKeluar!==null?r.totalKeluar/r.totalMasuk*100:null;
  const rawTargetPct=targetKpi>0?capaianKpi/targetKpi*100:null;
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

  return (
    <AppShell role={me.role} teamSlug={team?.slug} activeHref={ig ? "/performa-clean?platform=instagram" : "/performa-clean?platform=tiktok"} initialTheme={theme}>
    <div className="performa-v3 space-y-3 min-w-0 w-full pb-3">
      {/* =========================================================================
          1. HEADER & CONTROLS
          ========================================================================= */}
      <PageHeader title={ig ? "Performa Instagram" : "Performa TikTok"} indicator={<PreviewIndicator>PRATINJAU · BACA SAJA</PreviewIndicator>} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Select value={selectedPeriodId || undefined} onValueChange={switchPeriod}>
          <SelectTrigger aria-label="Pilih periode" className="w-full sm:w-[230px]"><SelectValue placeholder="Pilih periode" /></SelectTrigger>
          <SelectContent>{periods.map(p=><SelectItem key={p.id} value={p.id}>{formatDate(p.start_date)} – {formatDate(p.end_date, {day:"numeric",month:"short"})}</SelectItem>)}</SelectContent>
        </Select>
        <Button variant="secondary" size="sm" asChild><Link href={`/performa/${platform}`}>Mode Klasik</Link></Button>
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
        <nav className="flex gap-1 overflow-x-auto pb-1" aria-label="Tabs">
          {[
            { id: "overview", label: "Ringkasan Utama" },
            { id: "konten", label: `${ig ? "Konten & Reels" : "Konten & Video"} (${dipakai.length})` },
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
                  "s3-focus rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap",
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
          <div className="grid min-w-0 items-stretch gap-3 lg:grid-cols-[minmax(145px,0.9fr)_minmax(0,3.4fr)]">
            <div className="grid min-w-0 grid-cols-2 gap-2 lg:grid-cols-1 lg:grid-rows-4">
              {[
                {id:"reach" as const,label:"Views KPI",value:fmt(totalViews),Icon:Eye},
                {id:"followers" as const,label:"Followers",value:plus(r.totalBersih??(followerPeriode.length?netGrowth:null)),Icon:Users},
                {id:"engagement" as const,label:"Engagement",value:fmt(avgER,2)+"%",Icon:Flame},
                {id:"konten" as const,label:"Konten",value:fmt(dipakai.length),Icon:Film},
              ].map(m=><button key={m.id} type="button" aria-pressed={selectedOverviewMetric===m.id} onClick={()=>setSelectedOverviewMetric(m.id)} className={clsx("s3-surface s3-focus flex min-w-0 flex-col justify-center gap-1.5 px-3 py-2 text-left transition-colors hover:!bg-[var(--s3-soft)]",selectedOverviewMetric===m.id&&"!border-[var(--s3-brand)] !bg-[var(--s3-soft)]")}>
                <span className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--s3-muted)]"><m.Icon className="size-3.5 shrink-0"/>{m.label}</span>
                <strong className={clsx("s3-tnum text-[clamp(19px,2.2vw,28px)] font-semibold leading-none tracking-tight",selectedOverviewMetric===m.id&&"text-[var(--s3-action-text)]")}>{m.value}</strong>
              </button>)}
            </div>
            <Card className="min-w-0 space-y-1.5 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[16px] font-bold">Tren {selectedOverviewMetric==="reach"?(hari.some(h=>h.views!==null)?(ig?"Views & Reach akun":"Views akun"):"Views konten KPI menurut tanggal terbit"):selectedOverviewMetric==="followers"?"Followers":selectedOverviewMetric==="engagement"?"Engagement Rate":"Konten Terbit"}</h3>
                <Button variant="ghost" size="sm" onClick={()=>switchTab(selectedOverviewMetric==="followers"?"follower":"konten")}>Buka detail <ArrowRight className="size-3.5"/></Button>
              </div>
              {selectedOverviewMetric==="reach"&&(hari.some(h=>h.views!==null)?<GrafikWaktu label="Tren views dan reach harian akun" x={x} judulTitik={xLengkap} tinggi={240} tampilTabel={false} seri={[{nama:"Views",warna:"var(--s3-brand)",jenis:"garis",nilai:kol(hari,"views")},...(ig?[{nama:"Reach",warna:"var(--s3-social-purple)",jenis:"garis" as const,nilai:kol(hari,"reach")}]:[])]}/>:<GrafikWaktu label="Views konten KPI menurut tanggal publikasi, bukan views akun harian" x={hariKonten.map(h=>tgl(h.date))} judulTitik={hariKonten.map(h=>hariTgl(h.date))} tinggi={240} tampilTabel={false} seri={[{nama:"Views konten KPI",warna:"var(--s3-brand)",jenis:"garis",nilai:hariKonten.map(h=>{const ks=dipakai.filter(k=>tanggalWib(k.publishAt)===h.date);return ks.length?ks.reduce((n,k)=>n+k.views,0):null;})}]}/> )}
              {selectedOverviewMetric==="followers"&&<GrafikWaktu label="Gain dan Loss followers per tanggal; Net tersedia pada tooltip" tooltipOnly={["Net"]} x={x} judulTitik={xLengkap} tinggi={240} tampilTabel={false} seri={[
                {nama:"Gain",warna:"var(--s3-brand)",jenis:"garis",nilai:kol(hari,"gained"),format:n=>plus(n)},
                {nama:"Loss",warna:"var(--s3-bad)",jenis:"garis",nilai:kol(hari,"lost"),format:n=>n===0?"0":"−"+fmt(Math.abs(n))},
                {nama:"Net",warna:"var(--s3-ok)",jenis:"garis",nilai:kol(hari,"net"),format:n=>plus(n)}
              ]}/>}
              {selectedOverviewMetric==="engagement"&&<GrafikWaktu label="Rata-rata ER konten menurut tanggal terbit" x={hariKonten.map(h=>tgl(h.date))} judulTitik={hariKonten.map(h=>hariTgl(h.date))} tinggi={240} tampilTabel={false} target={{nilai:TARGET_ER,label:`Target ER ${TARGET_ER}%`}} seri={[{nama:"ER",warna:"var(--s3-brand)",jenis:"garis",nilai:hariKonten.map(h=>rataRata(dipakai.filter(k=>tanggalWib(k.publishAt)===h.date).map(k=>k.er))),format:n=>fmt(n,2)+"%"}]}/>}
              {selectedOverviewMetric==="konten"&&<GrafikWaktu label="Jumlah konten terbit per hari" x={hariKonten.map(h=>tgl(h.date))} judulTitik={hariKonten.map(h=>hariTgl(h.date))} tinggi={240} tampilTabel={false} seri={[{nama:"Konten terbit",warna:"var(--s3-brand)",jenis:"garis",nilai:kol(hariKonten,"posts")}]}/>}
            </Card>
          </div>
          <InsightList key={selectedOverviewMetric} items={[
            {title:metricInsight.title,summary:selectedOverviewMetric==="followers"?(r.totalBersih==null&&!followerPeriode.length?"Data followers belum tersedia":`Net ${plus(r.totalBersih??netGrowth)} · Gain ${atau(r.totalMasuk)} · Loss ${atau(r.totalKeluar)}`):selectedOverviewMetric==="engagement"?`${passedER}/${dipakai.length} konten mencapai target ER`:formatWin?`${formatWin.nama} · ${fmt(formatWin.rataViews)} views/konten`:"Belum ada metrik konten",context:"Ringkasan · KPI",finding:metricInsight.finding,action:metricInsight.action,tone:selectedOverviewMetric==="engagement"&&avgER<TARGET_ER?"warn":"brand",metrics:[{label:"Views KPI",value:fmt(totalViews)},{label:"ER KPI",value:fmt(avgER,2)+"%"},{label:"Konten KPI",value:fmt(dipakai.length)}]},
            ...(selectedOverviewMetric==="followers"&&peakLoss?[{title:"Loss tertinggi",summary:`${tgl(peakLoss.date)} · ${fmt(peakLoss.lost??0)} followers`,context:"Followers",finding:followerFinding,action:followerAction,tone:"warn" as const}]:selectedOverviewMetric==="engagement"&&topShare?[{title:"Konten paling layak dibagikan",summary:`${fmt(topShare.skor,1)} share+save / 1.000 ${dasarKonten(kontenList)}`,context:"Engagement",finding:topShare.title,action:engagementAction,tone:"ok" as const}]:selectedOverviewMetric!=="followers"&&topViews?[{title:"Peluang konten terbaik",summary:`${fmt(topViews.views)} views · ER ${fmt(topViews.er,2)}%`,context:"Konten KPI",finding:topViews.title,action:"Buat satu sekuel dan satu variasi hook; bandingkan views/konten dan ER dengan konten asal.",tone:"ok" as const}]:[]),
            ...(selectedOverviewMetric==="reach"||selectedOverviewMetric==="konten"?[{title:"Perbandingan format",summary:formatComparable&&formatDelta!==null?`${fmt(formatDelta,1)}% selisih rata-rata views/konten`:"Sampel pembanding terbatas",context:"Efisiensi konten",finding:formatFinding,action:formatAction,tone:"brand" as const}]:[])
          ]}/>
          <Card className="min-w-0 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-[16px] font-bold">Report performance konten</h3><span className="text-[11px] text-[var(--s3-muted)]">{measuredRows.length}/{reportRows.length} konten punya metrik · termasuk di luar KPI</span></div>
            <div className={clsx("grid grid-cols-2 gap-y-2 sm:grid-cols-4",ig?"xl:grid-cols-9":"xl:grid-cols-7")}>{reportMetrics.map((m,i)=><div key={m.label} className={clsx("min-w-0 px-2 py-1 text-center",i%2===1&&"border-l border-[var(--s3-border)]",i>0&&"xl:border-l xl:border-[var(--s3-border)]")}><span className="block text-[11px] text-[var(--s3-muted)]">{m.label}</span><strong className="s3-tnum block text-[19px] font-semibold leading-tight">{m.value}</strong></div>)}</div>
            <p className="text-[10px] text-[var(--s3-muted)]">Akumulasi metrik tersimpan untuk konten terbit dalam periode, bukan aktivitas akun per hari. ER agregat: total interaksi dibagi {reportReach>0?"reach":"views"} (sesuai rumus existing). Konten tanpa metrik tidak dihitung dalam total; jumlah cakupan ditampilkan di atas.</p>
          </Card>
          <div className="grid min-w-0 gap-3 lg:grid-cols-2">
            <Card className="space-y-2 p-3"><h3 className="text-[16px] font-bold">Content efficiency</h3>{rankedFormats.map((f,i)=><div key={f.format} className="space-y-1"><div className="flex justify-between gap-2 text-[12px]"><span>{f.nama} · {f.jumlah} konten</span><strong className="s3-tnum">{fmt(f.rataViews)} / konten</strong></div><div className="h-2 rounded-full bg-[var(--s3-nested)]"><div className="h-2 rounded-full" style={{width:`${formatWin?.rataViews?f.rataViews/formatWin.rataViews*100:0}%`,background:i===0?"var(--s3-brand)":"var(--s3-social-purple)"}}/></div></div>)}{!rankedFormats.length&&<p className="text-xs text-muted">Belum ada data.</p>}</Card>
            <Card className="space-y-2 p-3"><h3 className="text-[16px] font-bold">Target performance</h3>{[{label:ig?"Followers":"Likes",actual:fmt(capaianKpi)+" / "+fmt(targetKpi),pct:rawTargetPct},{label:"Engagement",actual:fmt(avgER,2)+"% / "+TARGET_ER+"%",pct:avgER/TARGET_ER*100}].map(t=><div key={t.label} className="space-y-1"><div className="flex justify-between gap-2 text-[12px]"><span>{t.label}</span><strong className="s3-tnum">{t.actual} · <span style={{color:(t.pct??0)>=100?"var(--s3-ok)":"var(--s3-warn)"}}>{t.pct===null?"—":fmt(t.pct,1)+"%"}</span></strong></div><div className="h-2 rounded-full bg-[var(--s3-nested)]"><div className="h-2 rounded-full" style={{width:`${Math.min(100,Math.max(0,t.pct??0))}%`,background:(t.pct??0)>=100?"var(--s3-ok)":"var(--s3-warn)"}}/></div></div>)}</Card>
          </div>
          <div className="grid min-w-0 items-stretch gap-3 lg:grid-cols-[minmax(210px,1fr)_minmax(0,2fr)]">
            <Card className="min-w-0 space-y-2 p-3">
              <h3 className="text-[16px] font-bold">Content Opportunities</h3>
              {topViews&&<button type="button" onClick={()=>{setFocusedContent(topViews.id);switchTab("konten");}} className="s3-focus flex w-full min-w-0 items-start gap-2 rounded-xl bg-[var(--s3-nested)] p-2 text-left hover:bg-[var(--s3-soft)]">
                <ContentThumb src={topViews.thumb??null} fallbackSrc={baris.find(b=>b.id===topViews.id)?.fallbackThumb} title={topViews.title} reels={topViews.format==="reels_video"}/>
                <span className="min-w-0 flex-1 space-y-0.5"><span className="block text-[10px] font-semibold text-[var(--s3-ok)]">Scale</span><strong className="block truncate text-[12px]" title={topViews.title}>{topViews.title}</strong><span className="block text-[11px] text-muted">{fmt(topViews.views)} views · ER {fmt(topViews.er,2)}%</span><span className="block text-[11px]">Buat 1 sekuel + 1 variasi hook</span></span><ChevronRight className="size-4 shrink-0 self-center"/>
              </button>}
              {topShare&&<button type="button" onClick={()=>{setFocusedContent(topShare.id);switchTab("konten");}} className="s3-focus flex w-full min-w-0 items-start gap-2 rounded-xl bg-[var(--s3-nested)] p-2 text-left hover:bg-[var(--s3-soft)]">
                <ContentThumb src={topShare.thumb??null} fallbackSrc={baris.find(b=>b.id===topShare.id)?.fallbackThumb} title={topShare.title} reels={topShare.format==="reels_video"}/>
                <span className="min-w-0 flex-1 space-y-0.5"><span className="block text-[10px] font-semibold text-[var(--s3-action-text)]">Improve</span><strong className="block truncate text-[12px]" title={topShare.title}>{topShare.title}</strong><span className="block text-[11px] text-muted">{fmt(topShare.skor,1)} share+save / 1.000 {dasarKonten(kontenList)}</span><span className="block text-[11px]">Adaptasi jadi seri materi praktis</span></span><ChevronRight className="size-4 shrink-0 self-center"/>
              </button>}
              {!topViews&&!topShare&&<p className="text-xs text-muted">Belum ada data konten.</p>}
            </Card>
            <Card className="min-w-0 p-3 sm:p-4">
              <div className="flex items-center justify-between gap-2 pb-1"><h3 className="text-[16px] font-bold">Top Content</h3><Button variant="ghost" size="sm" onClick={()=>{setFocusedContent(null);switchTab("konten");}}>Semua konten <ArrowRight className="size-3.5"/></Button></div>
              <div className="divide-y divide-[var(--s3-border)]">
                {[...urutTerbit].sort((a,b)=>b.views-a.views).slice(0,3).map((item,i)=><button key={item.id} type="button" title={item.title} onClick={()=>{setFocusedContent(item.id);switchTab("konten");window.scrollTo({top:0,behavior:"smooth"});}} className="s3-focus flex w-full min-w-0 items-center gap-2 rounded-md py-2 text-left hover:bg-[var(--s3-soft)]">
                  <ContentThumb src={item.thumb??null} fallbackSrc={baris.find(b=>b.id===item.id)?.fallbackThumb} title={item.title} reels={item.format==="reels_video"}/>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{item.title}</span>
                  <div className="shrink-0 text-right"><strong className="s3-tnum block text-[13px] font-semibold">{fmt(item.views)}</strong><span className="text-[10px] text-[var(--s3-muted)]">Views</span></div>
                  <div className="w-[52px] shrink-0 text-right"><strong className="s3-tnum block text-[13px] font-semibold" style={{color:item.er>=TARGET_ER?"var(--s3-ok)":"var(--s3-text)"}}>{fmt(item.er,1)}%</strong><span className="text-[10px] text-[var(--s3-muted)]">ER</span></div>
                </button>)}
                {!dipakai.length&&<p className="py-4 text-center text-xs text-[var(--s3-muted)]">Belum ada konten dengan metrik views.</p>}
              </div>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "konten" && (
        <div className="space-y-3">
          <Card className="min-w-0 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-[16px] font-bold">Report performance konten</h3><span className="text-[11px] text-[var(--s3-muted)]">{measuredRows.length}/{reportRows.length} konten punya metrik · termasuk di luar KPI</span></div>
            <div className={clsx("grid grid-cols-2 gap-y-2 sm:grid-cols-4",ig?"xl:grid-cols-9":"xl:grid-cols-7")}>{reportMetrics.map((m,i)=><div key={m.label} className={clsx("min-w-0 px-2 py-1 text-center",i%2===1&&"border-l border-[var(--s3-border)]",i>0&&"xl:border-l xl:border-[var(--s3-border)]")}><span className="block text-[11px] text-[var(--s3-muted)]">{m.label}</span><strong className="s3-tnum block text-[19px] font-semibold leading-tight">{m.value}</strong></div>)}</div>
            <p className="text-[10px] text-[var(--s3-muted)]">Akumulasi metrik tersimpan untuk konten terbit dalam periode, bukan aktivitas akun per hari. ER agregat: total interaksi dibagi {reportReach>0?"reach":"views"} (sesuai rumus existing). Konten tanpa metrik tidak dihitung dalam total; jumlah cakupan ditampilkan di atas.</p>
          </Card>


          {/* DAFTAR KONTEN LENGKAP DENGAN AKSI ASLI */}
          <div className="min-w-0">
            <DaftarKonten
              judul="All Content"
              baris={baris}
              kolom={ig ? KOLOM_IG : KOLOM_TIKTOK}
              aksi={(b) => {
                const item = platformItems.find((it) => it.id === b.id);
                return (
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    <Button size="sm" variant="ghost" onClick={()=>setFocusedContent(b.id)}>Detail</Button>
                    {canEdit && item && (
                      <button
                        type="button"
                        onClick={() => openMetricModal(item)}
                        className="btn-outline h-7 px-2 text-[11px] inline-flex items-center gap-1 rounded-lg"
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
                          "btn-outline h-7 px-2 text-[11px] inline-flex items-center gap-1 rounded-lg",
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
          <Dialog open={Boolean(selectedContent)} onOpenChange={open=>{if(!open)setFocusedContent(null);}}>
            <DialogContent open={Boolean(selectedContent)} title="Detail konten" size="lg">
              {selectedContent && <div className="space-y-3">
            <div className="min-w-0">
              <div className="flex min-w-0 items-start gap-3"><ContentThumb src={selectedContent.thumb} fallbackSrc={selectedContent.fallbackThumb} title={selectedContent.title} reels={selectedContent.format==="reels_video"}/><div className="min-w-0"><p className="break-words text-[13px] font-medium">{selectedContent.title}</p><p className="text-[12px] text-muted">{selectedContent.formatLabel} · {tgl(selectedContent.publishAt)} · PIC: {selectedContent.pic ?? "—"}{selectedContent.pillar ? ` · Pillar: ${selectedContent.pillar}` : ""}{selectedContent.talent ? ` · Talent: ${selectedContent.talent}` : ""}{selectedContent.publicationStatus ? ` · ${selectedContent.publicationStatus}` : ""}</p></div></div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {(ig ? KOLOM_IG : KOLOM_TIKTOK).map(k=><div key={k.key} className="s3-nested min-w-0 px-3 py-2"><span className="block text-[11px] text-muted">{k.label}</span><strong className="s3-tnum text-[16px] font-semibold">{k.teks(selectedContent)}</strong></div>)}
            </div>
            {ig && selectedContent.format === "reels_video" && <div className="grid grid-cols-2 gap-2">
              <div className="s3-nested px-3 py-2"><span className="block text-[11px] text-muted">Rata-rata lama ditonton</span><strong className="s3-tnum text-[16px] font-semibold">{postInfo[selectedContent.id]?.watchSeconds == null ? "—" : `${angka(postInfo[selectedContent.id]!.watchSeconds!,1)} dtk`}</strong></div>
              <div className="s3-nested px-3 py-2"><span className="block text-[11px] text-muted">Skip sebelum 3 detik</span><strong className="s3-tnum text-[16px] font-semibold">{postInfo[selectedContent.id]?.skipRate == null ? "—" : `${angka(postInfo[selectedContent.id]!.skipRate!,1)}%`}</strong></div>
            </div>}
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted"><span>Sumber: {selectedContent.m?.sumber ?? "—"}</span><span>· {selectedContent.m?.viral ? "Viral" : "Tidak ditandai viral"}</span><span>· {selectedContent.dikecualikan ? "Dikecualikan dari KPI" : "Termasuk KPI"}</span>{selectedContent.url && <a href={selectedContent.url} target="_blank" rel="noopener noreferrer" className="text-kobalt font-medium">Buka postingan ↗</a>}</div>
              </div>}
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
          <AiSectionInsight
            badge="Followers & Akun"
            judul="Dinamika Pertumbuhan & Retensi Audiens"
            kenapa={followerFinding}
            rekomendasi={followerAction}
            metrikKunci={[
              { label: "Followers Bersih", value: `+${fmt(netGrowth)}`, status: netGrowth > 0 ? "positif" : "perhatian" },
              { label: ig?"Capaian target followers":"Capaian target likes", value: rawTargetPct!==null?`${fmt(rawTargetPct,1)}%`:"—", status: targetPct >= 70 ? "positif" : "perhatian" },
              { label: "Total Follower", value: fmt(terakhir(hari, "followers")?.followers ?? 0), status: "netral" },
            ]}
          />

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
            {ig && targetFollower>0 ? <TargetFollower followers={followers} platform={platform} periode={{ start: selectedPeriod?.start_date ?? "", end: selectedPeriod?.end_date ?? "" }} target={targetFollower} /> : !ig && targetLikes>0 ? <TargetLikes konten={dipakai} rentang={{ start: rk?.start ?? "", end: rk?.end ?? "" }} today={today} target={targetLikes} /> : null}
            <Kartu judul="Total followers (Growth)" keterangan="Perkembangan total followers harian.">
              <GrafikWaktu label="Grafik total followers per hari" x={x} judulTitik={xLengkap} dariNol={false}
                seri={[{ nama: "Total followers", warna: "var(--s3-brand)", jenis: "garis", nilai: kol(hari, "followers") }]}/>
            </Kartu>
          </div>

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
              <table className="w-full min-w-[520px] text-sm tabular-nums">
                <thead className="bg-sunken text-xs text-muted">
                  <tr>
                    {["Tanggal", "Total", "Masuk", "Keluar", "Bersih", ...(ig ? [`Story (min ${TARGET_STORY})`] : []), "Konten", "Views akun", ...(ig?["Reach akun"]:[]), "Akun berinteraksi"].map((h, i) => (
                      <th key={h} scope="col" className={`px-3 py-2.5 font-semibold ${i ? "text-right" : "text-left"}`}>{h}</th>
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
                      <td className="px-3 py-2.5 text-right font-semibold text-main">{plus(h.net)}</td>
                      {ig && (
                        <td className="px-3 py-2.5 text-right font-bold" style={{ color: h.stories === null || h.date >= today ? "var(--muted)" : h.stories >= TARGET_STORY ? "var(--color-hijau)" : "#f43f5e" }}>
                          {h.stories === null ? "–" : `${h.date >= today ? "" : h.stories >= TARGET_STORY ? "✓ " : "✗ "}${h.stories}`}
                        </td>
                      )}
                      <td className="px-3 py-2.5 text-right font-semibold text-main">{h.posts}</td><td className="px-3 py-2.5 text-right">{atau(h.views)}</td>{ig&&<td className="px-3 py-2.5 text-right">{atau(h.reach)}</td>}<td className="px-3 py-2.5 text-right">{atau(h.engaged)}</td>
                    </tr>
                  ))}
                  {!hari.length && (
                    <tr><td colSpan={ig ? 10 : 8} className="px-3 py-8 text-left text-muted">Belum ada data.</td></tr>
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
          <AiSectionInsight
            badge="Tim & Jam Tayang"
            judul="Efektivitas Jadwal Posting & Kontribusi PIC"
            kenapa={bestPosting?`Slot ${HARI_SINGKAT[bestPosting.hari]} · ${SLOT_JAM[bestPosting.slot]?.label} WIB rata-rata ${fmt(bestPosting.rata)} ${dasarKonten(kontenList)} dari ${bestPosting.jumlah} konten. ${dipakai.filter(k=>!k.pic).length} konten tanpa PIC.`:"Belum ada data waktu tayang."}
            rekomendasi={bestPosting?`Jadwalkan 2 publikasi uji pada slot ${HARI_SINGKAT[bestPosting.hari]} ${SLOT_JAM[bestPosting.slot]?.label} WIB dan 2 pada slot pembanding dengan format setara. Catat PIC dan bandingkan rata-rata reach/views; sampel kecil belum membuktikan jam terbaik.`:"Lengkapi tanggal publikasi dan PIC sebelum memilih slot tayang."}
          />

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
          <AiSectionInsight
            badge="Audiens & Hashtag"
            judul="Profil Demografi & Kinerja Hashtag"
            kenapa={umurData.length?`Kelompok umur terbesar pada snapshot ${tgl(umurGender.tanggal)}: ${[...umurData].sort((a,b)=>b.nilai-a.nilai)[0].label} (${[...umurData].sort((a,b)=>b.nilai-a.nilai)[0].teks}). ${daftarNegara.length?`Negara teratas: ${daftarNegara[0].label} (${daftarNegara[0].teks}).`:"Data negara belum tersedia."}`:"Data demografi belum tersedia pada sinkronisasi."}
            rekomendasi={umurData.length?`Uji 2 variasi angle untuk kelompok ${[...umurData].sort((a,b)=>b.nilai-a.nilai)[0].label}: konteks studi/karier dan percakapan praktis. Bandingkan ER dan share per 1.000 views sebelum memilih angle. Jangan simpulkan konversi hashtag tanpa data.`:"Sinkronkan demografi sebelum mengubah segmentasi konten."}
          />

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
          <AiSectionInsight
            badge="Interaksi & Inbox"
            judul="Keterlibatan Audiens & Respon Pelayanan (SLA)"
            kenapa={`Total ${fmt(totalInteraksi)} interaksi: ${fmt(totalLikes)} likes, ${fmt(totalComments)} komentar, ${fmt(totalShares)} share${ig?`, ${fmt(totalSaves)} save`:""}. ${inbox.filter(i=>i.reply_status!=="replied").length} dari ${inbox.length} interaksi inbox belum berstatus dibalas.`}
            rekomendasi={engagementAction+` Prioritaskan balasan ${inbox.filter(i=>i.reply_status!=="replied").length} interaksi pending, mulai dari yang tertua; cek timestamp sebelum mengklaim SLA tercapai.`}
            metrikKunci={[
              { label: "Total Interaksi", value: fmt(totalInteraksi), status: "positif" },
              { label: "Pesan Masuk", value: `${inbox.length} Percakapan`, status: "netral" },
              { label: "Target SLA", value: "≤ 24 Jam", status: "netral" },
            ]}
          />

          {/* Komposisi Interaksi */}
          <Kartu judul="Komposisi interaksi" keterangan="Bagian tiap jenis interaksi dari seluruh konten.">
            <div className="flex h-5 gap-0.5 overflow-hidden rounded-full border border-line bg-sunken" aria-hidden>
              <div style={{ width: `${totalInteraksi ? (totalLikes / totalInteraksi) * 100 : 0}%`, background: "var(--s3-brand)" }} />
              <div style={{ width: `${totalInteraksi ? (totalComments / totalInteraksi) * 100 : 0}%`, background: "var(--s3-social-purple)" }} />
              <div style={{ width: `${totalInteraksi ? (totalShares / totalInteraksi) * 100 : 0}%`, background: "var(--s3-warn)" }} />
              <div style={{ width: `${totalInteraksi ? (totalSaves / totalInteraksi) * 100 : 0}%`, background: "var(--s3-ok)" }} />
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

      {/* Modal Edit Metrik Konten */}
      {modalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl bg-surface border border-line p-5 space-y-3 shadow-xl">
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
          <div className="w-full max-w-sm rounded-xl bg-surface border border-line p-5 space-y-3 shadow-xl">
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
    </AppShell>
  );
}
