"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  Coins,
  Flame,
  Target,
  Zap,
  Upload,
  X,
  ExternalLink,
  Search,
  ChevronsUpDown,
  ArrowUp,
  ArrowDown,
  FileSpreadsheet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/page-header";
import { CustomDropdown } from "@/components/custom-dropdown";
import { Kartu, Angka, Kelompok } from "@/components/performa/ui";
import { Donat, BatangBaris, ringkas } from "@/components/performa/chart";
import { useSort, type SortState } from "@/lib/use-sort";
import type { Profile } from "@/lib/types";
import {
  adsByAdvertiser,
  adsByCreator,
  adsByEditor,
  adsByFormat,
  adsByProduct,
  adsInsights,
  adsSummary,
  getAdCtr,
  isWinningAd,
  parseAdsCreativeCsv,
  selectMarketingAds,
  TARGET_CTR,
  type AdInsight,
  type AdsRow,
  type AdsSnapshot,
} from "@/lib/ads-creative";

const num = (n: number, d = 0) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);
const idr = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
const pct = (n: number, d = 1) => `${num(n, d)}%`;

const NADA: Record<AdInsight["nada"], { teks: string; warna: string }> = {
  baik: { teks: "✓ AMAN", warna: "var(--c-hijau)" },
  peluang: { teks: "↗ PELUANG", warna: "var(--c-masuk)" },
  perlu: { teks: "! PERLU TINDAKAN", warna: "var(--c-bahaya)" },
  pantau: { teks: "● PANTAU", warna: "var(--c-target)" },
};

const WARNA_FORMAT: Record<string, string> = {
  video: "var(--c-ungu)",
  reels: "var(--c-pink)",
  carousel: "var(--c-masuk)",
  "single image": "var(--c-hijau)",
  image: "var(--c-hijau)",
  gambar: "var(--c-hijau)",
  lainnya: "var(--c-abu)",
};

const WARNA_PALET = [
  "var(--c-masuk)",
  "var(--c-ungu)",
  "var(--c-hijau)",
  "var(--c-target)",
  "var(--c-pink)",
  "var(--c-keluar)",
  "var(--c-abu)",
];

type SnapshotMeta = Omit<AdsSnapshot, "rows">;

function matchMember(name: string, members: Profile[]): Profile | undefined {
  if (!name || !name.trim() || name.trim() === "Tanpa Creator" || name.trim() === "Tanpa Editor") return undefined;
  const clean = name.trim().toLowerCase();
  return members.find((m) => {
    const nick = (m.nickname || "").trim().toLowerCase();
    const fullName = (m.full_name || "").trim().toLowerCase();
    return (
      (nick && (nick === clean || clean.startsWith(nick) || clean.endsWith(nick) || clean.includes(nick))) ||
      (fullName && (fullName === clean || clean.includes(fullName) || fullName.includes(clean)))
    );
  });
}

export function CreativeDashboard({
  snapshot,
  history,
  members = [],
  canImport,
}: {
  snapshot: AdsSnapshot | null;
  history: SnapshotMeta[];
  members?: Profile[];
  canImport: boolean;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [showImportModal, setShowImportModal] = useState(false);

  // Filters & Search for Daftar Iklan
  const [search, setSearch] = useState("");
  const [filterFormat, setFilterFormat] = useState("semua");
  const [filterStatus, setFilterStatus] = useState("semua");
  const [filterAdvertiser, setFilterAdvertiser] = useState("semua");
  const [filterProduk, setFilterProduk] = useState("semua");
  const [limit, setLimit] = useState(25);

  const rows = useMemo(() => selectMarketingAds(snapshot?.rows ?? []), [snapshot]);
  const summary = useMemo(() => adsSummary(rows), [rows]);
  const advertisers = useMemo(() => adsByAdvertiser(rows), [rows]);
  const formats = useMemo(() => adsByFormat(rows), [rows]);
  const products = useMemo(() => adsByProduct(rows), [rows]);
  const creators = useMemo(() => adsByCreator(rows), [rows]);
  const editors = useMemo(() => adsByEditor(rows), [rows]);
  const insights = useMemo(() => adsInsights(rows), [rows]);
  const missingOwner = useMemo(() => rows.filter((r) => !r.ADVERTISER.trim()).length, [rows]);

  // Dropdown history options
  const historyOptions = useMemo(() => {
    return history.map((h) => ({
      value: String(h.id),
      label: `${h.period_start} – ${h.period_end}`,
      badge:
        h.id === snapshot?.id
          ? "aktif"
          : `${new Date(h.imported_at).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}`,
      badgeTone: (h.id === snapshot?.id ? "kobalt" : "neutral") as "kobalt" | "neutral",
    }));
  }, [history, snapshot]);

  // CSV Importer
  async function importCsv(file: File) {
    setBusy(true);
    setMessage("");
    try {
      if (file.size > 5_000_000) throw new Error("CSV terlalu besar (maksimal 5 MB).");
      const { start, end, rows } = parseAdsCreativeCsv(await file.text());
      const imported = selectMarketingAds(rows);
      if (!imported.length) throw new Error("CSV belum berisi iklan Ryant atau iklan Holiday dari Khabib.");
      const { data, error } = await createClient().rpc("ingest_ads_creative", {
        p_start: start,
        p_end: end,
        p_rows: imported,
      });
      if (error) throw error;
      setMessage(
        `${num(Number(data) || imported.length)} iklan dari ${num(rows.length)} baris CSV tersimpan untuk ${start} – ${end}.`
      );
      setShowImportModal(false);
      startTransition(() => router.refresh());
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Impor gagal.");
    } finally {
      setBusy(false);
    }
  }

  // Filtered rows for the ad table
  const prefiltered = useMemo(() => {
    const q = search.toLocaleLowerCase("id-ID").trim();
    return rows.filter((r) => {
      const matchSearch =
        !q ||
        [r.ADVERTISER, r.PRODUK, r["NAMA IKLAN"], r.CAMPAIGN, r.CREATOR, r.EDITOR, r["FORMAT KONTEN"]].some((s) =>
          s.toLocaleLowerCase("id-ID").includes(q)
        );
      if (!matchSearch) return false;

      if (filterFormat !== "semua" && r["FORMAT KONTEN"].trim().toLocaleLowerCase("id-ID") !== filterFormat) {
        return false;
      }
      if (filterAdvertiser !== "semua" && r.ADVERTISER.trim().toLocaleLowerCase("id-ID") !== filterAdvertiser) {
        return false;
      }
      if (filterProduk !== "semua" && r.PRODUK.trim().toLocaleLowerCase("id-ID") !== filterProduk) {
        return false;
      }
      if (filterStatus === "winning" && !isWinningAd(r)) {
        return false;
      }
      if (filterStatus === "aktif" && r.STATUS.trim().toLocaleUpperCase("id-ID") !== "ACTIVE") {
        return false;
      }
      if (filterStatus === "leads" && (Number(r.LEADS) || 0) <= 0) {
        return false;
      }
      return true;
    });
  }, [rows, search, filterFormat, filterStatus, filterAdvertiser, filterProduk]);

  // Sorting
  const sortGetters = useMemo(
    () => ({
      spend: (r: AdsRow) => Number(r.SPEND) || 0,
      leads: (r: AdsRow) => Number(r.LEADS) || 0,
      cpl: (r: AdsRow) => (Number(r.LEADS) ? (Number(r.SPEND) || 0) / Number(r.LEADS) : null),
      impressions: (r: AdsRow) => Number(r.IMPRESSION) || 0,
      ctr: (r: AdsRow) => getAdCtr(r),
      hook: (r: AdsRow) => Number(r["HOOK RATE %"]) || 0,
      ad: (r: AdsRow) => r["NAMA IKLAN"] || "",
    }),
    []
  );

  const { sorted: filtered, sort, toggle: toggleSort } = useSort(prefiltered, sortGetters);

  // Extract unique formats and products for filter dropdowns
  const uniqueFormats = useMemo(() => {
    return Array.from(new Set(rows.map((r) => r["FORMAT KONTEN"].trim()).filter(Boolean)));
  }, [rows]);
  const uniqueProducts = useMemo(() => {
    return Array.from(new Set(rows.map((r) => r.PRODUK.trim()).filter(Boolean)));
  }, [rows]);

  return (
    <div className="performa space-y-6">
      <PageHeader
        title="Performa Creative Marketing"
        eyebrow="Marketing Suite"
        subtitle="Analisis belanja Meta Ads, efisiensi CPL, winning creative, retensi hook 3s, dan kontribusi tim kreatif Mr.BOB."
        action={
          <div className="flex max-w-[calc(100vw-2rem)] flex-wrap items-center gap-2">
            {history.length > 0 && (
              <div className="w-56 sm:w-64">
                <CustomDropdown
                  value={snapshot ? String(snapshot.id) : null}
                  onChange={(val) => {
                    if (val) router.push(`/performa/creative?s=${val}`);
                  }}
                  options={historyOptions}
                  clearable={false}
                  size="sm"
                  triggerClassName="bg-[var(--surface)] font-semibold h-9"
                />
              </div>
            )}
            {canImport && (
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="btn bg-kobalt text-white h-9 px-3.5 text-xs font-bold inline-flex items-center gap-1.5 rounded-xl cursor-pointer shadow-xs dark:text-black"
              >
                <Upload className="size-3.5" /> Impor CSV
              </button>
            )}
          </div>
        }
      />

      {message && (
        <div
          role="status"
          className="rounded-2xl border border-line bg-surface p-4 text-sm font-semibold text-main flex items-center justify-between gap-3 shadow-xs"
        >
          <span>{message}</span>
          <button type="button" onClick={() => setMessage("")} className="btn-ghost p-1 rounded-lg">
            <X className="size-4" />
          </button>
        </div>
      )}

      {snapshot ? (
        <>
          {/* ============ HERO 4 KARTU ============ */}
          <section aria-label="Ringkasan performa hero" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Spend */}
            <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-muted">
                <div className="flex items-center gap-1.5">
                  <Coins className="size-4 text-kobalt" />
                  <span>Total Belanja Iklan</span>
                </div>
                <span className="text-[10px] text-muted font-bold">Periode</span>
              </div>
              <div className="flex items-baseline gap-1.5 my-2">
                <span className="text-3xl sm:text-4xl lg:text-2xl xl:text-4xl font-black text-main tabular-nums leading-none">
                  {idr(summary.spend)}
                </span>
              </div>
              <div className="text-[11px] text-muted font-medium">Dari {num(summary.ads)} materi iklan terdata</div>
            </div>

            {/* Total Leads & CPL */}
            <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-muted">
                <div className="flex items-center gap-1.5">
                  <Target className="size-4 text-emerald-700 dark:text-emerald-400" />
                  <span>Total Leads & CPL</span>
                </div>
                <span
                  className={clsx(
                    "text-[10px] font-bold px-2 py-0.5 rounded-full",
                    summary.cpl !== null && summary.cpl <= 50000
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                  )}
                >
                  {summary.cpl !== null && summary.cpl <= 50000 ? "CPL Hemat" : "CPL Terkendali"}
                </span>
              </div>
              <div className="flex items-baseline gap-1.5 my-2">
                <span className="text-3xl sm:text-4xl lg:text-2xl xl:text-4xl font-black text-main tabular-nums leading-none">
                  {num(summary.leads)}
                </span>
                <span className="text-lg sm:text-xl font-bold text-muted">leads</span>
              </div>
              <div className="text-[11px] text-muted font-medium">
                CPL: {summary.cpl === null ? "–" : idr(summary.cpl)} · Target ≤ Rp 50.000
              </div>
            </div>

            {/* Winning Content (Target CTR > 1%) */}
            <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-muted">
                <div className="flex items-center gap-1.5">
                  <Flame className="size-4 text-rose-500" />
                  <span>Winning Content</span>
                </div>
                <span className="text-[10px] text-rose-500 font-bold">Target CTR &gt; 1%</span>
              </div>
              <div className="flex items-baseline gap-1.5 my-2">
                <span className="text-3xl sm:text-4xl lg:text-2xl xl:text-4xl font-black text-rose-500 tabular-nums leading-none">
                  {num(summary.winningCtr)}
                </span>
                <span className="text-lg sm:text-xl font-bold text-muted">iklan</span>
              </div>
              <div className="text-[11px] text-muted font-medium">
                {pct(summary.ads ? (summary.winningCtr / summary.ads) * 100 : 0)} iklan mencapai target winning (CTR &gt; 1%)
              </div>
            </div>

            {/* Hook Rate & CTR */}
            <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-muted">
                <div className="flex items-center gap-1.5">
                  <Zap className="size-4 text-amber-500" />
                  <span>Hook 3s & CTR Link</span>
                </div>
                <span className="text-[10px] text-amber-500 font-bold">Video Retensi</span>
              </div>
              <div className="flex items-baseline gap-1 my-2">
                <span className="text-3xl sm:text-4xl lg:text-2xl xl:text-4xl font-black text-main tabular-nums leading-none">
                  {pct(summary.avgHookRate, 1)}
                </span>
                <span className="text-xs text-muted font-bold ml-1.5">Hook 3s</span>
              </div>
              <div className="text-[11px] text-muted font-medium">
                CTR Link: {pct(summary.ctr, 2)} · Hold: {pct(summary.avgHoldRate, 1)}
              </div>
            </div>
          </section>

          {/* Sticky Navigation Menu */}
          <nav
            aria-label="Lompat ke bagian Creative"
            className="sticky top-[calc(3.5rem+var(--banner-h,0rem))] z-20 lg:top-[var(--banner-h,0rem)] -mx-1 flex gap-2 overflow-x-auto bg-app px-1 py-2"
          >
            {[
              ["ringkasan", "Ringkasan"],
              ["advertiser", "Advertiser"],
              ["efisiensi", "Efisiensi & Biaya"],
              ["retensi", "Kreatif & Video"],
              ["format-produk", "Format & Produk"],
              ["kreator", "Creator & Editor"],
              ["daftar", "Daftar Iklan"],
            ].map(([id, nama]) => (
              <a
                key={id}
                href={`#${id}`}
                className="tap inline-flex shrink-0 items-center rounded-full border border-control bg-surface px-4 py-1.5 text-[13px] font-bold text-main hover:border-kobalt hover:text-kobalt"
              >
                {nama}
              </a>
            ))}
          </nav>

          <div className="space-y-8">
            {/* ============ RINGKASAN ============ */}
            <Kelompok id="ringkasan" judul="Ringkasan">
              <div
                className="rounded-2xl border px-4 py-3 text-sm font-semibold text-main space-y-1"
                style={{
                  borderColor: "var(--c-target)",
                  background: "color-mix(in srgb, var(--c-target) 10%, transparent)",
                }}
              >
                <p>
                  Periode data: <strong>{snapshot.period_start}</strong> sampai <strong>{snapshot.period_end}</strong>.
                  Diimpor pada{" "}
                  {new Date(snapshot.imported_at).toLocaleString("id-ID", {
                    timeZone: "Asia/Jakarta",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}{" "}
                  WIB.
                </p>
                <p className="text-xs text-muted font-normal">
                  Angka merupakan performa periode yang dipilih dari Marketing Suite. Menampilkan semua iklan Ryant dan
                  iklan Holiday dari Khabib.
                </p>
              </div>

              {!rows.some((r) => r.ADVERTISER.trim().toLocaleUpperCase("id-ID") === "RYANT") && (
                <p
                  role="status"
                  className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-800 dark:text-amber-300"
                >
                  Belum ada iklan Ryant dalam snapshot periode ini. Periksa sinkronisasi Meta dan ekspor ulang dari
                  Marketing Suite.
                </p>
              )}

              {/* 4 Tile Besar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                <TileBesar
                  garis="var(--c-masuk)"
                  judul="Total Belanja Iklan"
                  nilai={idr(summary.spend)}
                >
                  Rata-rata{" "}
                  <strong className="text-main">{idr(summary.ads ? summary.spend / summary.ads : 0)}</strong> per iklan
                </TileBesar>

                <TileBesar
                  garis="var(--c-hijau)"
                  judul="Total Leads Terkumpul"
                  nilai={num(summary.leads)}
                >
                  Biaya per lead:{" "}
                  <strong style={{ color: "var(--c-hijau)" }}>
                    {summary.cpl === null ? "–" : idr(summary.cpl)}
                  </strong>
                </TileBesar>

                <TileBesar
                  garis="var(--c-ungu)"
                  judul="Impresi & Jangkauan"
                  nilai={ringkas(summary.impressions)}
                >
                  Reach: <strong className="text-main">{ringkas(summary.reach)}</strong> · Frekuensi:{" "}
                  <strong>{summary.reach ? num(summary.impressions / summary.reach, 1) : "1,0"}x</strong>
                </TileBesar>

                <TileBesar
                  garis="var(--c-target)"
                  judul="Link Konten Unik"
                  nilai={num(summary.links)}
                >
                  Rasio pakai ulang:{" "}
                  <strong className="text-main">
                    {summary.links ? num(summary.ads / summary.links, 1) : "1,0"} iklan/konten
                  </strong>
                </TileBesar>
              </div>

              {/* Yang Perlu Kamu Tahu (Insights) */}
              <Kartu
                judul="Yang perlu kamu tahu"
                keterangan="Dianalisis otomatis dari metrik belanja, efisiensi CPL, dan hook rate video."
              >
                {insights.length ? (
                  <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                    {insights.map((i) => (
                      <li key={i.judul} className="rounded-2xl border border-line bg-sunken p-4 space-y-1.5">
                        <div className="text-xs font-extrabold" style={{ color: NADA[i.nada].warna }}>
                          {NADA[i.nada].teks}
                        </div>
                        <div className="text-[15px] font-extrabold leading-snug text-main">{i.judul}</div>
                        <p className="text-[13px] leading-relaxed text-muted">{i.isi}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted">Belum ada cukup data untuk kesimpulan otomatis.</p>
                )}
              </Kartu>

              {/* Kesimpulan Kinerja Periode Ini */}
              <Kartu judul="Kesimpulan kinerja Creative periode ini">
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                  <Angka
                    nilai={idr(summary.ads ? summary.spend / summary.ads : 0)}
                    nama="Belanja / Iklan"
                    catatan={`Total ${num(summary.ads)} iklan`}
                  />
                  <Angka
                    nilai={num(summary.ads ? summary.leads / summary.ads : 0, 1)}
                    nama="Lead / Iklan"
                    catatan={`Total ${num(summary.leads)} lead`}
                  />
                  <Angka
                    nilai={summary.cpl === null ? "–" : idr(summary.cpl)}
                    nama="CPL Rata-rata"
                    catatan="Target ≤ Rp 50.000"
                  />
                  <Angka
                    nilai={pct(summary.ctr, 2)}
                    nama="CTR Rata-rata"
                    catatan={`${num(summary.clicks)} klik link`}
                  />
                  <Angka
                    nilai={idr(summary.cpm)}
                    nama="CPM Rata-rata"
                    catatan="Biaya per 1.000 impresi"
                  />
                  <Angka
                    nilai={summary.cpc === null ? "–" : idr(summary.cpc)}
                    nama="CPC Rata-rata"
                    catatan="Biaya per klik link"
                  />
                  <Angka
                    nilai={pct(summary.avgHookRate, 1)}
                    nama="Hook 3s Rata-rata"
                    catatan={`Hold ${pct(summary.avgHoldRate, 1)}`}
                  />
                  <Angka
                    nilai={pct(summary.ads ? (summary.winningCtr / summary.ads) * 100 : 0, 1)}
                    nama="Rasio Winning (CTR > 1%)"
                    catatan={`${num(summary.winningCtr)} dari ${num(summary.ads)} iklan`}
                  />
                </div>
              </Kartu>
            </Kelompok>

            {/* ============ ADVERTISER ============ */}
            <Kelompok id="advertiser" judul="Advertiser">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {advertisers.map((adv) => (
                  <div key={adv.name} className="rounded-3xl border border-line bg-surface p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-muted uppercase tracking-wider">Advertiser</span>
                        <h4 className="text-xl font-black text-main">{adv.name}</h4>
                      </div>
                      <span className="rounded-full bg-kobalt-soft px-3 py-1 text-xs font-black text-kobalt">
                        {num(adv.ads)} iklan ({num(adv.winning)} winning)
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="rounded-xl border border-line bg-sunken p-2.5">
                        <div className="text-[11px] font-bold text-muted">Belanja</div>
                        <div className="text-sm font-extrabold text-main tabular-nums">{idr(adv.spend)}</div>
                        <div className="text-[10px] text-muted">{pct(adv.spendShare, 1)} total</div>
                      </div>
                      <div className="rounded-xl border border-line bg-sunken p-2.5">
                        <div className="text-[11px] font-bold text-muted">Leads</div>
                        <div className="text-sm font-extrabold text-main tabular-nums">{num(adv.leads)}</div>
                        <div className="text-[10px] text-muted">{pct(adv.leadShare, 1)} total</div>
                      </div>
                      <div className="rounded-xl border border-line bg-sunken p-2.5">
                        <div className="text-[11px] font-bold text-muted">CPL</div>
                        <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {adv.cpl === null ? "–" : idr(adv.cpl)}
                        </div>
                        <div className="text-[10px] text-muted">per lead</div>
                      </div>
                      <div className="rounded-xl border border-line bg-sunken p-2.5">
                        <div className="text-[11px] font-bold text-muted">CTR Link</div>
                        <div className="text-sm font-extrabold text-main tabular-nums">{pct(adv.ctr, 2)}</div>
                        <div className="text-[10px] text-muted">{num(adv.clicks)} klik</div>
                      </div>
                    </div>

                    {/* Share Bars */}
                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between font-semibold text-muted">
                        <span>Porsi Belanja</span>
                        <span className="font-bold text-main">{pct(adv.spendShare, 1)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-sunken border border-line overflow-hidden">
                        <div
                          className="h-full rounded-full bg-kobalt"
                          style={{ width: `${Math.min(100, adv.spendShare)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {missingOwner > 0 && (
                <p className="rounded-xl bg-kunyit-soft px-4 py-3 text-xs font-semibold text-kunyit-text">
                  {num(missingOwner)} iklan belum memiliki data advertiser. Penilaian per anggota baru akurat setelah
                  kolom Advertiser diisi lengkap pada Marketing Suite.
                </p>
              )}

              {/* Tabel Lengkap Per Advertiser */}
              <Kartu judul="Tabel perbandingan advertiser" keterangan="Winning dihitung dari kolom Keterangan.">
                <div className="overflow-x-auto rounded-2xl border border-line">
                  <table className="w-full min-w-[640px] text-sm tabular-nums">
                    <thead className="bg-sunken text-xs text-muted">
                      <tr>
                        <th scope="col" className="px-3 py-2.5 text-left font-extrabold">
                          Advertiser
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-extrabold">
                          Iklan
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-extrabold">
                          Winning
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-extrabold">
                          Spend
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-extrabold">
                          Porsi Spend
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-extrabold">
                          Impresi
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-extrabold">
                          CTR %
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-extrabold">
                          Leads
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-extrabold">
                          CPL
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {advertisers.map((a) => (
                        <tr key={a.name} className="hover:bg-sunken/50">
                          <th scope="row" className="px-3 py-2.5 text-left font-bold text-main whitespace-nowrap">
                            {a.name}
                          </th>
                          <td className="px-3 py-2.5 text-right font-semibold text-main">{num(a.ads)}</td>
                          <td className="px-3 py-2.5 text-right font-bold text-rose-500">{num(a.winning)}</td>
                          <td className="px-3 py-2.5 text-right font-bold text-main">{idr(a.spend)}</td>
                          <td className="px-3 py-2.5 text-right text-muted">{pct(a.spendShare, 1)}</td>
                          <td className="px-3 py-2.5 text-right text-muted">{num(a.impressions)}</td>
                          <td className="px-3 py-2.5 text-right text-main">{pct(a.ctr, 2)}</td>
                          <td className="px-3 py-2.5 text-right font-bold text-main">{num(a.leads)}</td>
                          <td className="px-3 py-2.5 text-right font-extrabold text-emerald-700 dark:text-emerald-400">
                            {a.cpl === null ? "–" : idr(a.cpl)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Kartu>
            </Kelompok>

            {/* ============ EFISIENSI & BIAYA ============ */}
            <Kelompok id="efisiensi" judul="Efisiensi & Biaya">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Angka nilai={idr(summary.spend)} nama="Total Belanja" catatan="Semua iklan aktif & selesai" />
                <Angka nilai={num(summary.clicks)} nama="Klik Link" catatan={`CTR ${pct(summary.ctr, 2)}`} />
                <Angka nilai={num(summary.leads)} nama="Hasil Lead" catatan={`Dari ${num(summary.clicks)} klik`} />
                <Angka
                  nilai={summary.cpl === null ? "–" : idr(summary.cpl)}
                  nama="Biaya per Lead (CPL)"
                  catatan="Spend ÷ Leads"
                />
              </div>

              <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
                <Kartu
                  judul="Distribusi belanja per advertiser"
                  keterangan="Porsi anggaran yang dialokasikan ke masing-masing advertiser."
                >
                  <Donat
                    label="Diagram belanja per advertiser"
                    satuan="Rp"
                    data={advertisers.map((a, i) => ({
                      nama: a.name,
                      nilai: a.spend,
                      warna: WARNA_PALET[i % WARNA_PALET.length],
                    }))}
                  />
                </Kartu>

                <Kartu
                  judul="Distribusi belanja per format konten"
                  keterangan="Efektivitas alokasi budget pada video, carousel, atau single image."
                >
                  <Donat
                    label="Diagram belanja per format konten"
                    satuan="Rp"
                    data={formats.map((f, i) => ({
                      nama: f.format,
                      nilai: f.spend,
                      warna: WARNA_FORMAT[f.format.toLowerCase()] ?? WARNA_PALET[i % WARNA_PALET.length],
                    }))}
                  />
                </Kartu>
              </div>

              {/* Batang Baris CPL per Format */}
              <Kartu judul="CPL rata-rata per format konten" keterangan="Format dengan CPL lebih rendah lebih hemat anggaran.">
                <BatangBaris
                  warna="var(--c-hijau)"
                  data={formats
                    .filter((f) => f.cpl !== null && f.cpl > 0)
                    .map((f) => ({
                      label: f.format,
                      nilai: f.cpl ?? 0,
                      teks: idr(f.cpl ?? 0),
                    }))}
                />
              </Kartu>
            </Kelompok>

            {/* ============ KREATIF & VIDEO ============ */}
            <Kelompok id="retensi" judul="Kreatif & Video">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <Angka
                  nilai={pct(summary.avgHookRate, 1)}
                  nama="Hook 3s Rata-rata"
                  catatan="Persentase penonton lolos 3 detik"
                />
                <Angka
                  nilai={pct(summary.avgHoldRate, 1)}
                  nama="Hold Rate Rata-rata"
                  catatan="Retensi penonton hingga akhir"
                />
                <Angka
                  nilai={`${num(summary.avgPlayTime, 1)} dtk`}
                  nama="Rata-rata Waktu Tonton"
                  catatan="Play time rata-rata penonton"
                />
                <Angka nilai={num(summary.thruplays)} nama="Thruplays" catatan="Tayangan video ≥ 15 detik" />
                <Angka nilai={num(summary.views3s)} nama="3s Video Views" catatan="Total tontonan minimal 3 detik" />
              </div>

              {/* Top Video Creatives dengan Hook Tertinggi */}
              <Kartu
                judul="Iklan video dengan Hook 3s tertinggi"
                keterangan="Iklan video dengan daya tarik pembuka terbaik (minimal 100 impresi)."
              >
                <div className="overflow-x-auto rounded-2xl border border-line">
                  <table className="w-full min-w-[640px] text-sm tabular-nums">
                    <thead className="bg-sunken text-xs text-muted">
                      <tr>
                        <th scope="col" className="px-3 py-2.5 text-left font-extrabold">
                          Nama Iklan
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-left font-extrabold">
                          Advertiser
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-extrabold">
                          Hook Rate 3s
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-extrabold">
                          Hold Rate
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-extrabold">
                          Waktu Tonton
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-extrabold">
                          Impresi
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-extrabold">
                          Leads
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {rows
                        .filter((r) => Number(r["HOOK RATE %"]) > 0 && Number(r.IMPRESSION) >= 100)
                        .sort((a, b) => Number(b["HOOK RATE %"]) - Number(a["HOOK RATE %"]))
                        .slice(0, 8)
                        .map((r, i) => (
                          <tr key={`${i}-${r["NAMA IKLAN"]}`} className="hover:bg-sunken/50">
                            <td className="px-3 py-2.5 min-w-[200px]">
                              <div className="font-bold text-main line-clamp-1">{r["NAMA IKLAN"] || "–"}</div>
                              <div className="text-xs text-muted">
                                {r.PRODUK || "–"} · {r.CREATOR ? `Creator: ${r.CREATOR}` : "–"}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-main">{r.ADVERTISER || "–"}</td>
                            <td className="px-3 py-2.5 text-right font-extrabold text-amber-600 dark:text-amber-400">
                              {pct(Number(r["HOOK RATE %"]) || 0, 1)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-semibold text-main">
                              {pct(Number(r["HOLD RATE %"]) || 0, 1)}
                            </td>
                            <td className="px-3 py-2.5 text-right text-muted">
                              {num(Number(r["AVERAGE PLAY TIME"]) || 0, 1)} dtk
                            </td>
                            <td className="px-3 py-2.5 text-right text-muted">{num(Number(r.IMPRESSION) || 0)}</td>
                            <td className="px-3 py-2.5 text-right font-bold text-main">{num(Number(r.LEADS) || 0)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </Kartu>
            </Kelompok>

            {/* ============ FORMAT & PRODUK ============ */}
            <Kelompok id="format-produk" judul="Format & Produk">
              <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
                {/* Format breakdown */}
                <Kartu judul="Kinerja per format konten" keterangan="Perbandingan spend, lead, dan CPL tiap format.">
                  <div className="overflow-x-auto rounded-2xl border border-line">
                    <table className="w-full text-sm tabular-nums">
                      <thead className="bg-sunken text-xs text-muted">
                        <tr>
                          <th scope="col" className="px-3 py-2 text-left font-extrabold">
                            Format
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            Iklan
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            Spend
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            Leads
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            CPL
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {formats.map((f) => (
                          <tr key={f.format} className="hover:bg-sunken/50">
                            <th scope="row" className="px-3 py-2 text-left font-bold text-main">
                              {f.format}
                            </th>
                            <td className="px-3 py-2 text-right text-muted">{num(f.ads)}</td>
                            <td className="px-3 py-2 text-right font-bold text-main">{idr(f.spend)}</td>
                            <td className="px-3 py-2 text-right font-bold text-main">{num(f.leads)}</td>
                            <td className="px-3 py-2 text-right font-extrabold text-emerald-700 dark:text-emerald-400">
                              {f.cpl === null ? "–" : idr(f.cpl)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Kartu>

                {/* Produk breakdown */}
                <Kartu judul="Kinerja per produk" keterangan="Sebaran iklan dan efisiensi leads per paket produk.">
                  <div className="overflow-x-auto rounded-2xl border border-line">
                    <table className="w-full text-sm tabular-nums">
                      <thead className="bg-sunken text-xs text-muted">
                        <tr>
                          <th scope="col" className="px-3 py-2 text-left font-extrabold">
                            Produk
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            Iklan
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            Spend
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            Leads
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            CPL
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {products.map((p) => (
                          <tr key={p.product} className="hover:bg-sunken/50">
                            <th scope="row" className="px-3 py-2 text-left font-bold text-main">
                              {p.product}
                            </th>
                            <td className="px-3 py-2 text-right text-muted">{num(p.ads)}</td>
                            <td className="px-3 py-2 text-right font-bold text-main">{idr(p.spend)}</td>
                            <td className="px-3 py-2 text-right font-bold text-main">{num(p.leads)}</td>
                            <td className="px-3 py-2 text-right font-extrabold text-emerald-700 dark:text-emerald-400">
                              {p.cpl === null ? "–" : idr(p.cpl)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Kartu>
              </div>
            </Kelompok>

            {/* ============ CREATOR & EDITOR ============ */}
            <Kelompok id="kreator" judul="Creator & Editor">
              <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
                {/* Creator List */}
                <Kartu
                  judul="Kontribusi Creator"
                  keterangan="Creator yang materinya digunakan dalam kampanye iklan Meta. Dihubungkan ke profil tim internal bila cocok."
                >
                  <div className="overflow-x-auto rounded-2xl border border-line">
                    <table className="w-full text-sm tabular-nums">
                      <thead className="bg-sunken text-xs text-muted">
                        <tr>
                          <th scope="col" className="px-3 py-2 text-left font-extrabold">
                            Creator
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            Iklan
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold" title="Target CTR > 1%">
                            Winning (CTR &gt; 1%)
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            CTR Maks
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            Leads
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            CPL
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {creators.slice(0, 10).map((c) => {
                          const m = matchMember(c.creator, members);
                          return (
                            <tr key={c.creator} className="hover:bg-sunken/50">
                              <th scope="row" className="px-3 py-2 text-left font-bold text-main">
                                <div className="flex items-center gap-2">
                                  {m ? (
                                    <span className="grid size-6 place-items-center rounded-full bg-kobalt-soft text-[10px] font-black text-kobalt uppercase">
                                      {m.nickname.charAt(0)}
                                    </span>
                                  ) : null}
                                  <div>
                                    <span className="text-main font-bold">{c.creator}</span>
                                    {m && (
                                      <span className="ml-1.5 rounded bg-kobalt-soft text-kobalt text-[10px] font-bold px-1.5 py-0.5">
                                        @{m.nickname}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </th>
                              <td className="px-3 py-2 text-right text-muted">{num(c.ads)}</td>
                              <td className="px-3 py-2 text-right font-bold text-rose-500">{num(c.winningCtr)}</td>
                              <td className="px-3 py-2 text-right font-semibold">
                                {c.maxCtr > 0 ? (
                                  <span className={c.maxCtr > TARGET_CTR ? "text-emerald-700 dark:text-emerald-400 font-extrabold" : "text-main"}>
                                    {pct(c.maxCtr, 2)}
                                  </span>
                                ) : "–"}
                              </td>
                              <td className="px-3 py-2 text-right font-bold text-main">{num(c.leads)}</td>
                              <td className="px-3 py-2 text-right font-extrabold text-emerald-700 dark:text-emerald-400">
                                {c.cpl === null ? "–" : idr(c.cpl)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Kartu>

                {/* Editor List */}
                <Kartu
                  judul="Kontribusi Editor"
                  keterangan="Editor video/desain yang materinya digunakan dalam kampanye iklan Meta. Dihubungkan ke profil tim internal bila cocok."
                >
                  <div className="overflow-x-auto rounded-2xl border border-line">
                    <table className="w-full text-sm tabular-nums">
                      <thead className="bg-sunken text-xs text-muted">
                        <tr>
                          <th scope="col" className="px-3 py-2 text-left font-extrabold">
                            Editor
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            Iklan
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold" title="Target CTR > 1%">
                            Winning (CTR &gt; 1%)
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            CTR Maks
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            Leads
                          </th>
                          <th scope="col" className="px-3 py-2 text-right font-extrabold">
                            CPL
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {editors.slice(0, 10).map((e) => {
                          const m = matchMember(e.editor, members);
                          return (
                            <tr key={e.editor} className="hover:bg-sunken/50">
                              <th scope="row" className="px-3 py-2 text-left font-bold text-main">
                                <div className="flex items-center gap-2">
                                  {m ? (
                                    <span className="grid size-6 place-items-center rounded-full bg-kobalt-soft text-[10px] font-black text-kobalt uppercase">
                                      {m.nickname.charAt(0)}
                                    </span>
                                  ) : null}
                                  <div>
                                    <span className="text-main font-bold">{e.editor}</span>
                                    {m && (
                                      <span className="ml-1.5 rounded bg-kobalt-soft text-kobalt text-[10px] font-bold px-1.5 py-0.5">
                                        @{m.nickname}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </th>
                              <td className="px-3 py-2 text-right text-muted">{num(e.ads)}</td>
                              <td className="px-3 py-2 text-right font-bold text-rose-500">{num(e.winningCtr)}</td>
                              <td className="px-3 py-2 text-right font-semibold">
                                {e.maxCtr > 0 ? (
                                  <span className={e.maxCtr > TARGET_CTR ? "text-emerald-700 dark:text-emerald-400 font-extrabold" : "text-main"}>
                                    {pct(e.maxCtr, 2)}
                                  </span>
                                ) : "–"}
                              </td>
                              <td className="px-3 py-2 text-right font-bold text-main">{num(e.leads)}</td>
                              <td className="px-3 py-2 text-right font-extrabold text-emerald-700 dark:text-emerald-400">
                                {e.cpl === null ? "–" : idr(e.cpl)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Kartu>
              </div>
            </Kelompok>

            {/* ============ DAFTAR IKLAN (INTERAKTIF SEPERTI SOSMED) ============ */}
            <Kelompok id="daftar" judul="Daftar Iklan Creative">
              <section className="card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-main">
                      Semua Iklan ({num(filtered.length)})
                    </h3>
                    <p className="text-xs text-muted mt-0.5">
                      Gunakan filter dan kolom sortir untuk menganalisis efektivitas setiap materi iklan.
                    </p>
                  </div>

                  {/* Search box */}
                  <div className="relative min-w-[240px] max-sm:w-full">
                    <Search className="absolute left-3 top-2.5 size-4 text-muted pointer-events-none" />
                    <input
                      type="text"
                      aria-label="Cari iklan Creative"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setLimit(25);
                      }}
                      placeholder="Cari iklan, creator, campaign…"
                      className="input pl-9 text-xs"
                    />
                    {search && (
                      <button
                        type="button"
                        onClick={() => setSearch("")}
                        className="absolute right-2.5 top-2.5 text-muted hover:text-main"
                      >
                        <X className="size-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Filter Pills */}
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-line text-xs">
                  <span className="font-bold text-muted mr-1">Status:</span>
                  {[
                    ["semua", "Semua"],
                    ["winning", "🔥 Winning (CTR > 1%)"],
                    ["aktif", "Aktif"],
                    ["leads", "Ada Lead"],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setFilterStatus(key);
                        setLimit(25);
                      }}
                      className={clsx(
                        "tap inline-flex h-8 items-center rounded-full border px-3 text-xs font-bold transition-colors cursor-pointer",
                        filterStatus === key
                          ? "border-kobalt bg-kobalt text-white dark:text-black"
                          : "border-control bg-surface text-main hover:border-kobalt hover:text-kobalt"
                      )}
                    >
                      {label}
                    </button>
                  ))}

                  {advertisers.length > 1 && (
                    <>
                      <span className="font-bold text-muted ml-2 mr-1">Adv:</span>
                      <button
                        type="button"
                        onClick={() => {
                          setFilterAdvertiser("semua");
                          setLimit(25);
                        }}
                        className={clsx(
                          "tap inline-flex h-8 items-center rounded-full border px-3 text-xs font-bold transition-colors cursor-pointer",
                          filterAdvertiser === "semua"
                            ? "border-kobalt bg-kobalt text-white dark:text-black"
                            : "border-control bg-surface text-main hover:border-kobalt hover:text-kobalt"
                        )}
                      >
                        Semua
                      </button>
                      {advertisers.map((a) => (
                        <button
                          key={a.name}
                          type="button"
                          onClick={() => {
                            setFilterAdvertiser(a.name.toLowerCase());
                            setLimit(25);
                          }}
                          className={clsx(
                            "tap inline-flex h-8 items-center rounded-full border px-3 text-xs font-bold transition-colors cursor-pointer",
                            filterAdvertiser === a.name.toLowerCase()
                              ? "border-kobalt bg-kobalt text-white dark:text-black"
                              : "border-control bg-surface text-main hover:border-kobalt hover:text-kobalt"
                          )}
                        >
                          {a.name}
                        </button>
                      ))}
                    </>
                  )}

                  {uniqueFormats.length > 1 && (
                    <>
                      <span className="font-bold text-muted ml-2 mr-1">Format:</span>
                      <button
                        type="button"
                        onClick={() => {
                          setFilterFormat("semua");
                          setLimit(25);
                        }}
                        className={clsx(
                          "tap inline-flex h-8 items-center rounded-full border px-3 text-xs font-bold transition-colors cursor-pointer",
                          filterFormat === "semua"
                            ? "border-kobalt bg-kobalt text-white dark:text-black"
                            : "border-control bg-surface text-main hover:border-kobalt hover:text-kobalt"
                        )}
                      >
                        Semua
                      </button>
                      {uniqueFormats.map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => {
                            setFilterFormat(f.toLowerCase());
                            setLimit(25);
                          }}
                          className={clsx(
                            "tap inline-flex h-8 items-center rounded-full border px-3 text-xs font-bold transition-colors cursor-pointer",
                            filterFormat === f.toLowerCase()
                              ? "border-kobalt bg-kobalt text-white dark:text-black"
                              : "border-control bg-surface text-main hover:border-kobalt hover:text-kobalt"
                          )}
                        >
                          {f}
                        </button>
                      ))}
                    </>
                  )}

                  {uniqueProducts.length > 1 && (
                    <>
                      <span className="font-bold text-muted ml-2 mr-1">Produk:</span>
                      <button
                        type="button"
                        onClick={() => {
                          setFilterProduk("semua");
                          setLimit(25);
                        }}
                        className={clsx(
                          "tap inline-flex h-8 items-center rounded-full border px-3 text-xs font-bold transition-colors cursor-pointer",
                          filterProduk === "semua"
                            ? "border-kobalt bg-kobalt text-white dark:text-black"
                            : "border-control bg-surface text-main hover:border-kobalt hover:text-kobalt"
                        )}
                      >
                        Semua
                      </button>
                      {uniqueProducts.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => {
                            setFilterProduk(p.toLowerCase());
                            setLimit(25);
                          }}
                          className={clsx(
                            "tap inline-flex h-8 items-center rounded-full border px-3 text-xs font-bold transition-colors cursor-pointer",
                            filterProduk === p.toLowerCase()
                              ? "border-kobalt bg-kobalt text-white dark:text-black"
                              : "border-control bg-surface text-main hover:border-kobalt hover:text-kobalt"
                          )}
                        >
                          {p}
                        </button>
                      ))}
                    </>
                  )}
                </div>

                {/* Sorting Pills */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line text-xs">
                  <span className="font-bold text-muted mr-1">Urutkan:</span>
                  <button
                    type="button"
                    onClick={() => toggleSort("ctr")}
                    aria-label="Urutkan menurut CTR Tertinggi"
                    className={clsx(
                      "tap inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors shadow-xs",
                      sort?.key === "ctr"
                        ? "border-emerald-600 bg-emerald-600 text-white dark:text-black"
                        : "border-emerald-600/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/20"
                    )}
                  >
                    <Zap className="size-3.5" />
                    CTR Tertinggi (Winning)
                    {sort?.key === "ctr" ? (
                      sort.dir === "asc" ? (
                        <ArrowUp className="size-3" />
                      ) : (
                        <ArrowDown className="size-3" />
                      )
                    ) : (
                      <ChevronsUpDown className="size-3 opacity-50" />
                    )}
                  </button>
                  <PilUrut label="Spend" k="spend" sort={sort} onSort={toggleSort} />
                  <PilUrut label="Leads" k="leads" sort={sort} onSort={toggleSort} />
                  <PilUrut label="CPL" k="cpl" sort={sort} onSort={toggleSort} />
                  <PilUrut label="Hook 3s %" k="hook" sort={sort} onSort={toggleSort} />
                  <PilUrut label="Impresi" k="impressions" sort={sort} onSort={toggleSort} />
                </div>

                {/* Daftar Konten Table */}
                <div className="overflow-x-auto rounded-2xl border border-line">
                  <table className="w-full min-w-[760px] text-sm tabular-nums">
                    <thead className="bg-sunken text-xs text-muted">
                      <tr>
                        <th scope="col" className="px-3.5 py-3 text-left font-extrabold min-w-[240px]">
                          Materi Iklan & Info
                        </th>
                        <th scope="col" className="px-3 py-3 text-left font-extrabold">
                          Adv
                        </th>
                        <th scope="col" className="px-3 py-3 text-right font-extrabold">
                          Spend
                        </th>
                        <th scope="col" className="px-3 py-3 text-right font-extrabold">
                          Impresi
                        </th>
                        <th scope="col" className="px-3 py-3 text-right font-extrabold" title="Target Winning CTR > 1%">
                          CTR Link (Target &gt; 1%)
                        </th>
                        <th scope="col" className="px-3 py-3 text-right font-extrabold">
                          Hook 3s
                        </th>
                        <th scope="col" className="px-3 py-3 text-right font-extrabold">
                          Leads
                        </th>
                        <th scope="col" className="px-3 py-3 text-right font-extrabold">
                          CPL
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filtered.slice(0, limit).map((r, i) => {
                        const ctr = getAdCtr(r);
                        const isWinning = isWinningAd(r);
                        const hasLeads = (Number(r.LEADS) || 0) > 0;
                        const cplVal = hasLeads ? (Number(r.SPEND) || 0) / Number(r.LEADS) : null;
                        const hookVal = Number(r["HOOK RATE %"]) || 0;
                        const crMember = matchMember(r.CREATOR, members);
                        const edMember = matchMember(r.EDITOR, members);

                        return (
                          <tr key={`${i}-${r["NAMA IKLAN"]}`} className="hover:bg-sunken/40 transition-colors">
                            <td className="px-3.5 py-3 min-w-[240px] max-w-sm">
                              <div className="flex items-start gap-2">
                                {isWinning ? (
                                  <span
                                    title="Winning Content (CTR > 1%)"
                                    className="shrink-0 mt-0.5 rounded-full bg-rose-500/15 text-rose-500 px-2 py-0.5 text-[10px] font-black inline-flex items-center gap-1"
                                  >
                                    <Flame className="size-3" /> Winning
                                  </span>
                                ) : r.KETERANGAN.trim().toLocaleLowerCase("id-ID") === "winning" ? (
                                  <span
                                    title="Label Winning dari Marketing Suite"
                                    className="shrink-0 mt-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 text-[10px] font-bold"
                                  >
                                    Winning Meta
                                  </span>
                                ) : null}
                                <div className="min-w-0">
                                  <p
                                    className="font-bold text-main line-clamp-2 leading-snug"
                                    title={r["NAMA IKLAN"]}
                                  >
                                    {r["NAMA IKLAN"] || "Tanpa Nama Iklan"}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] text-muted font-medium">
                                    <span className="rounded-md bg-sunken px-1.5 py-0.5 font-bold text-main border border-line">
                                      {r.PRODUK || "–"}
                                    </span>
                                    <span>·</span>
                                    <span>{r["FORMAT KONTEN"] || "–"}</span>
                                    {r.CREATOR && (
                                      <>
                                        <span>·</span>
                                        <span className={crMember ? "font-bold text-kobalt" : ""}>
                                          Cr: {r.CREATOR}
                                          {crMember ? ` (@${crMember.nickname})` : ""}
                                        </span>
                                      </>
                                    )}
                                    {r.EDITOR && (
                                      <>
                                        <span>·</span>
                                        <span className={edMember ? "font-bold text-kobalt" : ""}>
                                          Ed: {r.EDITOR}
                                          {edMember ? ` (@${edMember.nickname})` : ""}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                  {r["LINK KONTEN"] && r["LINK KONTEN"].startsWith("https://") && (
                                    <a
                                      href={r["LINK KONTEN"]}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] text-kobalt font-bold hover:underline mt-1"
                                    >
                                      Lihat konten <ExternalLink className="size-2.5" />
                                    </a>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="px-3 py-3 text-left font-semibold text-main whitespace-nowrap">
                              <span className="rounded-lg bg-kobalt-soft px-2 py-1 text-xs font-bold text-kobalt">
                                {r.ADVERTISER || "–"}
                              </span>
                            </td>

                            <td className="px-3 py-3 text-right font-bold text-main whitespace-nowrap">
                              {idr(Number(r.SPEND) || 0)}
                            </td>

                            <td className="px-3 py-3 text-right text-muted whitespace-nowrap">
                              <div>{num(Number(r.IMPRESSION) || 0)}</div>
                              {Number(r.REACH) > 0 && (
                                <div className="text-[10px] text-muted">
                                  Reach: {num(Number(r.REACH))}
                                </div>
                              )}
                            </td>

                            <td className="px-3 py-3 text-right font-semibold text-main whitespace-nowrap">
                              <div>
                                {isWinning ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 text-xs font-black">
                                    ✓ {ctr.toFixed(2)}%
                                  </span>
                                ) : (
                                  <span className="text-main font-semibold">{ctr.toFixed(2)}%</span>
                                )}
                              </div>
                              <div className="text-[10px] text-muted">{num(Number(r["LINK CLICKS"]) || 0)} klik</div>
                            </td>

                            <td className="px-3 py-3 text-right whitespace-nowrap">
                              {hookVal > 0 ? (
                                <div>
                                  <span
                                    className={clsx(
                                      "font-extrabold",
                                      hookVal >= 30 ? "text-amber-600 dark:text-amber-400" : "text-main"
                                    )}
                                  >
                                    {hookVal.toFixed(1)}%
                                  </span>
                                  {Number(r["HOLD RATE %"]) > 0 && (
                                    <div className="text-[10px] text-muted">
                                      Hold: {Number(r["HOLD RATE %"]).toFixed(1)}%
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-muted">–</span>
                              )}
                            </td>

                            <td className="px-3 py-3 text-right font-bold text-main whitespace-nowrap">
                              <span
                                className={clsx(
                                  "rounded-lg px-2 py-0.5",
                                  hasLeads ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" : "text-muted"
                                )}
                              >
                                {num(Number(r.LEADS) || 0)}
                              </span>
                            </td>

                            <td className="px-3 py-3 text-right font-extrabold whitespace-nowrap">
                              {cplVal !== null ? (
                                <span className={cplVal <= 50000 ? "text-emerald-700 dark:text-emerald-400" : "text-main"}>
                                  {idr(cplVal)}
                                </span>
                              ) : (
                                <span className="text-muted">–</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {filtered.length === 0 && (
                  <div className="p-8 text-center text-sm text-muted rounded-2xl border border-dashed border-line">
                    Tidak ada iklan yang sesuai dengan filter atau pencarian Anda.
                  </div>
                )}

                {filtered.length > limit && (
                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => setLimit((n) => Math.min(n + 50, filtered.length))}
                      className="btn-outline text-xs font-bold px-4 h-9"
                    >
                      Tampilkan 50 iklan lagi (tersisa {filtered.length - limit})
                    </button>
                  </div>
                )}
              </section>
            </Kelompok>
          </div>
        </>
      ) : (
        <section className="card p-8 text-center space-y-4">
          <FileSpreadsheet className="size-12 text-muted mx-auto" />
          <div>
            <h3 className="text-base font-extrabold text-main">Belum Ada Data Creative</h3>
            <p className="text-sm text-muted mt-1 max-w-md mx-auto">
              {canImport
                ? "Impor berkas CSV dari tab Creative Marketing Suite Mr.BOB untuk mulai melihat analisis performa iklan."
                : "Minta super admin atau leader Marketing untuk mengimpor CSV Creative."}
            </p>
          </div>
          {canImport && (
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="btn bg-kobalt text-white text-xs font-bold px-4 h-9 inline-flex items-center gap-1.5 dark:text-black"
            >
              <Upload className="size-4" /> Pilih CSV Creative
            </button>
          )}
        </section>
      )}

      {/* ============ MODAL IMPOR CSV ============ */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="card w-full max-w-lg p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-black text-lg text-main">Impor CSV Creative</h3>
                <p className="text-xs text-muted mt-0.5">
                  Ekspor dari tab Creative pada Marketing Suite Mr.BOB.
                </p>
              </div>
              <button
                type="button"
                className="btn-ghost p-1.5 rounded-full cursor-pointer"
                onClick={() => setShowImportModal(false)}
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-line bg-sunken p-4 text-xs text-muted space-y-2 leading-relaxed">
              <p className="font-bold text-main">Aturan data yang disimpan:</p>
              <ul className="list-disc pl-4 space-y-1">
                <li>Semua iklan dari advertiser <strong>Ryant</strong>.</li>
                <li>Iklan dari advertiser <strong>Khabib</strong> khusus produk <strong>HOLIDAY</strong>.</li>
                <li>Iklan Thoha dan produk lain tidak dimasukkan ke dalam penilaian marketing ini.</li>
                <li>Ukuran berkas CSV maksimal 5 MB.</li>
              </ul>
            </div>

            <div className="p-6 rounded-2xl border-2 border-dashed border-line text-center space-y-3 bg-surface hover:bg-sunken/40 transition-colors">
              <Upload className="size-8 text-kobalt mx-auto" />
              <div>
                <label className="inline-flex cursor-pointer items-center rounded-xl bg-kobalt px-4 py-2.5 text-xs font-extrabold text-white dark:text-black shadow-xs hover:brightness-110">
                  {busy ? "Menyimpan ke database…" : "Pilih File CSV"}
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    disabled={busy}
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void importCsv(file);
                      e.target.value = "";
                    }}
                  />
                </label>
                <p className="text-[11px] text-muted mt-2">Format .csv dengan encoding UTF-8 standar.</p>
              </div>
            </div>

            {message && (
              <p
                role="status"
                className="text-xs font-bold rounded-xl bg-kunyit-soft px-3 py-2 text-kunyit-text"
              >
                {message}
              </p>
            )}

            <div className="flex items-center justify-end pt-2 border-t border-line">
              <button
                type="button"
                className="btn-ghost h-9 px-4 text-xs font-semibold"
                onClick={() => setShowImportModal(false)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PilUrut({
  label,
  k,
  sort,
  onSort,
}: {
  label: string;
  k: string;
  sort: SortState;
  onSort: (k: string) => void;
}) {
  const aktif = sort?.key === k;
  const Ikon = !aktif ? ChevronsUpDown : sort!.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={() => onSort(k)}
      aria-pressed={aktif}
      aria-label={`Urutkan menurut ${label}`}
      className={clsx(
        "tap inline-flex h-8 items-center justify-center gap-1 rounded-full border px-2.5 text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors",
        aktif
          ? "border-kobalt bg-kobalt text-white dark:text-black"
          : "border-control bg-surface text-main hover:border-kobalt hover:text-kobalt"
      )}
    >
      {label}
      <Ikon className={clsx("size-3 shrink-0", !aktif && "opacity-50")} aria-hidden />
    </button>
  );
}

function TileBesar({
  garis,
  judul,
  nilai,
  children,
}: {
  garis: string;
  judul: string;
  nilai: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-line bg-surface p-5 min-w-0" style={{ borderTop: `5px solid ${garis}` }}>
      <div className="text-[13px] font-bold text-muted">{judul}</div>
      <div className="my-2 text-3xl sm:text-4xl font-black leading-tight text-main tabular-nums">{nilai}</div>
      <div className="text-[13px] text-muted">{children}</div>
    </div>
  );
}
