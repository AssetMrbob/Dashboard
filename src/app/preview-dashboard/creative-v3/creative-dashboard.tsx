"use client";

import { PhoneMore } from "@/components/spv3/phone-more";
import { useMemo, useState } from "react";
import Image from "next/image";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  ChevronsUpDown,
  Clock,
  ExternalLink,
  Eye,
  Flame,
  Images,
  Layers,
  MousePointerClick,
  Pencil,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  TrendingUp,
  Upload,
  Users,
  Video,
  X,
  Zap,
} from "lucide-react";
import {
  adsByAdvertiser,
  adsByCreator,
  adsByEditor,
  adsByFormat,
  adsByProduct,
  adsInsights,
  adsSummary,
  getAdCtr,
  getAdUploadDate,
  isNewContent,
  isWinningAd,
  normalizePostUrl,
  parseAdsCreativeCsv,
  selectMarketingAds,
  TARGET_CTR,
  type AdUploadDate,
  type AdsRow,
  type AdsSnapshot,
  type ContentAgeContext,
} from "@/lib/ads-creative";
import type { Profile } from "@/lib/types";
import { useSort, type SortGetters, type SortState } from "@/lib/use-sort";
import { BatangBaris, Donat, angka } from "@/components/performa/chart";
import { CustomDropdown } from "@/components/custom-dropdown";

const formatRibuan = (n: number) => angka(n);

type SnapshotMeta = Omit<AdsSnapshot, "rows">;

function pct(n: number, d = 2): string {
  return `${n.toFixed(d)}%`;
}

function matchMember(name: string, members: Profile[]): Profile | undefined {
  const clean = name.trim().toLowerCase();
  if (!clean) return undefined;
  return members.find(
    (m) =>
      m.nickname?.toLowerCase() === clean ||
      m.full_name?.toLowerCase() === clean ||
      m.full_name?.toLowerCase().includes(clean)
  );
}

function getAdThumbnail(r: AdsRow, thumbnails: Record<string, string>): string | null {
  const link = (r["LINK KONTEN"] || "").trim();
  const nama = (r["NAMA IKLAN"] || "").trim().toLowerCase();
  const norm = normalizePostUrl(link);
  if (thumbnails[nama]) return thumbnails[nama];
  if (norm && thumbnails[norm]) return thumbnails[norm];
  if (link && thumbnails[link]) return thumbnails[link];
  if (/\.(jpeg|jpg|png|webp|avif)($|\?)/i.test(link)) return link;
  const ytMatch = link.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  if (ytMatch) return `https://img.youtube.com/vi/${ytMatch[1]}/hqdefault.jpg`;
  return null;
}

function ThumbnailKonten({
  src,
  format,
  title,
  onClick,
}: {
  src: string | null;
  format: string;
  title?: string;
  onClick?: () => void;
}) {
  const [rusak, setRusak] = useState(false);
  const isVideo = /video|reel/i.test(format);
  const Ikon = isVideo ? Video : Images;

  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? "Klik untuk pratinjau konten"}
      className="group relative grid h-14 w-11 sm:h-16 sm:w-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-surface transition-all hover:border-kobalt hover:shadow-md cursor-pointer"
    >
      {src && !rusak ? (
        <Image
          src={src}
          alt=""
          fill
          sizes="64px"
          className="object-cover transition-transform group-hover:scale-105"
          onError={() => setRusak(true)}
        />
      ) : (
        <div className="flex flex-col items-center justify-center text-muted group-hover:text-kobalt">
          <Ikon className="size-5" />
        </div>
      )}
      <div className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/25 flex items-center justify-center">
        <Eye className="size-4 text-white opacity-0 transition-opacity group-hover:opacity-100 drop-shadow" />
      </div>
      <span className="absolute bottom-0 inset-x-0 bg-black/70 py-0.5 text-center text-[9px] font-bold text-white uppercase tracking-wider backdrop-blur-xs">
        {isVideo ? "Vid" : "Img"}
      </span>
    </button>
  );
}

function PilUrut({
  label,
  k,
  sort,
  onSort,
  className,
}: {
  label: string;
  k: string;
  sort: SortState;
  onSort: (k: string) => void;
  className?: string;
}) {
  const aktif = sort?.key === k;
  const Ikon = !aktif ? ChevronsUpDown : sort!.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={() => onSort(k)}
      aria-pressed={aktif}
      className={clsx(
        "tap inline-flex h-9 items-center justify-center gap-1 rounded-full border px-3 text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors",
        aktif
          ? "border-kobalt bg-kobalt text-white dark:text-black"
          : "border-control bg-surface text-main hover:border-kobalt hover:text-kobalt",
        className
      )}
    >
      {label}
      <Ikon className={clsx("size-3 shrink-0", !aktif && "opacity-50")} />
    </button>
  );
}

function TileBesar({
  judul,
  nilai,
  sub,
  catatan,
  ikon: Ikon,
  warnaIkon = "text-kobalt",
  badge,
}: {
  judul: string;
  nilai: React.ReactNode;
  sub?: string;
  catatan?: React.ReactNode;
  ikon?: React.ElementType;
  warnaIkon?: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className="card flex flex-col justify-between p-5 sm:p-6 transition-all hover:border-line-strong">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-muted">{judul}</span>
          <div className="flex items-center gap-2">
            {badge}
            {Ikon && (
              <div className={clsx("rounded-xl bg-surface-sunken p-2 border border-line", warnaIkon)}>
                <Ikon className="size-4" />
              </div>
            )}
          </div>
        </div>
        <div className="text-2xl sm:text-3xl font-black tracking-tight text-main">{nilai}</div>
        {sub && <p className="mt-1 text-xs text-muted font-medium">{sub}</p>}
      </div>
      {catatan && <div className="mt-4 pt-3 border-t border-line text-xs text-muted">{catatan}</div>}
    </div>
  );
}

function KartuStat({
  label,
  nilai,
  catatan,
  ikon: Ikon,
}: {
  label: string;
  nilai: React.ReactNode;
  catatan?: string;
  ikon?: React.ElementType;
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 transition-all hover:border-line-strong">
      <div className="flex items-center justify-between text-muted mb-1.5">
        <span className="text-xs font-semibold">{label}</span>
        {Ikon && <Ikon className="size-3.5 opacity-60" />}
      </div>
      <div className="text-xl font-extrabold text-main tabular-nums">{nilai}</div>
      {catatan && <p className="mt-1 text-[11px] text-muted line-clamp-1">{catatan}</p>}
    </div>
  );
}

function Kelompok({
  id,
  judul,
  keterangan,
  children,
  badge,
}: {
  id: string;
  judul: string;
  keterangan?: string;
  children: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg sm:text-xl font-black tracking-tight text-main">{judul}</h2>
          {badge}
        </div>
        {keterangan && <p className="text-xs text-muted">{keterangan}</p>}
      </div>
      {children}
    </section>
  );
}

function getEmbedInfo(link: string | null | undefined): { type: "instagram" | "facebook" | "tiktok" | "youtube" | "other"; url: string | null } {
  if (!link) return { type: "other", url: null };
  const raw = link.trim();

  // Instagram: /p/CODE/ or /reel/CODE/ or /tv/CODE/
  const igMatch = raw.match(/instagram\.com\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
  if (igMatch) {
    return {
      type: "instagram",
      url: `https://www.instagram.com/p/${igMatch[1]}/embed/`,
    };
  }

  // YouTube / Shorts
  const ytMatch = raw.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  if (ytMatch) {
    return {
      type: "youtube",
      url: `https://www.youtube.com/embed/${ytMatch[1]}`,
    };
  }

  // TikTok: /video/ID
  const ttMatch = raw.match(/tiktok\.com\/.*\/video\/([0-9]+)/i);
  if (ttMatch) {
    return {
      type: "tiktok",
      url: `https://www.tiktok.com/embed/v2/${ttMatch[1]}`,
    };
  }

  // Facebook Video / Watch / Post
  if (raw.includes("facebook.com") || raw.includes("fb.watch")) {
    if (raw.includes("/videos/") || raw.includes("/reel/") || raw.includes("fb.watch") || raw.includes("watch/?v=") || raw.includes("watch?v=")) {
      return {
        type: "facebook",
        url: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(raw)}&show_text=false`,
      };
    }
    return {
      type: "facebook",
      url: `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(raw)}&show_text=false`,
    };
  }

  return { type: "other", url: null };
}

function PreviewModal({
  ad,
  thumbnail,
  isNew,
  upload,
  crMember,
  edMember,
  onClose,
  onUpdateDate,
  onUpdateThumbnail,
}: {
  ad: AdsRow;
  thumbnail: string | null;
  isNew: boolean;
  upload: AdUploadDate;
  crMember?: Profile;
  edMember?: Profile;
  onClose: () => void;
  onUpdateDate?: (key: string, date: string) => void;
  onUpdateThumbnail?: (key: string, url: string | null) => void;
}) {
  const [editingDate, setEditingDate] = useState(false);
  const [inputDate, setInputDate] = useState(upload.isoDate || "");
  const [editingThumb, setEditingThumb] = useState(false);
  const [inputThumb, setInputThumb] = useState(thumbnail || "");

  const ctr = getAdCtr(ad);
  const isWin = ctr > TARGET_CTR && isNew;
  const isVideo = /video|reel/i.test(ad["FORMAT KONTEN"] || "");
  const impressions = Number(ad.IMPRESSION) || 0;
  const clicks = Number(ad["LINK CLICKS"]) || 0;
  const leads = Number(ad.LEADS) || 0;
  const reach = Number(ad.REACH) || 0;
  const thruplays = Number(ad.THRUPLAYS) || 0;
  const views3s = Number(ad["3S VIEWS"]) || 0;
  const hookRate = Number(ad["HOOK RATE %"]) || 0;
  const holdRate = Number(ad["HOLD RATE %"]) || 0;
  const playTime = Number(ad["AVERAGE PLAY TIME"]) || 0;
  const embed = getEmbedInfo(ad["LINK KONTEN"]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="card relative w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-2xl border border-line-strong">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-kobalt-soft px-2.5 py-1 text-xs font-bold text-kobalt border border-kobalt/30">
                {ad.ADVERTISER}
              </span>
              <span className="rounded-lg bg-surface-sunken px-2.5 py-1 text-xs font-semibold text-main border border-line">
                {ad.PRODUK}
              </span>
              <span className="rounded-lg bg-surface-sunken px-2.5 py-1 text-xs font-semibold text-main border border-line">
                {ad["FORMAT KONTEN"] || "Format"}
              </span>
              {isWin ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 text-xs font-extrabold">
                  <Flame className="size-3.5" /> Winning Baru
                </span>
              ) : ctr > TARGET_CTR && !isNew ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 px-2.5 py-1 text-xs font-bold">
                  <RotateCcw className="size-3.5" /> Konten Lama (CTR {pct(ctr)})
                </span>
              ) : isNew ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 px-2.5 py-1 text-xs font-bold">
                  <Sparkles className="size-3.5" /> Konten Baru
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-lg bg-surface-sunken text-muted border border-line px-2 py-0.5 text-xs font-medium">
                  <RotateCcw className="size-3" /> Konten Lama
                </span>
              )}
            </div>
            <h3 className="text-lg font-black text-main leading-snug pt-1">{ad["NAMA IKLAN"] || "Tanpa Nama Iklan"}</h3>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted pt-0.5">
              {!editingDate ? (
                <span className="inline-flex items-center gap-1 font-bold text-main">
                  <Calendar className="size-3 text-kobalt" />
                  Diupload: <strong className="text-kobalt font-black">{upload.formatted}</strong>
                  {onUpdateDate && (
                    <button
                      type="button"
                      onClick={() => setEditingDate(true)}
                      className="ml-1 text-[10px] text-kobalt hover:underline cursor-pointer inline-flex items-center gap-0.5 font-bold"
                      title="Koreksi tanggal upload asli di medsos"
                    >
                      <Pencil className="size-2.5" /> Ubah
                    </button>
                  )}
                </span>
              ) : (
                <div className="inline-flex items-center gap-1.5 bg-surface-sunken px-2 py-1 rounded-lg border border-kobalt">
                  <span className="text-[10px] font-bold text-muted">Tanggal Upload:</span>
                  <input
                    type="date"
                    value={inputDate}
                    onChange={(e) => setInputDate(e.target.value)}
                    className="text-xs bg-surface border border-line rounded px-1.5 py-0.5 text-main focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (inputDate && onUpdateDate) {
                        onUpdateDate(ad["NAMA IKLAN"] || ad["LINK KONTEN"], inputDate);
                        setEditingDate(false);
                      }
                    }}
                    className="btn btn-primary text-[10px] px-2 py-0.5 font-bold"
                  >
                    Simpan
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingDate(false)}
                    className="btn btn-outline text-[10px] px-2 py-0.5"
                  >
                    Batal
                  </button>
                </div>
              )}
              <span>·</span>
              <span>Iklan berjalan: <strong className="text-main">{ad["PERIODE MULAI"]}</strong></span>
              <span>·</span>
              <span className={isNew ? "text-indigo-400 font-bold" : "text-amber-400 font-bold"}>
                {isNew ? "✨ Materi Baru" : `🔄 Materi Lama (Dibuat ${upload.monthYear})`}
              </span>
            </div>
            {ad.CAMPAIGN && <p className="text-[11px] text-muted line-clamp-1">Campaign: {ad.CAMPAIGN}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-muted hover:bg-surface-sunken hover:text-main cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Media / Visual Box */}
        <div className="space-y-2">
          <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-line bg-surface-sunken flex items-center justify-center">
            {thumbnail ? (
              <Image src={thumbnail} alt="" fill sizes="600px" className="object-contain" />
            ) : (embed.type === "instagram" || embed.type === "tiktok" || embed.type === "youtube") && embed.url ? (
              <iframe
                src={embed.url}
                className="w-full h-full border-0 rounded-2xl"
                allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                allowFullScreen
              />
            ) : (
              <div className="flex flex-col items-center gap-3 text-center p-6 max-w-md">
                <div className="grid size-14 place-items-center rounded-2xl bg-kobalt-soft text-kobalt border border-kobalt/30">
                  {isVideo ? <Video className="size-7" /> : <Images className="size-7" />}
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-extrabold text-main">
                    {embed.type === "facebook" ? "Konten Video Facebook" : "Pratinjau Media Sosial"}
                  </p>
                  <p className="text-xs text-muted">
                    {embed.type === "facebook"
                      ? "Facebook membatasi pemutaran langsung di dalam iframe tanpa login akun."
                      : "Pratinjau visual langsung tidak ada di CSV export bawaan Ads Manager."}
                  </p>
                </div>
                {ad["LINK KONTEN"] && (
                  <a
                    href={ad["LINK KONTEN"]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tap inline-flex items-center gap-2 rounded-full bg-kobalt px-5 py-2.5 text-xs font-black text-white hover:opacity-90 shadow-sm cursor-pointer"
                  >
                    <span>Buka Video Asli di {embed.type === "facebook" ? "Facebook" : "Medsos"}</span>
                    <ExternalLink className="size-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Pengaturan Thumbnail Kustom & Link Sumber */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
            {ad["LINK KONTEN"] ? (
              <a
                href={ad["LINK KONTEN"]}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-muted hover:text-kobalt font-semibold transition-colors"
              >
                <ExternalLink className="size-3.5" />
                <span>Link Asli Konten Iklan</span>
              </a>
            ) : <span />}

            {onUpdateThumbnail && (
              <div>
                {!editingThumb ? (
                  <button
                    type="button"
                    onClick={() => {
                      setInputThumb(thumbnail || "");
                      setEditingThumb(true);
                    }}
                    className="inline-flex items-center gap-1.5 text-muted hover:text-kobalt font-bold cursor-pointer transition-colors"
                  >
                    <Images className="size-3.5 text-kobalt" />
                    <span>{thumbnail ? "Ganti Thumbnail" : "+ Pasang URL Thumbnail"}</span>
                  </button>
                ) : (
                  <div className="inline-flex flex-wrap items-center gap-1.5 bg-surface-sunken p-1.5 rounded-xl border border-line">
                    <input
                      type="url"
                      placeholder="https://... URL gambar thumbnail (jpg/png)"
                      value={inputThumb}
                      onChange={(e) => setInputThumb(e.target.value)}
                      className="text-xs bg-surface border border-line rounded-lg px-2 py-1 text-main w-60 sm:w-72 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateThumbnail(ad["NAMA IKLAN"] || ad["LINK KONTEN"], inputThumb.trim() || null);
                        setEditingThumb(false);
                      }}
                      className="btn btn-primary text-xs px-2.5 py-1 font-bold"
                    >
                      Simpan
                    </button>
                    {thumbnail && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateThumbnail(ad["NAMA IKLAN"] || ad["LINK KONTEN"], null);
                          setInputThumb("");
                          setEditingThumb(false);
                        }}
                        className="btn btn-danger text-xs px-2 py-1"
                      >
                        Hapus
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingThumb(false)}
                      className="btn btn-outline text-xs px-2 py-1"
                    >
                      Batal
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Metrik Konten Grid */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted">Performa Konten & Audiens</h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-line bg-surface p-3">
              <span className="text-[11px] text-muted">CTR %</span>
              <div
                className={clsx(
                  "text-xl font-black tabular-nums mt-0.5",
                  ctr > TARGET_CTR ? "text-emerald-400" : "text-main"
                )}
              >
                {pct(ctr)}
              </div>
              <span className="text-[10px] text-muted">{ctr > TARGET_CTR ? "✓ Lolos Target >1%" : "Target: >1%"}</span>
            </div>

            <div className="rounded-xl border border-line bg-surface p-3">
              <span className="text-[11px] text-muted">Hook Rate 3s</span>
              <div className="text-xl font-black text-main tabular-nums mt-0.5">
                {hookRate > 0 ? pct(hookRate, 1) : "–"}
              </div>
              <span className="text-[10px] text-muted">Daya tarik pembuka</span>
            </div>

            <div className="rounded-xl border border-line bg-surface p-3">
              <span className="text-[11px] text-muted">Klik Link</span>
              <div className="text-xl font-black text-main tabular-nums mt-0.5">{formatRibuan(clicks)}</div>
              <span className="text-[10px] text-muted">Respon klik iklan</span>
            </div>

            <div className="rounded-xl border border-line bg-surface p-3">
              <span className="text-[11px] text-muted">Leads (Hasil)</span>
              <div className="text-xl font-black text-main tabular-nums mt-0.5">{formatRibuan(leads)}</div>
              <span className="text-[10px] text-muted">
                {clicks > 0 ? `${((leads / clicks) * 100).toFixed(1)}% konversi` : "Konversi konten"}
              </span>
            </div>

            <div className="rounded-xl border border-line bg-surface p-3">
              <span className="text-[11px] text-muted">Hold Rate %</span>
              <div className="text-lg font-bold text-main tabular-nums mt-0.5">
                {holdRate > 0 ? pct(holdRate, 1) : "–"}
              </div>
              <span className="text-[10px] text-muted">Retensi penonton</span>
            </div>

            <div className="rounded-xl border border-line bg-surface p-3">
              <span className="text-[11px] text-muted">Rata-rata Tonton</span>
              <div className="text-lg font-bold text-main tabular-nums mt-0.5">
                {playTime > 0 ? `${playTime.toFixed(1)} dtk` : "–"}
              </div>
              <span className="text-[10px] text-muted">Durasi tontonan</span>
            </div>

            <div className="rounded-xl border border-line bg-surface p-3">
              <span className="text-[11px] text-muted">Total Impresi</span>
              <div className="text-lg font-bold text-main tabular-nums mt-0.5">{formatRibuan(impressions)}</div>
              <span className="text-[10px] text-muted">Tayangan materi</span>
            </div>

            <div className="rounded-xl border border-line bg-surface p-3">
              <span className="text-[11px] text-muted">Jangkauan (Reach)</span>
              <div className="text-lg font-bold text-main tabular-nums mt-0.5">{formatRibuan(reach)}</div>
              <span className="text-[10px] text-muted">Akun unik</span>
            </div>

            {isVideo && (
              <>
                <div className="rounded-xl border border-line bg-surface p-3">
                  <span className="text-[11px] text-muted">ThruPlays (15s+)</span>
                  <div className="text-lg font-bold text-main tabular-nums mt-0.5">{formatRibuan(thruplays)}</div>
                  <span className="text-[10px] text-muted">Tonton tuntas / &gt;15s</span>
                </div>
                <div className="rounded-xl border border-line bg-surface p-3">
                  <span className="text-[11px] text-muted">3s Views</span>
                  <div className="text-lg font-bold text-main tabular-nums mt-0.5">{formatRibuan(views3s)}</div>
                  <span className="text-[10px] text-muted">Tayangan 3 detik awal</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Tim PIC & Link */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-muted">
            {ad.CREATOR && (
              <div>
                <span>Creator: </span>
                <span className="font-bold text-main">
                  {ad.CREATOR} {crMember && `(@${crMember.nickname})`}
                </span>
              </div>
            )}
            {ad.EDITOR && (
              <div>
                <span>Editor: </span>
                <span className="font-bold text-main">
                  {ad.EDITOR} {edMember && `(@${edMember.nickname})`}
                </span>
              </div>
            )}
          </div>

          {ad["LINK KONTEN"] && (
            <a
              href={ad["LINK KONTEN"]}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline text-xs inline-flex items-center gap-1.5 font-bold"
            >
              Lihat Konten Asli <ExternalLink className="size-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

const TAB_NAV: [string, string][] = [
  ["ringkasan", "Ringkasan"],
  ["efektivitas", "Efektivitas Konten"],
  ["kreatif", "Kreatif & Video"],
  ["advertiser-produk", "Advertiser & Produk"],
  ["creator-editor", "Creator & Editor"],
  ["daftar", "Daftar Iklan"],
];

export function CreativeDashboard({
  snapshot,
  history,
  members = [],
  canImport,
  prevPeriodStart = null,
  olderLinks = [],
  thumbnails = {},
  publishedDates = {},
}: {
  snapshot: AdsSnapshot | null;
  history: SnapshotMeta[];
  members?: Profile[];
  canImport: boolean;
  prevPeriodStart?: string | null;
  olderLinks?: string[];
  thumbnails?: Record<string, string>;
  publishedDates?: Record<string, string>;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [csvStatus, setCsvStatus] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [selectedAd, setSelectedAd] = useState<AdsRow | null>(null);

  // Set URL konten lama (diupload 2+ periode lalu)
  const olderLinkSet = useMemo(() => {
    const s = new Set<string>();
    for (const link of olderLinks) {
      if (link) {
        s.add(link.trim());
        s.add(normalizePostUrl(link));
      }
    }
    return s;
  }, [olderLinks]);

  // Tanggal upload manual / koreksi user yang tersimpan di localStorage
  const [customDates, setCustomDates] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const stored = localStorage.getItem("ads_custom_upload_dates");
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  const handleUpdateUploadDate = (key: string, isoDate: string) => {
    setCustomDates((prev) => {
      const next = { ...prev, [key.trim().toLowerCase()]: isoDate };
      try {
        localStorage.setItem("ads_custom_upload_dates", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Thumbnail kustom yang tersimpan di localStorage
  const [customThumbnails, setCustomThumbnails] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const stored = localStorage.getItem("ads_custom_thumbnails");
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  const handleUpdateThumbnail = (key: string, url: string | null) => {
    setCustomThumbnails((prev) => {
      const next = { ...prev };
      const k = key.trim().toLowerCase();
      if (!url) {
        delete next[k];
      } else {
        next[k] = url.trim();
      }
      try {
        localStorage.setItem("ads_custom_thumbnails", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const mergedThumbnails = useMemo(() => {
    return { ...thumbnails, ...customThumbnails };
  }, [thumbnails, customThumbnails]);

  const ageCtx: ContentAgeContext = useMemo(
    () => ({
      olderLinkSet,
      prevPeriodStart: prevPeriodStart ?? undefined,
      urlToPublishedAt: publishedDates,
      customUploadDates: customDates,
    }),
    [olderLinkSet, prevPeriodStart, publishedDates, customDates]
  );

  // Iklan yang relevan untuk marketing: semua Ryant + Holiday dari Khabib
  const marketingAds = useMemo(
    () => (snapshot ? selectMarketingAds(snapshot.rows) : []),
    [snapshot]
  );

  // Summary performa konten
  const summary = useMemo(() => adsSummary(marketingAds, ageCtx), [marketingAds, ageCtx]);

  // Breakdown aggregasi konten
  const advertisers = useMemo(() => adsByAdvertiser(marketingAds, ageCtx), [marketingAds, ageCtx]);
  const formats = useMemo(() => adsByFormat(marketingAds, ageCtx), [marketingAds, ageCtx]);
  const products = useMemo(() => adsByProduct(marketingAds, ageCtx), [marketingAds, ageCtx]);
  const creators = useMemo(() => adsByCreator(marketingAds, ageCtx), [marketingAds, ageCtx]);
  const editors = useMemo(() => adsByEditor(marketingAds, ageCtx), [marketingAds, ageCtx]);
  const insights = useMemo(() => adsInsights(marketingAds, ageCtx), [marketingAds, ageCtx]);

  // Donut 1: Distribusi Efektivitas Konten Baru (CTR > 1% vs 0.7-1% vs <0.7%)
  const dataDonatEfektivitas = useMemo(() => {
    const newAds = marketingAds.filter((r) => isNewContent(r, ageCtx));
    const win = newAds.filter((r) => getAdCtr(r) > TARGET_CTR).length;
    const mid = newAds.filter((r) => {
      const c = getAdCtr(r);
      return c >= 0.7 && c <= TARGET_CTR;
    }).length;
    const low = newAds.length - win - mid;

    return [
      { nama: "Winning Baru (CTR > 1%)", nilai: win, warna: "#10b981" },
      { nama: "Potensial (CTR 0.7–1%)", nilai: mid, warna: "#6366f1" },
      { nama: "Perlu Optimasi (< 0.7%)", nilai: low, warna: "#f59e0b" },
    ].filter((d) => d.nilai > 0);
  }, [marketingAds, ageCtx]);

  // Donut 2: Kontribusi Klik Link per Format Konten
  const dataDonatFormatKlik = useMemo(() => {
    const colors = ["#2563eb", "#10b981", "#8b5cf6", "#f59e0b", "#ec4899", "#06b6d4"];
    return formats
      .filter((f) => f.clicks > 0)
      .map((f, i) => ({
        nama: f.format,
        nilai: f.clicks,
        warna: colors[i % colors.length],
      }));
  }, [formats]);

  // Bar Chart: Perbandingan Hook Rate 3s & CTR per Format
  const dataBatangHookFormat = useMemo(() => {
    return formats
      .filter((f) => f.avgHookRate > 0)
      .map((f) => ({
        label: f.format,
        nilai: f.avgHookRate,
        teks: `${f.avgHookRate.toFixed(1)}%`,
      }));
  }, [formats]);

  // Filter & Search untuk Tabel Iklan
  const [filterText, setFilterText] = useState("");
  const [filterAdv, setFilterAdv] = useState("SEMUA");
  const [filterFormat, setFilterFormat] = useState("SEMUA");
  const [filterProduct, setFilterProduct] = useState("SEMUA");
  const [filterUploadMonth, setFilterUploadMonth] = useState("SEMUA");
  const [filterPill, setFilterPill] = useState<
    "semua" | "winning-baru" | "konten-baru" | "semua-winning" | "konten-lama" | "aktif" | "ada-lead"
  >("winning-baru");

  const [page, setPage] = useState(1);
  const pageSize = 20;

  // Daftar semua bulan upload konten yang ditemukan dari teks campaign/nama
  const uploadMonths = useMemo(() => {
    const counts = new Map<string, { label: string; key: string; count: number }>();
    for (const r of marketingAds) {
      const u = getAdUploadDate(r, ageCtx);
      const curr = counts.get(u.monthKey) ?? { label: u.monthYear, key: u.monthKey, count: 0 };
      curr.count += 1;
      counts.set(u.monthKey, curr);
    }
    return [...counts.values()].sort((a, b) => b.key.localeCompare(a.key));
  }, [marketingAds, ageCtx]);

  const filteredAds = useMemo(() => {
    return marketingAds.filter((r) => {
      const isNew = isNewContent(r, ageCtx);
      const isWin = isWinningAd(r, ageCtx);
      const ctr = getAdCtr(r);

      if (filterPill === "winning-baru" && !isWin) return false;
      if (filterPill === "konten-baru" && !isNew) return false;
      if (filterPill === "semua-winning" && ctr <= TARGET_CTR) return false;
      if (filterPill === "konten-lama" && isNew) return false;
      if (filterPill === "aktif" && r.STATUS.trim().toUpperCase() !== "ACTIVE") return false;
      if (filterPill === "ada-lead" && !(Number(r.LEADS) > 0)) return false;

      // Filter Utama: Bulan Upload Konten (bukan waktu diiklankan)
      if (filterUploadMonth !== "SEMUA") {
        const u = getAdUploadDate(r, ageCtx);
        if (u.monthKey !== filterUploadMonth && u.monthYear !== filterUploadMonth) return false;
      }

      if (filterAdv !== "SEMUA" && r.ADVERTISER.trim().toUpperCase() !== filterAdv) return false;
      if (filterFormat !== "SEMUA" && (r["FORMAT KONTEN"] || "Lainnya").trim() !== filterFormat) return false;
      if (filterProduct !== "SEMUA" && (r.PRODUK || "Lainnya").trim() !== filterProduct) return false;

      if (filterText.trim()) {
        const q = filterText.toLowerCase();
        const nama = (r["NAMA IKLAN"] || "").toLowerCase();
        const campaign = (r.CAMPAIGN || "").toLowerCase();
        const cr = (r.CREATOR || "").toLowerCase();
        const ed = (r.EDITOR || "").toLowerCase();
        if (!nama.includes(q) && !campaign.includes(q) && !cr.includes(q) && !ed.includes(q)) return false;
      }

      return true;
    });
  }, [marketingAds, filterPill, filterUploadMonth, filterAdv, filterFormat, filterProduct, filterText, ageCtx]);

  // Akumulasi Total untuk Baris yang Sedang Terfilter
  const filteredTotals = useMemo(() => {
    return filteredAds.reduce(
      (acc, r) => {
        acc.impressions += Number(r.IMPRESSION) || 0;
        acc.clicks += Number(r["LINK CLICKS"]) || 0;
        acc.leads += Number(r.LEADS) || 0;
        acc.reach += Number(r.REACH) || 0;
        return acc;
      },
      { impressions: 0, clicks: 0, leads: 0, reach: 0 }
    );
  }, [filteredAds]);
  const filteredAvgCtr = filteredTotals.impressions > 0 ? (filteredTotals.clicks / filteredTotals.impressions) * 100 : 0;

  // Sort State
  const sortGetters: SortGetters<AdsRow> = useMemo(
    () => ({
      ctr: (r: AdsRow) => getAdCtr(r),
      hook: (r: AdsRow) => Number(r["HOOK RATE %"]) || 0,
      hold: (r: AdsRow) => Number(r["HOLD RATE %"]) || 0,
      clicks: (r: AdsRow) => Number(r["LINK CLICKS"]) || 0,
      leads: (r: AdsRow) => Number(r.LEADS) || 0,
      impressions: (r: AdsRow) => Number(r.IMPRESSION) || 0,
      reach: (r: AdsRow) => Number(r.REACH) || 0,
    }),
    []
  );

  const { sort, toggle: toggleSort, sorted: sortedAds } = useSort<AdsRow>(filteredAds, sortGetters);

  const totalPages = Math.ceil(sortedAds.length / pageSize) || 1;
  const pagedAds = useMemo(() => {
    const start = (page - 1) * pageSize;
    return sortedAds.slice(start, start + pageSize);
  }, [sortedAds, page, pageSize]);

  // Top Video Hook Table
  const topHookVideos = useMemo(() => {
    return marketingAds
      .filter((r) => Number(r["HOOK RATE %"]) > 0)
      .sort((a, b) => Number(b["HOOK RATE %"]) - Number(a["HOOK RATE %"]))
      .slice(0, 5);
  }, [marketingAds]);

  const handleImportCsv = async () => {
    if (!csvText.trim()) {
      setCsvStatus("Pilih atau tempelkan isi CSV terlebih dahulu.");
      return;
    }
    setImporting(true);
    setCsvStatus(null);
    try {
      const parsed = parseAdsCreativeCsv(csvText);
      const rows = selectMarketingAds(parsed.rows);
      if (rows.length === 0) throw new Error("CSV belum berisi iklan Ryant atau iklan Holiday dari Khabib.");
      const { data, error } = await createClient().rpc("ingest_ads_creative", {
        p_start: parsed.start,
        p_end: parsed.end,
        p_rows: rows,
      });
      if (error) throw error;
      setCsvStatus(`Sukses mengimpor ${data ?? rows.length} baris iklan!`);
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (err: unknown) {
      setCsvStatus(err instanceof Error ? err.message : "Gagal mengimpor CSV.");
    } finally {
      setImporting(false);
    }
  };

  const pctWinningNew =
    summary.newAdsCount > 0 ? ((summary.winningCtr / summary.newAdsCount) * 100).toFixed(1) : "0";

  return (
    <div className="performa space-y-6">
      {/* HEADER UTAMA */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-line pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-main">Creative Iklan</h1>
            <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-xs font-black text-emerald-400">
              Target CTR &gt; 1%
            </span>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-muted">
            Evaluasi kualitas materi iklan, rasio klik (CTR), daya pikat hook 3 detik, dan retensi penonton.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {history.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Calendar className="size-4 text-muted" />
              <CustomDropdown
                value={snapshot?.id ? String(snapshot.id) : ""}
                onChange={(val: string | null) => {
                  if (val) window.location.search = `?s=${val}`;
                }}
                options={history.map((h) => ({
                  value: String(h.id),
                  label: `${h.period_start} s/d ${h.period_end}`,
                }))}
                className="w-48 text-xs font-semibold"
              />
            </div>
          )}

          {canImport && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="btn btn-outline text-xs inline-flex items-center gap-1.5"
            >
              <Upload className="size-3.5" />
              <span>Impor CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* 5 HERO METRIC CARDS (FOKUS 100% KONTEN: WINNING CTR, TOTAL IMPRESI, HOOK RATE, KLIK, KONVERSI) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {/* HERO 1: WINNING CONTENT BARU */}
        <div className="card relative overflow-hidden p-5 border-emerald-500/30 bg-emerald-500/5">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-emerald-400 mb-2">
            <span className="flex items-center gap-1.5">
              <Flame className="size-4" />
              Winning Baru
            </span>
            <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black">CTR &gt; 1%</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-black text-main tabular-nums">{summary.winningCtr}</span>
            <span className="text-xs font-bold text-muted">dari {summary.newAdsCount} baru</span>
          </div>
          <p className="mt-2 text-xs text-muted">
            <strong className="text-emerald-400 font-extrabold">{pctWinningNew}%</strong> konten baru capai target.
            {summary.winningCtrTotal > summary.winningCtr && (
              <span className="block mt-0.5 text-[11px] text-muted">
                (+{summary.winningCtrTotal - summary.winningCtr} lama stabil &gt; 1%)
              </span>
            )}
          </p>
        </div>

        {/* HERO 2: TOTAL IMPRESI KONTEN */}
        <TileBesar
          judul="Total Impresi"
          nilai={formatRibuan(summary.impressions)}
          sub={`${formatRibuan(summary.reach)} jangkauan akun unik`}
          ikon={Eye}
          warnaIkon="text-kobalt"
          badge={
            <span className="rounded-md bg-kobalt-soft px-2 py-0.5 text-[10px] font-black text-kobalt">
              {summary.ads} Iklan
            </span>
          }
          catatan={
            <span>
              Total tayangan seluruh materi promosi ke audiens
            </span>
          }
        />

        {/* HERO 3: RATA-RATA CTR KONTEN */}
        <TileBesar
          judul="Rata-rata CTR Konten"
          nilai={pct(summary.ctr)}
          sub={`Total ${formatRibuan(summary.clicks)} klik dari ${formatRibuan(summary.impressions)} tayang`}
          ikon={Zap}
          warnaIkon="text-kobalt"
          badge={
            summary.ctr >= TARGET_CTR ? (
              <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-400">
                Memenuhi Target
              </span>
            ) : (
              <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-black text-amber-400">
                Target: &gt; 1%
              </span>
            )
          }
          catatan={
            <span>
              Target winning minimal <strong className="text-main">1.00%</strong> rasio klik link
            </span>
          }
        />

        {/* HERO 4: DAYA PIKAT VIDEO (HOOK RATE 3S) */}
        <TileBesar
          judul="Daya Pikat Hook 3s"
          nilai={summary.avgHookRate > 0 ? pct(summary.avgHookRate, 1) : "–"}
          sub={`Hold: ${summary.avgHoldRate > 0 ? pct(summary.avgHoldRate, 1) : "–"} · Tonton: ${summary.avgPlayTime > 0 ? `${summary.avgPlayTime.toFixed(1)}s` : "–"}`}
          ikon={Play}
          warnaIkon="text-indigo-400"
          catatan={
            <span>
              <strong className="text-main">{formatRibuan(summary.views3s)}</strong> penonton tahan di 3 detik awal
            </span>
          }
        />

        {/* HERO 5: RESPON AUDIENS & KONVERSI */}
        <TileBesar
          judul="Respon Audiens & Leads"
          nilai={`${formatRibuan(summary.leads)} Lead`}
          sub={`${formatRibuan(summary.clicks)} klik · ${formatRibuan(summary.reach)} jangkauan`}
          ikon={MousePointerClick}
          warnaIkon="text-emerald-400"
          catatan={
            <span>
              Konversi klik-ke-lead:{" "}
              <strong className="text-main">{summary.leadRate ? pct(summary.leadRate, 1) : "–"}</strong>
            </span>
          }
        />
      </div>

      {/* STICKY TAB NAVIGATION BAR */}
      <nav
        aria-label="Navigasi Analisis Creative"
        className="z-30 flex flex-wrap items-center gap-1.5 border-y border-line bg-surface/95 py-2.5 backdrop-blur-md md:sticky md:top-0 md:flex-nowrap md:overflow-x-auto"
      >
        {TAB_NAV.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className="tap inline-flex shrink-0 items-center rounded-full border border-control bg-surface px-3.5 py-1.5 text-xs font-bold text-main transition-all hover:border-kobalt hover:text-kobalt"
          >
            {label}
          </a>
        ))}
      </nav>

      {/* 1. SECTION: RINGKASAN & INSIGHT */}
      <Kelompok
        id="ringkasan"
        judul="Ringkasan Performa Konten"
        keterangan="Evaluasi komprehensif efektivitas konten kreatif"
      >
        {/* KARTU INSIGHT OTOMATIS */}
        {insights.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">Insight & Rekomendasi Kreatif</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {insights.map((ins, i) => {
                const borderClass =
                  ins.nada === "baik"
                    ? "border-emerald-500/40 bg-emerald-500/5 text-emerald-400"
                    : ins.nada === "peluang"
                    ? "border-indigo-500/40 bg-indigo-500/5 text-indigo-400"
                    : ins.nada === "perlu"
                    ? "border-amber-500/40 bg-amber-500/5 text-amber-400"
                    : "border-kobalt/40 bg-kobalt-soft text-kobalt";

                return (
                  <div key={i} className={clsx("rounded-2xl border p-4 transition-all hover:shadow-md", borderClass)}>
                    <div className="flex items-center gap-2 mb-1.5">
                      <Sparkles className="size-4 shrink-0" />
                      <h4 className="font-extrabold text-sm text-main">{ins.judul}</h4>
                    </div>
                    <p className="text-xs text-muted leading-relaxed">{ins.isi}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 8-STAT CONTENT GRID */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted">Statistik Produksi & Retensi Konten</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <KartuStat
              label="Total Iklan"
              nilai={formatRibuan(summary.ads)}
              catatan={`${summary.newAdsCount} baru · ${summary.evergreenAdsCount} lama`}
              ikon={Layers}
            />
            <KartuStat
              label="Link Konten Unik"
              nilai={formatRibuan(summary.links)}
              catatan="Postingan medsos dipakai"
              ikon={TrendingUp}
            />
            <KartuStat
              label="Total Impresi"
              nilai={formatRibuan(summary.impressions)}
              catatan="Total tayangan ke audiens"
              ikon={Eye}
            />
            <KartuStat
              label="Jangkauan (Reach)"
              nilai={formatRibuan(summary.reach)}
              catatan="Jumlah akun unik"
              ikon={Users}
            />
            <KartuStat
              label="Klik Link"
              nilai={formatRibuan(summary.clicks)}
              catatan={`CTR rata-rata ${pct(summary.ctr)}`}
              ikon={MousePointerClick}
            />
            <KartuStat
              label="Total Leads"
              nilai={formatRibuan(summary.leads)}
              catatan="Hasil konversi konten"
              ikon={CheckCircle2}
            />
            <KartuStat
              label="Video 3s Views"
              nilai={formatRibuan(summary.views3s)}
              catatan={`Hook rate ${pct(summary.avgHookRate, 1)}`}
              ikon={Video}
            />
            <KartuStat
              label="ThruPlays (15s+)"
              nilai={formatRibuan(summary.thruplays)}
              catatan={`Hold rate ${pct(summary.avgHoldRate, 1)}`}
              ikon={Play}
            />
          </div>
        </div>
      </Kelompok>

      {/* 2. SECTION: EFEKTIVITAS KONTEN (PENGGANTI DISTRIBUSI BELANJA) */}
      <Kelompok
        id="efektivitas"
        judul="Efektivitas Konten & Daya Tarik"
        keterangan="Distribusi kualitas CTR konten dan kontribusi klik per format"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Donut 1: Distribusi Efektivitas CTR Konten Baru */}
          <div className="card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <h3 className="font-extrabold text-sm text-main">Distribusi Efektivitas Konten Baru</h3>
              <span className="text-xs text-muted">Target CTR &gt; 1.00%</span>
            </div>
            {dataDonatEfektivitas.length > 0 ? (
              <Donat data={dataDonatEfektivitas} label="Efektivitas" satuan="konten" />
            ) : (
              <p className="py-8 text-center text-xs text-muted">Belum ada data efektivitas konten.</p>
            )}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-line text-center">
              <div className="rounded-xl bg-emerald-500/10 p-2 border border-emerald-500/20">
                <div className="text-xs font-bold text-emerald-400">Winning (&gt;1%)</div>
                <div className="text-lg font-black text-main mt-0.5">{summary.winningCtr}</div>
              </div>
              <div className="rounded-xl bg-indigo-500/10 p-2 border border-indigo-500/20">
                <div className="text-xs font-bold text-indigo-400">Potensial (0.7-1%)</div>
                <div className="text-lg font-black text-main mt-0.5">
                  {
                    marketingAds.filter(
                      (r) => isNewContent(r, ageCtx) && getAdCtr(r) >= 0.7 && getAdCtr(r) <= TARGET_CTR
                    ).length
                  }
                </div>
              </div>
              <div className="rounded-xl bg-amber-500/10 p-2 border border-amber-500/20">
                <div className="text-xs font-bold text-amber-400">Optimasi (&lt;0.7%)</div>
                <div className="text-lg font-black text-main mt-0.5">
                  {marketingAds.filter((r) => isNewContent(r, ageCtx) && getAdCtr(r) < 0.7).length}
                </div>
              </div>
            </div>
          </div>

          {/* Donut 2: Kontribusi Klik Link per Format Konten */}
          <div className="card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <h3 className="font-extrabold text-sm text-main">Kontribusi Klik Link per Format</h3>
              <span className="text-xs text-muted">Total {formatRibuan(summary.clicks)} Klik</span>
            </div>
            {dataDonatFormatKlik.length > 0 ? (
              <Donat data={dataDonatFormatKlik} label="Format" satuan="klik" />
            ) : (
              <p className="py-8 text-center text-xs text-muted">Belum ada data klik link per format.</p>
            )}
            <div className="pt-2 border-t border-line text-xs text-muted">
              Format video dan feed gambar menghasilkan daya tarik klik yang berbeda pada setiap audiens target.
            </div>
          </div>
        </div>

        {/* Perbandingan Hook Rate 3s per Format Konten */}
        {dataBatangHookFormat.length > 0 && (
          <div className="card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <h3 className="font-extrabold text-sm text-main">Perbandingan Hook Rate 3s per Format Video</h3>
              <span className="text-xs text-muted">Semakin tinggi semakin menahan scroll</span>
            </div>
            <BatangBaris data={dataBatangHookFormat} warna="#6366f1" />
          </div>
        )}
      </Kelompok>

      {/* 3. SECTION: KREATIF & VIDEO */}
      <Kelompok
        id="kreatif"
        judul="Kreatif & Retensi Video"
        keterangan="Evaluasi durasi tonton, hook rate, dan hold rate pada materi video"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <TileBesar
            judul="Rata-rata Hook Rate 3s"
            nilai={summary.avgHookRate > 0 ? pct(summary.avgHookRate, 1) : "–"}
            sub="Persentase audiens menonton minimal 3 detik"
            ikon={Eye}
            catatan="Kunci konten video: stop scroll di 3 detik awal"
          />
          <TileBesar
            judul="Rata-rata Hold Rate"
            nilai={summary.avgHoldRate > 0 ? pct(summary.avgHoldRate, 1) : "–"}
            sub="Rasio penonton yang terus bertahan"
            ikon={TrendingUp}
            catatan="Menunjukkan relevansi isi video hingga akhir"
          />
          <TileBesar
            judul="Rata-rata Durasi Tonton"
            nilai={summary.avgPlayTime > 0 ? `${summary.avgPlayTime.toFixed(1)} detik` : "–"}
            sub="Average play time per video view"
            ikon={Clock}
            catatan="Semakin panjang semakin tinggi minat audiens"
          />
        </div>

        {/* Tabel 5 Video Hook Terbaik */}
        {topHookVideos.length > 0 && (
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-line bg-surface-sunken">
              <div className="flex items-center gap-2">
                <Flame className="size-4 text-emerald-400" />
                <h3 className="font-extrabold text-sm text-main">Top 5 Video dengan Hook 3 Detik Terkuat</h3>
              </div>
              <span className="text-xs text-muted">Pola pembuka terbaik</span>
            </div>
            <div className="overflow-x-auto">
              <PhoneMore rows={topHookVideos.length}><table className="s3-stack w-full text-xs">
                <thead>
                  <tr className="border-b border-line bg-surface text-muted text-left">
                    <th className="px-4 py-2.5">Konten Video</th>
                    <th className="px-3 py-2.5">Produk</th>
                    <th className="px-3 py-2.5 text-right">Hook 3s</th>
                    <th className="px-3 py-2.5 text-right">Hold %</th>
                    <th className="px-3 py-2.5 text-right">Durasi Tonton</th>
                    <th className="px-3 py-2.5 text-right">CTR %</th>
                    <th className="px-3 py-2.5 text-right">Klik Link</th>
                    <th className="px-4 py-2.5 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {topHookVideos.map((v, idx) => {
                    const thumb = getAdThumbnail(v, mergedThumbnails);
                    const isNew = isNewContent(v, ageCtx);
                    const ctr = getAdCtr(v);
                    const isWin = ctr > TARGET_CTR && isNew;

                    return (
                      <tr key={idx} className="hover:bg-surface-sunken transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <ThumbnailKonten
                              src={thumb}
                              format={v["FORMAT KONTEN"] || "Video"}
                              onClick={() => setSelectedAd(v)}
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-main line-clamp-1">{v["NAMA IKLAN"] || "Iklan Video"}</p>
                              <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-muted">
                                <span>{v.ADVERTISER}</span>
                                {isWin ? (
                                  <span className="text-emerald-400 font-extrabold">· 🔥 Winning Baru</span>
                                ) : isNew ? (
                                  <span className="text-indigo-400 font-bold">· ✨ Baru</span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 font-semibold text-main">{v.PRODUK}</td>
                        <td className="px-3 py-3 text-right font-extrabold text-indigo-400">
                          {pct(Number(v["HOOK RATE %"]) || 0, 1)}
                        </td>
                        <td className="px-3 py-3 text-right text-muted">{pct(Number(v["HOLD RATE %"]) || 0, 1)}</td>
                        <td className="px-3 py-3 text-right text-muted">
                          {(Number(v["AVERAGE PLAY TIME"]) || 0).toFixed(1)} dtk
                        </td>
                        <td
                          className={clsx(
                            "px-3 py-3 text-right font-extrabold",
                            ctr > TARGET_CTR ? "text-emerald-400" : "text-main"
                          )}
                        >
                          {pct(ctr)}
                        </td>
                        <td className="px-3 py-3 text-right text-main font-semibold">
                          {formatRibuan(Number(v["LINK CLICKS"]) || 0)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => setSelectedAd(v)}
                            className="btn btn-outline text-xs px-2.5 py-1"
                          >
                            <Eye className="size-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table></PhoneMore>
            </div>
          </div>
        )}
      </Kelompok>

      {/* 4. SECTION: ADVERTISER & PRODUK */}
      <Kelompok
        id="advertiser-produk"
        judul="Performa Advertiser & Produk"
        keterangan="Perbandingan produksi dan efektivitas materi Ryant vs Khabib (Holiday) dan per produk"
      >
        {/* Ryant vs Khabib Side-by-Side Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {advertisers.map((adv) => (
            <div key={adv.name} className="card p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-xl bg-kobalt-soft p-2 text-kobalt border border-kobalt/30">
                    <Users className="size-4" />
                  </span>
                  <div>
                    <h3 className="font-black text-lg text-main">{adv.name}</h3>
                    <p className="text-xs text-muted">
                      {adv.name.toUpperCase() === "KHABIB" ? "Hanya Produk Holiday" : "Semua Produk Tim Marketing"}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-xs font-black text-emerald-400">
                  {adv.winningCtr} Winning Baru
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                <div className="rounded-xl bg-surface-sunken p-2.5 border border-line">
                  <span className="text-[10px] text-muted font-bold">TOTAL IMPRESI</span>
                  <div className="text-base font-black text-kobalt mt-0.5">{formatRibuan(adv.impressions)}</div>
                  <span className="text-[10px] text-muted">tayangan</span>
                </div>
                <div className="rounded-xl bg-surface-sunken p-2.5 border border-line">
                  <span className="text-[10px] text-muted font-bold">TOTAL IKLAN</span>
                  <div className="text-base font-extrabold text-main mt-0.5">{adv.ads}</div>
                  <span className="text-[10px] text-muted">{adv.newAdsCount} baru</span>
                </div>
                <div className="rounded-xl bg-surface-sunken p-2.5 border border-line">
                  <span className="text-[10px] text-muted font-bold">RATA-RATA CTR</span>
                  <div
                    className={clsx(
                      "text-base font-extrabold mt-0.5",
                      adv.ctr > TARGET_CTR ? "text-emerald-400" : "text-main"
                    )}
                  >
                    {pct(adv.ctr)}
                  </div>
                  <span className="text-[10px] text-muted">{formatRibuan(adv.clicks)} klik</span>
                </div>
                <div className="rounded-xl bg-surface-sunken p-2.5 border border-line">
                  <span className="text-[10px] text-muted font-bold">HOOK RATE 3S</span>
                  <div className="text-base font-extrabold text-indigo-400 mt-0.5">
                    {adv.avgHookRate > 0 ? pct(adv.avgHookRate, 1) : "–"}
                  </div>
                  <span className="text-[10px] text-muted">daya pikat</span>
                </div>
                <div className="rounded-xl bg-surface-sunken p-2.5 border border-line">
                  <span className="text-[10px] text-muted font-bold">LEADS</span>
                  <div className="text-base font-extrabold text-main mt-0.5">{formatRibuan(adv.leads)}</div>
                  <span className="text-[10px] text-muted">{pct(adv.leadShare, 1)} total</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Tabel Rekap Advertiser */}
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-line bg-surface-sunken flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-sm text-main">Rekap Kinerja per Advertiser</h3>
              <p className="text-xs text-muted">Perbandingan total impresi, winning materi, CTR dan leads antar advertiser</p>
            </div>
            <span className="rounded-full bg-kobalt-soft px-2.5 py-0.5 text-xs font-bold text-kobalt">
              {advertisers.length} Advertiser
            </span>
          </div>
          <div className="overflow-x-auto">
            <PhoneMore rows={advertisers.length}><table className="s3-stack w-full text-xs">
              <thead>
                <tr className="border-b border-line bg-surface text-muted text-left font-bold">
                  <th className="px-4 py-2.5">Advertiser</th>
                  <th className="px-3 py-2.5 text-right">Total Iklan</th>
                  <th className="px-3 py-2.5 text-right">Konten Baru</th>
                  <th className="px-3 py-2.5 text-right">Winning Baru</th>
                  <th className="px-3 py-2.5 text-right font-black text-main">Total Impresi</th>
                  <th className="px-3 py-2.5 text-right">Rata-rata CTR</th>
                  <th className="px-3 py-2.5 text-right">Hook 3s</th>
                  <th className="px-3 py-2.5 text-right">Klik Link</th>
                  <th className="px-4 py-2.5 text-right">Total Leads</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {advertisers.map((adv) => (
                  <tr key={adv.name} className="hover:bg-surface-sunken transition-colors">
                    <td className="px-4 py-3 font-bold text-main">{adv.name}</td>
                    <td className="px-3 py-3 text-right text-muted">{adv.ads}</td>
                    <td className="px-3 py-3 text-right text-main font-semibold">{adv.newAdsCount}</td>
                    <td className="px-3 py-3 text-right font-extrabold text-emerald-400">
                      {adv.winningCtr > 0 ? `🔥 ${adv.winningCtr}` : "0"}
                    </td>
                    <td className="px-3 py-3 text-right font-black text-kobalt tabular-nums">
                      {formatRibuan(adv.impressions)}
                    </td>
                    <td
                      className={clsx(
                        "px-3 py-3 text-right font-bold tabular-nums",
                        adv.ctr > TARGET_CTR ? "text-emerald-400" : "text-main"
                      )}
                    >
                      {pct(adv.ctr)}
                    </td>
                    <td className="px-3 py-3 text-right text-indigo-400 tabular-nums">
                      {adv.avgHookRate > 0 ? pct(adv.avgHookRate, 1) : "–"}
                    </td>
                    <td className="px-3 py-3 text-right text-muted tabular-nums">
                      {formatRibuan(adv.clicks)}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-main tabular-nums">
                      {formatRibuan(adv.leads)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-line bg-surface-sunken font-extrabold text-main">
                  <td className="px-4 py-2.5">Total Semua Advertiser</td>
                  <td className="px-3 py-2.5 text-right text-muted">{summary.ads}</td>
                  <td className="px-3 py-2.5 text-right text-muted">{summary.newAdsCount}</td>
                  <td className="px-3 py-2.5 text-right text-emerald-400">🔥 {summary.winningCtr}</td>
                  <td className="px-3 py-2.5 text-right text-kobalt font-black">{formatRibuan(summary.impressions)}</td>
                  <td className="px-3 py-2.5 text-right text-muted">{pct(summary.ctr)}</td>
                  <td className="px-3 py-2.5 text-right text-indigo-400">{summary.avgHookRate > 0 ? pct(summary.avgHookRate, 1) : "–"}</td>
                  <td className="px-3 py-2.5 text-right text-muted">{formatRibuan(summary.clicks)}</td>
                  <td className="px-4 py-2.5 text-right text-emerald-400">{formatRibuan(summary.leads)}</td>
                </tr>
              </tfoot>
            </table></PhoneMore>
          </div>
        </div>

        {/* Tabel Breakdown Produk */}
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-line bg-surface-sunken flex items-center justify-between">
            <h3 className="font-extrabold text-sm text-main">Breakdown Kinerja Konten per Produk</h3>
            <span className="text-xs text-muted">Holiday, Reguler, dll.</span>
          </div>
          <div className="overflow-x-auto">
            <PhoneMore rows={products.length}><table className="s3-stack w-full text-xs">
              <thead>
                <tr className="border-b border-line bg-surface text-muted text-left">
                  <th className="px-4 py-2.5">Produk</th>
                  <th className="px-3 py-2.5 text-right">Total Iklan</th>
                  <th className="px-3 py-2.5 text-right">Konten Baru</th>
                  <th className="px-3 py-2.5 text-right">Winning Baru</th>
                  <th className="px-3 py-2.5 text-right font-black text-main">Total Impresi</th>
                  <th className="px-3 py-2.5 text-right">Klik Link</th>
                  <th className="px-3 py-2.5 text-right">Rata-rata CTR</th>
                  <th className="px-3 py-2.5 text-right">Hook Rate 3s</th>
                  <th className="px-4 py-2.5 text-right">Total Leads</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {products.map((p) => (
                  <tr key={p.product} className="hover:bg-surface-sunken transition-colors">
                    <td className="px-4 py-3 font-bold text-main">{p.product}</td>
                    <td className="px-3 py-3 text-right text-muted">{p.ads}</td>
                    <td className="px-3 py-3 text-right text-main font-semibold">{p.newAdsCount}</td>
                    <td className="px-3 py-3 text-right font-extrabold text-emerald-400">{p.winningCtr}</td>
                    <td className="px-3 py-3 text-right font-black text-kobalt tabular-nums">{formatRibuan(p.impressions)}</td>
                    <td className="px-3 py-3 text-right text-muted">{formatRibuan(p.clicks)}</td>
                    <td
                      className={clsx(
                        "px-3 py-3 text-right font-bold",
                        p.ctr > TARGET_CTR ? "text-emerald-400" : "text-main"
                      )}
                    >
                      {pct(p.ctr)}
                    </td>
                    <td className="px-3 py-3 text-right text-indigo-400">
                      {p.avgHookRate > 0 ? pct(p.avgHookRate, 1) : "–"}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-main">{formatRibuan(p.leads)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-line bg-surface-sunken font-extrabold text-main">
                  <td className="px-4 py-2.5">Total Semua Produk</td>
                  <td className="px-3 py-2.5 text-right text-muted">{summary.ads}</td>
                  <td className="px-3 py-2.5 text-right text-muted">{summary.newAdsCount}</td>
                  <td className="px-3 py-2.5 text-right text-emerald-400">🔥 {summary.winningCtr}</td>
                  <td className="px-3 py-2.5 text-right text-kobalt font-black">{formatRibuan(summary.impressions)}</td>
                  <td className="px-3 py-2.5 text-right text-muted">{formatRibuan(summary.clicks)}</td>
                  <td className="px-3 py-2.5 text-right text-muted">{pct(summary.ctr)}</td>
                  <td className="px-3 py-2.5 text-right text-indigo-400">{summary.avgHookRate > 0 ? pct(summary.avgHookRate, 1) : "–"}</td>
                  <td className="px-4 py-2.5 text-right text-emerald-400">{formatRibuan(summary.leads)}</td>
                </tr>
              </tfoot>
            </table></PhoneMore>
          </div>
        </div>
      </Kelompok>

      {/* 5. SECTION: CREATOR & EDITOR */}
      <Kelompok
        id="creator-editor"
        judul="Kontribusi Tim (Creator & Editor)"
        keterangan="Peringkat anggota tim berdasarkan produksi konten winning (CTR > 1%) dan kreativitas"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Creator Table */}
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-line bg-surface-sunken">
              <h3 className="font-extrabold text-sm text-main">Peringkat Creator Konten</h3>
              <span className="text-xs text-muted">Ide & Pembawaan</span>
            </div>
            <div className="overflow-x-auto">
              <PhoneMore rows={creators.length}><table className="s3-stack w-full text-xs">
                <thead>
                  <tr className="border-b border-line bg-surface text-muted text-left">
                    <th className="px-4 py-2.5">Creator</th>
                    <th className="px-3 py-2.5 text-right">Konten</th>
                    <th className="px-3 py-2.5 text-right">Winning Baru</th>
                    <th className="px-3 py-2.5 text-right font-black text-main">Total Impresi</th>
                    <th className="px-3 py-2.5 text-right">CTR Tertinggi</th>
                    <th className="px-3 py-2.5 text-right">Hook 3s</th>
                    <th className="px-4 py-2.5 text-right">Leads</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {creators.map((c) => {
                    const matched = matchMember(c.creator, members);
                    return (
                      <tr key={c.creator} className="hover:bg-surface-sunken transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="grid size-7 shrink-0 place-items-center rounded-full bg-kobalt-soft font-bold text-kobalt text-[11px] border border-kobalt/30">
                              {c.creator.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-bold text-main">{c.creator}</p>
                              {matched && <p className="text-[10px] text-kobalt font-medium">@{matched.nickname}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right text-muted">
                          {c.ads} <span className="text-[10px]">({c.newAdsCount} baru)</span>
                        </td>
                        <td className="px-3 py-3 text-right font-extrabold text-emerald-400">
                          {c.winningCtr > 0 ? `🔥 ${c.winningCtr}` : "0"}
                        </td>
                        <td className="px-3 py-3 text-right font-bold text-main tabular-nums">
                          {formatRibuan(c.impressions)}
                        </td>
                        <td className="px-3 py-3 text-right font-bold text-main">{pct(c.maxCtr)}</td>
                        <td className="px-3 py-3 text-right text-indigo-400">
                          {c.avgHookRate > 0 ? pct(c.avgHookRate, 1) : "–"}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-main">{formatRibuan(c.leads)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table></PhoneMore>
            </div>
          </div>

          {/* Editor Table */}
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-line bg-surface-sunken">
              <h3 className="font-extrabold text-sm text-main">Peringkat Editor Video</h3>
              <span className="text-xs text-muted">Pacing, Hook & Visual</span>
            </div>
            <div className="overflow-x-auto">
              <PhoneMore rows={editors.length}><table className="s3-stack w-full text-xs">
                <thead>
                  <tr className="border-b border-line bg-surface text-muted text-left">
                    <th className="px-4 py-2.5">Editor</th>
                    <th className="px-3 py-2.5 text-right">Konten</th>
                    <th className="px-3 py-2.5 text-right">Winning Baru</th>
                    <th className="px-3 py-2.5 text-right font-black text-main">Total Impresi</th>
                    <th className="px-3 py-2.5 text-right">CTR Tertinggi</th>
                    <th className="px-3 py-2.5 text-right">Hook 3s</th>
                    <th className="px-4 py-2.5 text-right">Leads</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {editors.map((e) => {
                    const matched = matchMember(e.editor, members);
                    return (
                      <tr key={e.editor} className="hover:bg-surface-sunken transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="grid size-7 shrink-0 place-items-center rounded-full bg-emerald-500/15 font-bold text-emerald-400 text-[11px] border border-emerald-500/30">
                              {e.editor.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-bold text-main">{e.editor}</p>
                              {matched && <p className="text-[10px] text-kobalt font-medium">@{matched.nickname}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right text-muted">
                          {e.ads} <span className="text-[10px]">({e.newAdsCount} baru)</span>
                        </td>
                        <td className="px-3 py-3 text-right font-extrabold text-emerald-400">
                          {e.winningCtr > 0 ? `🔥 ${e.winningCtr}` : "0"}
                        </td>
                        <td className="px-3 py-3 text-right font-bold text-main tabular-nums">
                          {formatRibuan(e.impressions)}
                        </td>
                        <td className="px-3 py-3 text-right font-bold text-main">{pct(e.maxCtr)}</td>
                        <td className="px-3 py-3 text-right text-indigo-400">
                          {e.avgHookRate > 0 ? pct(e.avgHookRate, 1) : "–"}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-main">{formatRibuan(e.leads)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table></PhoneMore>
            </div>
          </div>
        </div>
      </Kelompok>

      {/* 6. SECTION: DAFTAR IKLAN (INTERACTIVE TABLE DENGAN THUMBNAIL PREVIEW & SHORTCUT CTR) */}
      <Kelompok
        id="daftar"
        judul="Daftar Materi Iklan"
        keterangan={`Menampilkan ${filteredAds.length} dari ${marketingAds.length} iklan`}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-kobalt-soft px-2.5 py-0.5 text-xs font-bold text-kobalt">
              {filteredAds.length} baris
            </span>
            <span className="rounded-full bg-surface-sunken border border-line px-2.5 py-0.5 text-xs font-black text-main">
              Total Impresi: {formatRibuan(filteredTotals.impressions)}
            </span>
          </div>
        }
      >
        <div className="card space-y-4 p-4 sm:p-5">
          {/* BAR PENCARIAN & SHORTCUT SORTIR */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input
                type="text"
                placeholder="Cari judul iklan, campaign, creator, atau editor..."
                value={filterText}
                onChange={(e) => {
                  setFilterText(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-full border border-control bg-surface pl-9 pr-4 py-2 text-xs text-main placeholder:text-muted focus:border-kobalt focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* SHORTCUT INSTAN: CTR TERTINGGI (WINNING) */}
              <button
                type="button"
                onClick={() => toggleSort("ctr")}
                className={clsx(
                  "tap inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-black cursor-pointer transition-colors",
                  sort?.key === "ctr" && sort.dir === "desc"
                    ? "border-emerald-500 bg-emerald-500 text-white dark:text-black shadow-sm"
                    : "border-emerald-500/40 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
                )}
                title="Langsung urutkan dari CTR tertinggi (materi winning)"
              >
                <Zap className="size-3.5" />
                <span>CTR Tertinggi</span>
              </button>

              {/* SHORTCUT: HOOK RATE TERTINGGI */}
              <button
                type="button"
                onClick={() => toggleSort("hook")}
                className={clsx(
                  "tap inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-bold cursor-pointer transition-colors",
                  sort?.key === "hook" && sort.dir === "desc"
                    ? "border-indigo-500 bg-indigo-500 text-white"
                    : "border-control bg-surface text-main hover:border-kobalt hover:text-kobalt"
                )}
              >
                <Eye className="size-3.5 text-indigo-400" />
                <span>Hook 3s</span>
              </button>

              <div className="h-5 w-px bg-line" />

              {/* Pil Urut Standar */}
              <PilUrut label="Lead" k="leads" sort={sort} onSort={toggleSort} />
              <PilUrut label="Klik" k="clicks" sort={sort} onSort={toggleSort} />
              <PilUrut label="Impresi" k="impressions" sort={sort} onSort={toggleSort} />
            </div>
          </div>

          {/* FILTER PILLS */}
          <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
            <span className="text-[11px] font-bold text-muted mr-1">Filter Cepat:</span>
            <button
              type="button"
              onClick={() => {
                setFilterPill("winning-baru");
                setPage(1);
              }}
              className={clsx(
                "rounded-full px-3 py-1 text-xs font-extrabold transition-colors cursor-pointer border",
                filterPill === "winning-baru"
                  ? "border-emerald-500 bg-emerald-500 text-white dark:text-black shadow-xs"
                  : "border-emerald-500/40 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
              )}
            >
              🔥 Winning Baru (CTR &gt; 1%)
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterPill("konten-baru");
                setPage(1);
              }}
              className={clsx(
                "rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer border",
                filterPill === "konten-baru"
                  ? "border-indigo-500 bg-indigo-500 text-white"
                  : "border-control bg-surface text-main hover:border-kobalt"
              )}
            >
              ✨ Semua Konten Baru
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterPill("semua-winning");
                setPage(1);
              }}
              className={clsx(
                "rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer border",
                filterPill === "semua-winning"
                  ? "border-kobalt bg-kobalt text-white"
                  : "border-control bg-surface text-main hover:border-kobalt"
              )}
            >
              Semua CTR &gt; 1%
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterPill("konten-lama");
                setPage(1);
              }}
              className={clsx(
                "rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer border",
                filterPill === "konten-lama"
                  ? "border-control bg-surface-sunken text-main font-black"
                  : "border-control bg-surface text-muted hover:text-main"
              )}
            >
              🔄 Konten Lama
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterPill("semua");
                setPage(1);
              }}
              className={clsx(
                "rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer border",
                filterPill === "semua"
                  ? "border-kobalt bg-kobalt text-white"
                  : "border-control bg-surface text-muted hover:text-main"
              )}
            >
              Semua Iklan
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterPill("ada-lead");
                setPage(1);
              }}
              className={clsx(
                "rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer border",
                filterPill === "ada-lead"
                  ? "border-kobalt bg-kobalt text-white"
                  : "border-control bg-surface text-muted hover:text-main"
              )}
            >
              Ada Lead
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterPill("aktif");
                setPage(1);
              }}
              className={clsx(
                "rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer border",
                filterPill === "aktif"
                  ? "border-kobalt bg-kobalt text-white"
                  : "border-control bg-surface text-muted hover:text-main"
              )}
            >
              Status Aktif
            </button>

            {/* Dropdown Filters */}
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {/* FILTER UTAMA: BULAN UPLOAD KONTEN */}
              <select
                value={filterUploadMonth}
                onChange={(e) => {
                  setFilterUploadMonth(e.target.value);
                  setPage(1);
                }}
                className="rounded-full border border-kobalt bg-kobalt-soft/40 px-3 py-1 text-xs font-black text-kobalt shadow-xs focus:outline-none cursor-pointer"
                title="Filter utama: waktu konten dibuat/diupload (bukan waktu diiklankan)"
              >
                <option value="SEMUA">📅 Semua Waktu Upload</option>
                {uploadMonths.map((m) => (
                  <option key={m.key} value={m.key}>
                    📅 Upload {m.label} ({m.count})
                  </option>
                ))}
              </select>

              <select
                value={filterFormat}
                onChange={(e) => {
                  setFilterFormat(e.target.value);
                  setPage(1);
                }}
                className="rounded-full border border-control bg-surface px-2.5 py-1 text-xs font-bold text-main"
              >
                <option value="SEMUA">Semua Format</option>
                {formats.map((f) => (
                  <option key={f.format} value={f.format}>
                    {f.format}
                  </option>
                ))}
              </select>
              <select
                value={filterProduct}
                onChange={(e) => {
                  setFilterProduct(e.target.value);
                  setPage(1);
                }}
                className="rounded-full border border-control bg-surface px-2.5 py-1 text-xs font-bold text-main"
              >
                <option value="SEMUA">Semua Produk</option>
                {products.map((p) => (
                  <option key={p.product} value={p.product}>
                    {p.product}
                  </option>
                ))}
              </select>
              <select
                value={filterAdv}
                onChange={(e) => {
                  setFilterAdv(e.target.value);
                  setPage(1);
                }}
                className="rounded-full border border-control bg-surface px-2.5 py-1 text-xs font-bold text-main"
              >
                <option value="SEMUA">Semua Advertiser</option>
                <option value="RYANT">Ryant</option>
                <option value="KHABIB">Khabib (Holiday)</option>
              </select>
            </div>
          </div>

          {/* TABEL DATA IKLAN */}
          <div className="overflow-x-auto rounded-2xl border border-line">
            <PhoneMore rows={pagedAds.length}><table className="s3-stack w-full text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-sunken text-muted text-left font-bold">
                  <th className="px-4 py-3 min-w-[280px]">Konten Iklan</th>
                  <th className="px-3 py-3 text-left">Advertiser</th>
                  <th className="px-3 py-3 text-right">CTR %</th>
                  <th className="px-3 py-3 text-right">Hook 3s</th>
                  <th className="px-3 py-3 text-right font-black text-main">Total Impresi</th>
                  <th className="px-3 py-3 text-right">Klik Link</th>
                  <th className="px-3 py-3 text-right">Leads</th>
                  <th className="px-3 py-3 text-right">Hold %</th>
                  <th className="px-3 py-3 text-right">Reach</th>
                  <th className="px-4 py-3 text-center">Pratinjau</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pagedAds.length > 0 ? (
                  pagedAds.map((r, idx) => {
                    const thumb = getAdThumbnail(r, mergedThumbnails);
                    const upload = getAdUploadDate(r, ageCtx);
                    const isNew = isNewContent(r, ageCtx);
                    const ctr = getAdCtr(r);
                    const isWin = ctr > TARGET_CTR && isNew;
                    const crMember = matchMember(r.CREATOR || "", members);
                    const edMember = matchMember(r.EDITOR || "", members);
                    const clicks = Number(r["LINK CLICKS"]) || 0;
                    const leads = Number(r.LEADS) || 0;
                    const impressions = Number(r.IMPRESSION) || 0;
                    const reach = Number(r.REACH) || 0;
                    const hookRate = Number(r["HOOK RATE %"]) || 0;
                    const holdRate = Number(r["HOLD RATE %"]) || 0;

                    return (
                      <tr
                        key={idx}
                        className={clsx(
                          "transition-colors hover:bg-surface-sunken",
                          isWin ? "bg-emerald-500/5" : ""
                        )}
                      >
                        {/* KOLOM KONTEN DENGAN THUMBNAIL */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <ThumbnailKonten
                              src={thumb}
                              format={r["FORMAT KONTEN"] || "Video"}
                              onClick={() => setSelectedAd(r)}
                            />

                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {isWin ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 px-1.5 py-0.5 text-[10px] font-black">
                                    <Flame className="size-3" /> Winning Baru
                                  </span>
                                ) : ctr > TARGET_CTR && !isNew ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold">
                                    <RotateCcw className="size-3" /> Lama (CTR {pct(ctr)})
                                  </span>
                                ) : isNew ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 px-1.5 py-0.5 text-[10px] font-bold">
                                    ✨ Baru ({upload.monthYear.split(" ")[0]})
                                  </span>
                                ) : (
                                  <span className="rounded-md bg-surface-sunken text-muted border border-line px-1.5 py-0.5 text-[10px]">
                                    🔄 Lama ({upload.monthYear.split(" ")[0]})
                                  </span>
                                )}
                                <span className="rounded-md bg-surface-sunken px-1.5 py-0.5 font-bold text-main border border-line text-[10px]">
                                  {r.PRODUK || "–"}
                                </span>
                                <span className="text-[11px] text-muted">{r["FORMAT KONTEN"] || "–"}</span>
                              </div>

                              <button
                                type="button"
                                onClick={() => setSelectedAd(r)}
                                className="text-left font-bold text-main hover:text-kobalt line-clamp-1 leading-snug cursor-pointer"
                                title={r["NAMA IKLAN"]}
                              >
                                {r["NAMA IKLAN"] || "Tanpa Nama Iklan"}
                              </button>

                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                                <span className="inline-flex items-center gap-1 font-medium text-main">
                                  <Calendar className="size-3 text-kobalt" />
                                  <span>Diupload: <strong className="text-kobalt font-bold">{upload.formatted}</strong></span>
                                </span>
                                <span>·</span>
                                {r.CREATOR && (
                                  <span>
                                    Cr: <strong className="text-main">{r.CREATOR}</strong>
                                    {crMember && ` (@${crMember.nickname})`}
                                  </span>
                                )}
                                {r.EDITOR && (
                                  <span>
                                    Ed: <strong className="text-main">{r.EDITOR}</strong>
                                    {edMember && ` (@${edMember.nickname})`}
                                  </span>
                                )}
                                {r["LINK KONTEN"] && (
                                  <a
                                    href={r["LINK KONTEN"]}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-0.5 text-kobalt font-bold hover:underline"
                                  >
                                    Medsos <ExternalLink className="size-2.5" />
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* ADVERTISER */}
                        <td className="px-3 py-3 text-left whitespace-nowrap">
                          <span className="rounded-lg bg-kobalt-soft px-2 py-1 text-xs font-bold text-kobalt">
                            {r.ADVERTISER}
                          </span>
                        </td>

                        {/* CTR % */}
                        <td className="px-3 py-3 text-right font-extrabold whitespace-nowrap">
                          <span
                            className={clsx(
                              "inline-block rounded-md px-2 py-0.5 tabular-nums text-xs",
                              ctr > TARGET_CTR
                                ? "bg-emerald-500/20 text-emerald-400 font-black border border-emerald-500/40"
                                : ctr >= 0.7
                                ? "text-kobalt font-bold"
                                : "text-main"
                            )}
                          >
                            {pct(ctr)}
                          </span>
                        </td>

                        {/* HOOK 3S */}
                        <td className="px-3 py-3 text-right font-bold text-indigo-400 tabular-nums whitespace-nowrap">
                          {hookRate > 0 ? pct(hookRate, 1) : "–"}
                        </td>

                        {/* TOTAL IMPRESI */}
                        <td className="px-3 py-3 text-right font-black text-main tabular-nums whitespace-nowrap">
                          {formatRibuan(impressions)}
                        </td>

                        {/* KLIK LINK */}
                        <td className="px-3 py-3 text-right font-semibold text-main tabular-nums whitespace-nowrap">
                          {formatRibuan(clicks)}
                        </td>

                        {/* LEADS */}
                        <td className="px-3 py-3 text-right font-extrabold text-main tabular-nums whitespace-nowrap">
                          {leads > 0 ? (
                            <span className="text-emerald-400 font-black">{formatRibuan(leads)}</span>
                          ) : (
                            <span className="text-muted">0</span>
                          )}
                        </td>

                        {/* HOLD % */}
                        <td className="px-3 py-3 text-right text-muted tabular-nums whitespace-nowrap">
                          {holdRate > 0 ? pct(holdRate, 1) : "–"}
                        </td>

                        {/* REACH */}
                        <td className="px-3 py-3 text-right text-muted tabular-nums whitespace-nowrap">
                          {formatRibuan(reach)}
                        </td>

                        {/* AKSI PRATINJAU */}
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedAd(r)}
                            className="btn btn-outline text-xs px-2.5 py-1 inline-flex items-center gap-1 cursor-pointer"
                            title="Buka pratinjau konten"
                          >
                            <Eye className="size-3.5" />
                            <span>Lihat</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-muted">
                      Tidak ada materi iklan yang sesuai dengan filter.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-line bg-surface-sunken font-extrabold text-main">
                  <td className="px-4 py-3">
                    <span className="text-muted font-bold">REKAP TOTAL DITAMPILKAN ({filteredAds.length} IKLAN)</span>
                  </td>
                  <td className="px-3 py-3 text-left">–</td>
                  <td className="px-3 py-3 text-right font-black text-kobalt tabular-nums">
                    {pct(filteredAvgCtr)}
                  </td>
                  <td className="px-3 py-3 text-right text-muted tabular-nums">–</td>
                  <td className="px-3 py-3 text-right font-black text-kobalt tabular-nums">
                    {formatRibuan(filteredTotals.impressions)}
                  </td>
                  <td className="px-3 py-3 text-right font-bold text-main tabular-nums">
                    {formatRibuan(filteredTotals.clicks)}
                  </td>
                  <td className="px-3 py-3 text-right font-black text-emerald-400 tabular-nums">
                    {formatRibuan(filteredTotals.leads)}
                  </td>
                  <td className="px-3 py-3 text-right text-muted tabular-nums">–</td>
                  <td className="px-3 py-3 text-right text-muted tabular-nums">
                    {formatRibuan(filteredTotals.reach)}
                  </td>
                  <td className="px-4 py-3 text-center">–</td>
                </tr>
              </tfoot>
            </table></PhoneMore>
          </div>

          {/* PAGINATION */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
              <span>
                Halaman {page} dari {totalPages} ({filteredAds.length} total baris)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn btn-outline text-xs px-3 py-1.5 disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="btn btn-outline text-xs px-3 py-1.5 disabled:opacity-40"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          )}
        </div>
      </Kelompok>

      {/* MODAL PREVIEW KONTEN */}
      {selectedAd && (
        <PreviewModal
          ad={selectedAd}
          thumbnail={getAdThumbnail(selectedAd, mergedThumbnails)}
          isNew={isNewContent(selectedAd, ageCtx)}
          upload={getAdUploadDate(selectedAd, ageCtx)}
          crMember={matchMember(selectedAd.CREATOR || "", members)}
          edMember={matchMember(selectedAd.EDITOR || "", members)}
          onClose={() => setSelectedAd(null)}
          onUpdateDate={handleUpdateUploadDate}
          onUpdateThumbnail={handleUpdateThumbnail}
        />
      )}

      {/* MODAL IMPOR CSV */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="card relative w-full max-w-xl p-6 space-y-4 shadow-2xl border border-line-strong">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="font-black text-lg text-main">Impor CSV Creative Iklan</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1 text-muted hover:text-main cursor-pointer"
              >
                <X className="size-5" />
              </button>
            </div>
            <p className="text-xs text-muted">
              Unduh CSV dari tab <strong>Creative</strong> di Marketing Suite (hanya iklan Ryant dan Khabib Holiday yang
              akan disimpan ke snapshot performa).
            </p>
            <label className="block text-xs font-semibold text-main">
              Pilih file CSV
              <input
                type="file"
                accept=".csv,text/csv"
                className="mt-1 block w-full rounded-xl border border-control bg-surface p-2 text-xs text-main"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 5_000_000) {
                    setCsvStatus("CSV terlalu besar (maksimal 5 MB).");
                    return;
                  }
                  try {
                    setCsvText(await file.text());
                    setCsvStatus(null);
                  } catch {
                    setCsvStatus("File CSV tidak bisa dibaca.");
                  }
                }}
              />
            </label>
            <textarea
              rows={8}
              placeholder="Atau tempelkan seluruh teks CSV di sini (termasuk baris header)..."
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full rounded-xl border border-control bg-surface p-3 font-mono text-xs text-main placeholder:text-muted focus:border-kobalt focus:outline-none"
            />
            {csvStatus && (
              <p
                className={clsx(
                  "text-xs font-semibold p-2.5 rounded-lg",
                  csvStatus.includes("Sukses") ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"
                )}
              >
                {csvStatus}
              </p>
            )}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn btn-outline text-xs px-4 py-2 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={importing || !csvText.trim()}
                onClick={handleImportCsv}
                className="tap inline-flex items-center gap-1.5 rounded-full bg-kobalt px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {importing ? "Mengimpor..." : "Simpan Snapshot"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
