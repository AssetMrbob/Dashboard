"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  TrendingUp,
  Eye,
  Flame,
  Plus,
  Pencil,
  ExternalLink,
  Layers,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { ContentMetrics, FollowerMetric, Period, Profile, Team } from "@/lib/types";
import {
  type ContentItem,
  PLATFORM_LABEL,
  FORMAT_LABEL,
  calculateER,
  isViralContent,
} from "@/lib/content";
import { formatDate } from "@/lib/date";
import { PageHeader } from "@/components/page-header";
import { StatusMessage } from "@/components/status-message";
import { pesanError } from "@/lib/errors";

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
  platform: "instagram" | "tiktok" | "youtube";
  recorded_date: string;
  followers_count: string;
  net_growth: string;
  catatan: string;
};

export function PerformaDashboard({
  me,
  members,
  teams,
  periods,
  currentPeriod,
  items,
  metrics,
  followers,
}: {
  me: Profile;
  members: Profile[];
  teams: Team[];
  periods: Period[];
  currentPeriod: Period | null;
  items: ContentItem[];
  metrics: ContentMetrics[];
  followers: FollowerMetric[];
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [tab, setTab] = useState<"konten" | "follower">("konten");
  const [filterPlatform, setFilterPlatform] = useState<string>("semua");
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

  // Modal Input Follower
  const [showFollowerModal, setShowFollowerModal] = useState(false);
  const [draftFollower, setDraftFollower] = useState<DraftFollower>({
    platform: "instagram",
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

  // Filter konten berdasarkan periode dan platform
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (filterPlatform !== "semua" && item.platform !== filterPlatform) return false;
      if (selectedPeriod && item.publish_at) {
        const d = item.publish_at.slice(0, 10);
        if (d < selectedPeriod.start_date || d > selectedPeriod.end_date) return false;
      }
      return true;
    });
  }, [items, filterPlatform, selectedPeriod]);

  // Statistik Ringkasan
  const stats = useMemo(() => {
    let totalViews = 0;
    let totalLikes = 0;
    let totalComments = 0;
    let totalShares = 0;
    let totalSaves = 0;
    let viralCount = 0;
    let countedItems = 0;

    for (const item of filteredItems) {
      const m = metricsMap.get(item.id);
      if (m && m.views > 0) {
        totalViews += m.views;
        totalLikes += m.likes;
        totalComments += m.comments;
        totalShares += m.shares;
        totalSaves += m.saves;
        if (m.is_viral) viralCount++;
        countedItems++;
      }
    }

    const avgER = totalViews > 0
      ? calculateER(totalViews, totalLikes, totalComments, totalShares, totalSaves)
      : 0;

    // Follower stats
    const igFollowers = followers
      .filter((f) => f.platform === "instagram")
      .sort((a, b) => b.recorded_date.localeCompare(a.recorded_date))[0];
    const ttFollowers = followers
      .filter((f) => f.platform === "tiktok")
      .sort((a, b) => b.recorded_date.localeCompare(a.recorded_date))[0];

    return {
      totalViews,
      avgER,
      viralCount,
      countedItems,
      totalContent: filteredItems.length,
      latestIgFollowers: igFollowers?.followers_count ?? 0,
      latestTtFollowers: ttFollowers?.followers_count ?? 0,
    };
  }, [filteredItems, metricsMap, followers]);

  // Cek hak akses edit metrik
  const canEdit =
    me.role === "super_admin" ||
    (me.team_id && teams.find((t) => t.id === me.team_id)?.name === "Sosmed");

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
      platform: draftFollower.platform,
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
      return setMsg(`Gagal mencatat follower. ${pesanError(error)}`);
    }

    setShowFollowerModal(false);
    startTransition(() => router.refresh());
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performa Konten"
        subtitle="Analisis capaian penayangan, engagement rate, konten viral, dan pertumbuhan follower media sosial."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="input w-auto h-9 text-xs bg-[var(--surface)] font-semibold"
              value={selectedPeriodId}
              aria-label="Pilih Periode"
              onChange={(e) => setSelectedPeriodId(e.target.value)}
            >
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {formatDate(p.start_date)} – {formatDate(p.end_date, { day: "numeric", month: "short", year: "numeric" })}
                  {p.status === "berjalan" ? " · berjalan" : ""}
                </option>
              ))}
            </select>

            {canEdit && (
              <button
                type="button"
                className="btn bg-kobalt text-white h-9 px-3.5 text-xs font-bold inline-flex items-center gap-1.5 rounded-xl cursor-pointer shadow-xs"
                onClick={() => setShowFollowerModal(true)}
              >
                <Plus className="size-3.5" /> Catat Follower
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
              <span>Total Penayangan</span>
            </div>
            <span className="text-[10px] text-muted font-bold">Views</span>
          </div>
          <div className="flex items-baseline gap-1.5 my-2">
            <span className="text-4xl sm:text-5xl font-black text-main tabular-nums leading-none">
              {fmt(stats.totalViews)}
            </span>
          </div>
          <div className="text-[11px] text-muted font-medium">
            Dari {stats.countedItems} konten yang terdata
          </div>
        </div>

        {/* Avg ER */}
        <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-muted">
            <div className="flex items-center gap-1.5">
              <TrendingUp className="size-4 text-emerald-500" />
              <span>Rata-rata ER</span>
            </div>
            <span className="text-[10px] text-muted font-bold">Target ≥4%</span>
          </div>
          <div className="flex items-baseline gap-1 my-2">
            <span
              className={clsx(
                "text-4xl sm:text-5xl font-black tabular-nums leading-none",
                stats.avgER >= 4
                  ? "text-emerald-500 dark:text-emerald-400"
                  : stats.avgER >= 2
                  ? "text-amber-500"
                  : "text-main"
              )}
            >
              {fmt(stats.avgER, 1)}
            </span>
            <span className="text-2xl sm:text-3xl font-black text-muted">%</span>
          </div>
          <div className="text-[11px] text-muted font-medium">
            (Likes + Komen + Share + Save) / Views
          </div>
        </div>

        {/* Konten Viral */}
        <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-muted">
            <div className="flex items-center gap-1.5">
              <Flame className="size-4 text-rose-500" />
              <span>Konten Viral</span>
            </div>
            <span className="text-[10px] text-muted font-bold">IG 30K / TT 100K</span>
          </div>
          <div className="flex items-baseline gap-1.5 my-2">
            <span className="text-4xl sm:text-5xl font-black text-rose-500 tabular-nums leading-none">
              {stats.viralCount}
            </span>
            <span className="text-lg sm:text-xl font-bold text-muted">konten</span>
          </div>
          <div className="text-[11px] text-muted font-medium">
            Otomatis terhitung ke KPI tim Sosmed
          </div>
        </div>

        {/* Follower Terkini */}
        <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-muted">
            <div className="flex items-center gap-1.5">
              <Users className="size-4 text-amber-500" />
              <span>Follower Aktif</span>
            </div>
            <span className="text-[10px] text-muted font-bold">IG & TikTok</span>
          </div>
          <div className="flex items-baseline gap-2 my-2">
            <span className="text-3xl sm:text-4xl font-black text-main tabular-nums leading-none">
              {fmt(stats.latestIgFollowers)}
            </span>
            <span className="text-xs font-bold text-muted">IG</span>
            <span className="text-sm font-bold text-muted">/</span>
            <span className="text-2xl sm:text-3xl font-black text-main tabular-nums leading-none">
              {fmt(stats.latestTtFollowers)}
            </span>
            <span className="text-xs font-bold text-muted">TT</span>
          </div>
          <div className="text-[11px] text-muted font-medium">
            Update manual atau otomatis via API
          </div>
        </div>
      </section>

      <StatusMessage message={msg} onClose={() => setMsg("")} className="mb-2" />

      {/* 2. TAB NAVIGASI & FILTER PLATFORM */}
      <section className={clsx("space-y-4 transition-opacity", isPending && "opacity-60")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Tab Konten vs Follower */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-sunken border border-line text-xs font-semibold">
            <button
              type="button"
              className={clsx(
                "px-3.5 py-1.5 rounded-lg cursor-pointer transition-colors flex items-center gap-1.5",
                tab === "konten"
                  ? "bg-[var(--surface)] text-main font-bold shadow-xs"
                  : "text-muted hover:text-main"
              )}
              onClick={() => setTab("konten")}
            >
              <Layers className="size-3.5" />
              <span>Performa Konten ({filteredItems.length})</span>
            </button>
            <button
              type="button"
              className={clsx(
                "px-3.5 py-1.5 rounded-lg cursor-pointer transition-colors flex items-center gap-1.5",
                tab === "follower"
                  ? "bg-[var(--surface)] text-main font-bold shadow-xs"
                  : "text-muted hover:text-main"
              )}
              onClick={() => setTab("follower")}
            >
              <Users className="size-3.5" />
              <span>Pertumbuhan Follower ({followers.length})</span>
            </button>
          </div>

          {/* Saringan Platform Konten */}
          {tab === "konten" && (
            <div className="flex items-center gap-1.5">
              {["semua", "instagram", "tiktok", "youtube"].map((p) => (
                <button
                  key={p}
                  type="button"
                  className={clsx(
                    "px-3 py-1 rounded-xl text-xs font-bold capitalize transition-colors cursor-pointer border",
                    filterPlatform === p
                      ? "bg-kobalt text-white border-kobalt shadow-xs"
                      : "bg-[var(--surface)] text-muted border-line hover:text-main"
                  )}
                  onClick={() => setFilterPlatform(p)}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 3. KONTEN TAB: TABEL PERFORMA */}
        {tab === "konten" && (
          <div className="card overflow-hidden rounded-3xl border border-line bg-[var(--surface)] shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-line bg-sunken/60 text-xs font-extrabold uppercase tracking-wider text-muted">
                    <th className="py-3.5 px-4 w-10 text-center">#</th>
                    <th className="py-3.5 px-4 min-w-[260px]">Konten</th>
                    <th className="py-3.5 px-4 w-28">PIC Eksekutor</th>
                    <th className="py-3.5 px-4 w-28 text-right">Views</th>
                    <th className="py-3.5 px-4 w-28 text-right">Reach</th>
                    <th className="py-3.5 px-4 w-28 text-right">Interaksi</th>
                    <th className="py-3.5 px-4 w-24 text-right">ER %</th>
                    <th className="py-3.5 px-4 w-24 text-center">Viral</th>
                    <th className="py-3.5 px-4 w-24">Sumber</th>
                    <th className="py-3.5 px-4 w-32 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-sm text-muted">
                        Tidak ada konten yang dipublikasikan pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item, idx) => {
                      const m = metricsMap.get(item.id);
                      const pic = item.pic_id ? memberMap.get(item.pic_id) : null;
                      const er = m ? m.engagement_rate : 0;
                      const viral = m ? m.is_viral : false;

                      return (
                        <tr key={item.id} className="hover:bg-sunken/30 transition-colors">
                          <td className="py-3.5 px-4 text-center text-xs text-muted font-bold tabular-nums">
                            {idx + 1}
                          </td>

                          {/* Judul Konten & Info */}
                          <td className="py-3.5 px-4">
                            <div className="space-y-1">
                              <div className="font-extrabold text-sm text-main leading-snug line-clamp-1">
                                {item.title}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                                <span className="font-bold text-kobalt bg-kobalt-soft px-1.5 py-0.5 rounded-md capitalize">
                                  {PLATFORM_LABEL[item.platform]}
                                </span>
                                {item.format && (
                                  <>
                                    <span>·</span>
                                    <span>{FORMAT_LABEL[item.format]}</span>
                                  </>
                                )}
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
                                      <ExternalLink className="size-3" /> Post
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

                          {/* Reach */}
                          <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                            <span className="font-semibold text-xs text-muted">
                              {m && m.reach > 0 ? fmt(m.reach) : "–"}
                            </span>
                          </td>

                          {/* Interaksi (Likes + Komen + Share + Save) */}
                          <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                            {m ? (
                              <div className="text-xs space-y-0.5">
                                <span className="font-black text-kobalt">
                                  {fmt(m.likes + m.comments + m.shares + m.saves)}
                                </span>
                                <div className="text-[10px] text-muted">
                                  {fmt(m.likes)} L · {fmt(m.comments)} K · {fmt(m.shares + m.saves)} S
                                </div>
                              </div>
                            ) : (
                              <span className="text-xs text-muted">–</span>
                            )}
                          </td>

                          {/* ER % */}
                          <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                            <span
                              className={clsx(
                                "font-black text-xs sm:text-sm",
                                er >= 4
                                  ? "text-emerald-500 dark:text-emerald-400"
                                  : er >= 2
                                  ? "text-amber-500"
                                  : "text-muted"
                              )}
                            >
                              {m ? `${fmt(er, 1)}%` : "–"}
                            </span>
                          </td>

                          {/* Status Viral */}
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
                            </span>
                          </td>

                          {/* Aksi */}
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            {canEdit && (
                              <button
                                type="button"
                                className="btn-outline h-7 px-2.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer rounded-lg"
                                onClick={() => openMetricModal(item)}
                              >
                                <Pencil className="size-3" />
                                {m ? "Ubah" : "Input"}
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
        )}

        {/* 4. FOLLOWER TAB: RIWAYAT FOLLOWER */}
        {tab === "follower" && (
          <div className="card overflow-hidden rounded-3xl border border-line bg-[var(--surface)] shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-line bg-sunken/60 text-xs font-extrabold uppercase tracking-wider text-muted">
                    <th className="py-3.5 px-4 w-10 text-center">#</th>
                    <th className="py-3.5 px-4 w-36">Tanggal Catat</th>
                    <th className="py-3.5 px-4 w-36">Platform</th>
                    <th className="py-3.5 px-4 w-40 text-right">Jumlah Follower</th>
                    <th className="py-3.5 px-4 w-36 text-right">Pertumbuhan Bersih</th>
                    <th className="py-3.5 px-4 min-w-[200px]">Catatan</th>
                    <th className="py-3.5 px-4 w-32">Sumber</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {followers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-sm text-muted">
                        Belum ada riwayat follower tercatat. Klik tombol &ldquo;Catat Follower&rdquo; di atas untuk mulai mencatat.
                      </td>
                    </tr>
                  ) : (
                    followers.map((f, idx) => (
                      <tr key={f.id} className="hover:bg-sunken/30 transition-colors">
                        <td className="py-3.5 px-4 text-center text-xs text-muted font-bold tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-xs text-main whitespace-nowrap">
                          {formatDate(f.recorded_date)}
                        </td>
                        <td className="py-3.5 px-4 capitalize font-extrabold text-xs text-kobalt whitespace-nowrap">
                          {f.platform}
                        </td>
                        <td className="py-3.5 px-4 text-right font-black text-sm text-main tabular-nums whitespace-nowrap">
                          {fmt(f.followers_count)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-xs tabular-nums whitespace-nowrap">
                          <span
                            className={clsx(
                              f.net_growth > 0
                                ? "text-emerald-500 dark:text-emerald-400"
                                : f.net_growth < 0
                                ? "text-rose-500"
                                : "text-muted"
                            )}
                          >
                            {f.net_growth > 0 ? `+${fmt(f.net_growth)}` : fmt(f.net_growth)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-muted">
                          {f.catatan || "–"}
                        </td>
                        <td className="py-3.5 px-4 uppercase text-[11px] font-bold text-muted whitespace-nowrap">
                          {f.sumber}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* MODAL INPUT / UBAH METRIK KONTEN */}
      {modalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="card w-full max-w-lg p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-black text-base text-main">
                  Input Metrik: {modalItem.title}
                </h3>
                <div className="text-xs text-muted mt-0.5 flex items-center gap-1.5">
                  <span className="capitalize font-bold text-kobalt">{modalItem.platform}</span>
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
                  Reach (Jangkauan)
                </label>
                <input
                  type="number"
                  min="0"
                  className="input h-9 text-xs w-full bg-[var(--surface)]"
                  placeholder="0"
                  value={draftMetric.reach}
                  onChange={(e) =>
                    setDraftMetric((d) => ({ ...d, reach: e.target.value }))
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

              <div className="space-y-1">
                <label className="font-extrabold text-muted uppercase text-[10px]">
                  Hook 3 Detik (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  className="input h-9 text-xs w-full bg-[var(--surface)]"
                  placeholder="0"
                  value={draftMetric.retention_rate_3s}
                  onChange={(e) =>
                    setDraftMetric((d) => ({ ...d, retention_rate_3s: e.target.value }))
                  }
                />
              </div>
            </div>

            {/* Preview ER & Viral */}
            <div className="p-3 rounded-2xl bg-sunken/60 border border-line flex items-center justify-between text-xs">
              <div>
                <span className="text-muted font-semibold">Preview ER: </span>
                <strong className="text-kobalt font-black">
                  {fmt(
                    calculateER(
                      parseInt(draftMetric.views) || 0,
                      parseInt(draftMetric.likes) || 0,
                      parseInt(draftMetric.comments) || 0,
                      parseInt(draftMetric.shares) || 0,
                      parseInt(draftMetric.saves) || 0
                    ),
                    2
                  )}
                  %
                </strong>
              </div>
              <div>
                <span className="text-muted font-semibold">Status Viral: </span>
                {isViralContent(
                  modalItem.platform,
                  parseInt(draftMetric.views) || 0
                ) ? (
                  <span className="text-rose-500 font-black">VIRAL</span>
                ) : (
                  <span className="text-muted font-bold">Biasa</span>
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
                {busy === modalItem.id ? "Menyimpan..." : "Simpan Metrik"}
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
                <h3 className="font-black text-base text-main">Catat Follower Harian</h3>
                <p className="text-xs text-muted mt-0.5">
                  Update jumlah follower untuk perhitungan KPI pertumbuhan akun.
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
                  Platform
                </label>
                <select
                  className="input h-9 text-xs w-full bg-[var(--surface)]"
                  value={draftFollower.platform}
                  onChange={(e) =>
                    setDraftFollower((d) => ({
                      ...d,
                      platform: e.target.value as "instagram" | "tiktok" | "youtube",
                    }))
                  }
                >
                  <option value="instagram">Instagram</option>
                  <option value="tiktok">TikTok</option>
                  <option value="youtube">YouTube</option>
                </select>
              </div>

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
                  placeholder="Misal: 125000"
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
                {busy === "follower" ? "Menyimpan..." : "Simpan Follower"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
