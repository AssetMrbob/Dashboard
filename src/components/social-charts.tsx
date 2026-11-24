"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import {
  TrendingUp,
  Sparkles,
  Flame,
  Lightbulb,
  Target,
  ArrowUpRight,
  Eye,
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  Clock,
  CheckCircle2,
} from "lucide-react";
import type { ContentMetrics, FollowerMetric } from "@/lib/types";
import type { ContentItem, Platform } from "@/lib/content";
import { formatDate } from "@/lib/date";

const fmt = (n: number, d = 0) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);

// =====================================================================
// 1. GRAFIK TREN PENAYANGAN (VIEWS) & ENGAGEMENT RATE (ER %)
// =====================================================================
export function ViewsAndERChart({
  items,
  metricsMap,
  targetER = 4,
}: {
  items: ContentItem[];
  metricsMap: Map<string, ContentMetrics>;
  targetER?: number;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  // Ambil hingga 12 postingan terakhir yang terbit
  const chartData = useMemo(() => {
    return items
      .filter((it) => it.publish_at)
      .slice(0, 12)
      .reverse()
      .map((item, idx) => {
        const m = metricsMap.get(item.id);
        const views = m?.views ?? 0;
        const er = m?.engagement_rate ?? 0;
        return {
          idx,
          id: item.id,
          title: item.title,
          date: item.publish_at ? formatDate(item.publish_at, { day: "numeric", month: "short" }) : `Post ${idx + 1}`,
          views,
          er,
          likes: m?.likes ?? 0,
          comments: m?.comments ?? 0,
          isViral: m?.is_viral ?? false,
        };
      });
  }, [items, metricsMap]);

  const maxViews = useMemo(() => {
    const m = Math.max(...chartData.map((d) => d.views), 1000);
    return Math.ceil(m / 5000) * 5000;
  }, [chartData]);

  const maxER = useMemo(() => {
    const m = Math.max(...chartData.map((d) => d.er), targetER * 1.5);
    return Math.ceil(m / 2) * 2;
  }, [chartData, targetER]);

  if (chartData.length === 0) {
    return (
      <div className="card p-8 rounded-3xl border border-line bg-[var(--surface)] text-center text-xs text-muted">
        Belum ada data penayangan untuk periode ini.
      </div>
    );
  }

  const svgWidth = 600;
  const svgHeight = 220;
  const padLeft = 45;
  const padRight = 45;
  const padTop = 20;
  const padBottom = 30;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const stepX = chartData.length > 1 ? plotW / (chartData.length - 1) : plotW / 2;

  // Garis Target ER (Target 4%)
  const targetY = padTop + plotH - (targetER / maxER) * plotH;

  // Titik garis ER
  const erPoints = chartData.map((d, i) => {
    const x = padLeft + i * stepX;
    const y = padTop + plotH - Math.min(plotH, (d.er / maxER) * plotH);
    return { x, y, ...d };
  });

  const pathD = erPoints.reduce(
    (acc, pt, i) => (i === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`),
    ""
  );

  return (
    <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-black text-sm text-main flex items-center gap-2">
            <TrendingUp className="size-4 text-kobalt" />
            Tren Penayangan & Engagement Rate (ER %)
          </h3>
          <p className="text-xs text-muted mt-0.5">
            Batang menunjukkan Views, garis hijau menunjukkan ER % (Target ≥{targetER}%).
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-bold">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-kobalt" />
            <span className="text-muted">Views</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-emerald-500" />
            <span className="text-muted">ER %</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-b border-dashed border-emerald-500/60" />
            <span className="text-emerald-700 dark:text-emerald-400">Target ({targetER}%)</span>
          </div>
        </div>
      </div>

      <div className="relative overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-56 select-none"
        >
          {/* Garis Bantu Horizontal */}
          {[0, 0.5, 1].map((pct) => {
            const y = padTop + plotH * (1 - pct);
            return (
              <g key={pct}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke="currentColor"
                  className="text-line/40"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="text-[9px] fill-muted tabular-nums"
                >
                  {fmt(maxViews * pct)}
                </text>
                <text
                  x={svgWidth - padRight + 6}
                  y={y + 3}
                  textAnchor="start"
                  className="text-[9px] fill-emerald-500 tabular-nums font-bold"
                >
                  {fmt(maxER * pct, 1)}%
                </text>
              </g>
            );
          })}

          {/* Garis Target ER (Target 4%) */}
          <line
            x1={padLeft}
            y1={targetY}
            x2={svgWidth - padRight}
            y2={targetY}
            stroke="#10b981"
            strokeDasharray="4 4"
            strokeWidth="1.5"
            className="opacity-70"
          />

          {/* Batang Views */}
          {chartData.map((d, i) => {
            const x = padLeft + i * stepX - 10;
            const barH = Math.min(plotH, (d.views / maxViews) * plotH);
            const y = padTop + plotH - barH;
            const isHovered = activeIdx === i;

            return (
              <g key={d.id} onMouseEnter={() => setActiveIdx(i)} onMouseLeave={() => setActiveIdx(null)}>
                <rect
                  x={x}
                  y={y}
                  width="20"
                  height={Math.max(2, barH)}
                  rx="4"
                  className={clsx(
                    "transition-all cursor-pointer",
                    d.isViral
                      ? "fill-rose-500"
                      : isHovered
                      ? "fill-kobalt"
                      : "fill-kobalt/60 hover:fill-kobalt"
                  )}
                />
                {/* Tanggal di bawah */}
                <text
                  x={x + 10}
                  y={svgHeight - 10}
                  textAnchor="middle"
                  className="text-[9px] fill-muted font-medium tabular-nums"
                >
                  {d.date}
                </text>
              </g>
            );
          })}

          {/* Garis Kurva ER */}
          <path
            d={pathD}
            fill="none"
            stroke="#10b981"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Titik ER */}
          {erPoints.map((pt, i) => (
            <circle
              key={pt.id}
              cx={pt.x}
              cy={pt.y}
              r={activeIdx === i ? "5" : "3.5"}
              className={clsx(
                "transition-all cursor-pointer",
                pt.er >= targetER ? "fill-emerald-500 stroke-[var(--surface)]" : "fill-amber-500 stroke-[var(--surface)]"
              )}
              strokeWidth="2"
              onMouseEnter={() => setActiveIdx(i)}
              onMouseLeave={() => setActiveIdx(null)}
            />
          ))}
        </svg>

        {/* Tooltip Hover Interaktif */}
        {activeIdx !== null && chartData[activeIdx] && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 p-2.5 rounded-xl bg-[var(--surface)] border border-line shadow-lg text-xs pointer-events-none flex items-center gap-3 animate-in fade-in">
            <span className="font-extrabold text-main truncate max-w-[180px]">
              {chartData[activeIdx].title}
            </span>
            <span className="text-muted">·</span>
            <span className="font-black text-kobalt">
              {fmt(chartData[activeIdx].views)} Views
            </span>
            <span className="text-muted">·</span>
            <span className={clsx("font-black", chartData[activeIdx].er >= targetER ? "text-emerald-700 dark:text-emerald-400" : "text-amber-500")}>
              ER {fmt(chartData[activeIdx].er, 1)}%
            </span>
            {chartData[activeIdx].isViral && (
              <span className="px-1.5 py-0.5 rounded-md bg-rose-500/20 text-rose-500 font-black text-[10px]">
                VIRAL
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// =====================================================================
// 2. GRAFIK PERTUMBUHAN FOLLOWER & PENAMBAHAN HARIAN
// =====================================================================
export function FollowerGrowthTimeline({
  followers,
  platform,
  targetGrowth = 990,
}: {
  followers: FollowerMetric[];
  platform: Platform;
  targetGrowth?: number;
}) {
  const data = useMemo(() => {
    return followers
      .filter((f) => f.platform === platform)
      .sort((a, b) => a.recorded_date.localeCompare(b.recorded_date))
      .slice(-10);
  }, [followers, platform]);

  const totalGrowth = useMemo(() => {
    return data.reduce((s, d) => s + d.net_growth, 0);
  }, [data]);

  const progressPct = Math.min(100, Math.round((totalGrowth / targetGrowth) * 100));

  if (data.length === 0) {
    return (
      <div className="card p-6 rounded-3xl border border-line bg-[var(--surface)] text-center text-xs text-muted">
        Belum ada riwayat follower tercatat untuk {platform}.
      </div>
    );
  }

  return (
    <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-black text-sm text-main flex items-center gap-2">
            <Target className="size-4 text-emerald-700 dark:text-emerald-400" />
            Analisis Pertumbuhan Follower {platform === "instagram" ? "Instagram" : "TikTok"}
          </h3>
          <p className="text-xs text-muted mt-0.5">
            Akumulasi pertumbuhan periode ini vs target KPI (+{fmt(targetGrowth)} follower).
          </p>
        </div>

        <div className="text-right">
          <div className="text-sm font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
            +{fmt(totalGrowth)}{" "}
            <span className="text-xs font-semibold text-muted">/ {fmt(targetGrowth)}</span>
          </div>
          <div className="text-[10px] text-muted font-bold mt-0.5">{progressPct}% Capaian Target</div>
        </div>
      </div>

      {/* Progress Bar Target KPI */}
      <div className="space-y-1.5">
        <div className="h-2.5 rounded-full bg-sunken overflow-hidden border border-[color-mix(in_srgb,var(--border)_40%,transparent)]">
          <div
            className={clsx(
              "h-full rounded-full transition-all duration-700",
              progressPct >= 100 ? "bg-emerald-500" : progressPct >= 60 ? "bg-kobalt" : "bg-amber-500"
            )}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Bar Chart Sederhana Penambahan Harian */}
      <div className="pt-2">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-muted mb-2">
          Riwayat Penambahan Harian
        </div>
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 items-end h-20">
          {data.map((d) => {
            const h = Math.max(10, Math.min(100, (d.net_growth / (targetGrowth / 10)) * 100));
            return (
              <div key={d.id} className="flex flex-col items-center gap-1 h-full justify-end group">
                <span className="text-[9px] font-black tabular-nums text-muted group-hover:text-main">
                  +{d.net_growth}
                </span>
                <div
                  className="w-full rounded-md bg-kobalt/60 group-hover:bg-kobalt transition-all"
                  style={{ height: `${h}%` }}
                />
                <span className="text-[9px] text-muted truncate w-full text-center">
                  {formatDate(d.recorded_date, { day: "numeric" })}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// =====================================================================
// 3. KOMPOSISI INTERAKSI (ENGAGEMENT BREAKDOWN)
// =====================================================================
export function InteractionBreakdown({
  likes,
  comments,
  shares,
  saves,
}: {
  likes: number;
  comments: number;
  shares: number;
  saves: number;
}) {
  const total = likes + comments + shares + saves;
  const pLike = total > 0 ? Math.round((likes / total) * 100) : 0;
  const pKomen = total > 0 ? Math.round((comments / total) * 100) : 0;
  const pShare = total > 0 ? Math.round((shares / total) * 100) : 0;
  const pSave = total > 0 ? Math.round((saves / total) * 100) : 0;

  return (
    <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs space-y-4">
      <div>
        <h3 className="font-black text-sm text-main flex items-center gap-2">
          <Heart className="size-4 text-rose-500" />
          Komposisi Keterlibatan (Interaksi)
        </h3>
        <p className="text-xs text-muted mt-0.5">
          Distribusi interaksi audiens terhadap seluruh konten yang diterbitkan.
        </p>
      </div>

      {/* Bar Komposisi Segmented */}
      <div className="h-3 rounded-full overflow-hidden flex bg-sunken border border-line">
        <div style={{ width: `${pLike}%` }} className="bg-rose-500" title={`Likes: ${pLike}%`} />
        <div style={{ width: `${pKomen}%` }} className="bg-kobalt" title={`Komentar: ${pKomen}%`} />
        <div style={{ width: `${pShare}%` }} className="bg-amber-500" title={`Shares: ${pShare}%`} />
        <div style={{ width: `${pSave}%` }} className="bg-emerald-500" title={`Saves: ${pSave}%`} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div className="p-3 rounded-2xl bg-sunken/60 border border-line flex items-center gap-2">
          <Heart className="size-4 text-rose-500 shrink-0" />
          <div>
            <div className="text-[10px] text-muted font-bold uppercase">Likes</div>
            <div className="font-black text-main tabular-nums">{fmt(likes)} ({pLike}%)</div>
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-sunken/60 border border-line flex items-center gap-2">
          <MessageCircle className="size-4 text-kobalt shrink-0" />
          <div>
            <div className="text-[10px] text-muted font-bold uppercase">Komentar</div>
            <div className="font-black text-main tabular-nums">{fmt(comments)} ({pKomen}%)</div>
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-sunken/60 border border-line flex items-center gap-2">
          <Share2 className="size-4 text-amber-500 shrink-0" />
          <div>
            <div className="text-[10px] text-muted font-bold uppercase">Shares</div>
            <div className="font-black text-main tabular-nums">{fmt(shares)} ({pShare}%)</div>
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-sunken/60 border border-line flex items-center gap-2">
          <Bookmark className="size-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <div>
            <div className="text-[10px] text-muted font-bold uppercase">Saves</div>
            <div className="font-black text-main tabular-nums">{fmt(saves)} ({pSave}%)</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// =====================================================================
// 4. INSIGHT AI KONTEN & REKOMENDASI STRATEGIS
// =====================================================================
export function AiInsightCard({
  platform,
  totalViews,
  avgER,
  viralCount,
  saveCount,
  shareCount,
}: {
  platform: Platform;
  totalViews: number;
  avgER: number;
  viralCount: number;
  saveCount: number;
  shareCount: number;
}) {
  const insights = useMemo(() => {
    const list: { tone: "good" | "info" | "warn"; title: string; desc: string; icon: typeof Lightbulb }[] = [];

    if (platform === "instagram") {
      if (avgER >= 4) {
        list.push({
          tone: "good",
          title: "Engagement Rate Sangat Sehat",
          desc: `Rata-rata ER mencapai ${fmt(avgER, 1)}%, melampaui target KPI 4,0%. Formula caption dan visual interaktif terbukti efektif mempertahankan audiens.`,
          icon: CheckCircle2,
        });
      } else {
        list.push({
          tone: "warn",
          title: "Optimasi ER Diperlukan",
          desc: `Rata-rata ER saat ini ${fmt(avgER, 1)}% (target ≥4%). Tingkatkan ajakan interaksi (CTA) spesifik seperti kuis, polling di slide akhir, atau pertanyaan pemicu komentar.`,
          icon: Lightbulb,
        });
      }

      if (saveCount + shareCount >= 50) {
        list.push({
          tone: "good",
          title: "Visual Impact Kuat (Saves & Shares)",
          desc: `Total save + share mencapai ${fmt(saveCount + shareCount)}. Konten format panduan/edukatif berhasil memicu audiens untuk menyimpan materi.`,
          icon: Sparkles,
        });
      } else {
        list.push({
          tone: "info",
          title: "Tingkatkan Format Simpanan (Saveable Content)",
          desc: "Buat lebih banyak konten berformat cheatsheet, daftar tips singkat, atau vocabulary list yang bernilai simpan tinggi untuk KPI Zakki & Cindy.",
          icon: Bookmark,
        });
      }

      list.push({
        tone: "info",
        title: "Rekomendasi Distribusi Waktu",
        desc: "Jadwal publish reels di jam 12.00–13.00 WIB dan 18.30–20.00 WIB menunjukkan retensi penonton 3 detik tertinggi di akun Mr.Bob Kampung Inggris.",
        icon: Clock,
      });
    } else {
      // TikTok
      if (viralCount > 0) {
        list.push({
          tone: "good",
          title: "Momentum Konten Viral Terbentuk",
          desc: `Terdapat ${viralCount} konten yang berhasil menembus ambang viral (>100K views). Replikasi pola hook 3 detik dan tone naskah untuk video berikutnya.`,
          icon: Flame,
        });
      } else {
        list.push({
          tone: "warn",
          title: "Peluang Viralitas TikTok (>100K Views)",
          desc: "Belum ada konten yang tembus 100K views di periode ini. Fokuskan hook 3 detik pertama pada ekspresi dramatis atau punchline kontras.",
          icon: Lightbulb,
        });
      }

      list.push({
        tone: "info",
        title: "Retensi Penonton & Audio Trend",
        desc: "Gunakan potongan backsound audio yang sedang naik di FYP dan pertahankan cut editing setiap 1.5–2 detik untuk menjaga retensi hook 3s di atas 30%.",
        icon: Sparkles,
      });

      list.push({
        tone: "info",
        title: "Target Likes & Followers Mario",
        desc: "Konsistensi upload 1 video harian dengan format storytelling santai terbukti mempercepat akumulasi penambahan likes menuju target 100.000.",
        icon: Target,
      });
    }

    return list;
  }, [platform, avgER, viralCount, saveCount, shareCount]);

  return (
    <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400">
            <Sparkles className="size-4" />
          </div>
          <div>
            <h3 className="font-black text-sm text-main">
              Insight & Rekomendasi AI ({platform === "instagram" ? "Instagram" : "TikTok"})
            </h3>
            <p className="text-xs text-muted">
              Analisis cerdas berdasarkan capaian angka performa dan target KPI.
            </p>
          </div>
        </div>

        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30">
          AI Generated
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
        {insights.map((ins, i) => {
          const I = ins.icon;
          return (
            <div
              key={i}
              className={clsx(
                "p-4 rounded-2xl border transition-all space-y-2",
                ins.tone === "good"
                  ? "bg-emerald-500/5 border-emerald-500/30"
                  : ins.tone === "warn"
                  ? "bg-amber-500/5 border-amber-500/30"
                  : "bg-sunken/60 border-line"
              )}
            >
              <div className="flex items-center gap-2">
                <I
                  className={clsx(
                    "size-4 shrink-0",
                    ins.tone === "good"
                      ? "text-emerald-700 dark:text-emerald-400"
                      : ins.tone === "warn"
                      ? "text-amber-500"
                      : "text-kobalt"
                  )}
                />
                <h4 className="font-black text-xs text-main">{ins.title}</h4>
              </div>
              <p className="text-[11px] text-muted leading-relaxed font-medium">
                {ins.desc}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
