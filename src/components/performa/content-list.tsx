"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import clsx from "clsx";
import { ArrowDown, ArrowUp, ChevronsUpDown, ExternalLink, Flame, Images, Search, Video } from "lucide-react";
import { formatDate } from "@/lib/date";
import { TARGET_ER } from "@/lib/performa";
import { useSort, type SortGetters, type SortState } from "@/lib/use-sort";
import { angka } from "./chart";

export interface BarisKonten {
  id: string;
  title: string;
  format: string;
  formatLabel: string;
  publishAt: string | null;
  url: string | null;
  thumb: string | null;
  pic: string | null;
  /** null = metrik belum diisi. */
  m: {
    views: number;
    reach: number;
    likes: number;
    comments: number;
    shares: number;
    saves: number;
    er: number;
    hook: number;
    watch: number;
    viral: boolean;
    sumber: string;
  } | null;
  dikecualikan: boolean;
}

export interface Kolom {
  key: string;
  label: string;
  nilai: (b: BarisKonten) => number | null;
  teks: (b: BarisKonten) => React.ReactNode;
}

const strip = <span className="text-muted">–</span>;
const kol = (key: string, label: string, ambil: (m: NonNullable<BarisKonten["m"]>) => number, teks?: (n: number) => React.ReactNode): Kolom => ({
  key,
  label,
  nilai: (b) => (b.m ? ambil(b.m) : null),
  teks: (b) => (b.m ? (teks ? teks(ambil(b.m)) : angka(ambil(b.m))) : strip),
});

export const KOLOM_IG: Kolom[] = [
  kol("views", "Views", (m) => m.views),
  kol("reach", "Reach", (m) => m.reach, (n) => (n > 0 ? angka(n) : strip)),
  kol("likes", "Like", (m) => m.likes),
  kol("comments", "Komen", (m) => m.comments),
  kol("shares", "Share", (m) => m.shares),
  kol("saves", "Save", (m) => m.saves),
  kol("er", "ER", (m) => m.er, (n) => <ER n={n} />),
];

export const KOLOM_TIKTOK: Kolom[] = [
  kol("views", "Views", (m) => m.views),
  kol("likes", "Like", (m) => m.likes),
  kol("comments", "Komen", (m) => m.comments),
  kol("shares", "Share", (m) => m.shares),
  kol("er", "ER", (m) => m.er, (n) => <ER n={n} />),
  kol("hook", "Hook 3s", (m) => m.hook, (n) => (n > 0 ? `${angka(n, 1)}%` : strip)),
  kol("watch", "Tonton", (m) => m.watch, (n) => (n > 0 ? `${angka(n)} dtk` : strip)),
];

/** ER selalu disertai tanda, tidak hanya warna. */
function ER({ n }: { n: number }) {
  const lolos = n >= TARGET_ER;
  return (
    <span style={{ color: lolos ? "var(--c-hijau)" : n >= TARGET_ER / 2 ? "var(--c-target)" : "var(--text)" }}>
      {lolos ? "✓ " : ""}
      {angka(n, 2)}%
    </span>
  );
}

function PilUrut({ label, k, sort, onSort, className }: { label: string; k: string; sort: SortState; onSort: (k: string) => void; className?: string }) {
  const aktif = sort?.key === k;
  const Ikon = !aktif ? ChevronsUpDown : sort!.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={() => onSort(k)}
      aria-pressed={aktif}
      aria-label={`Urutkan menurut ${label}${aktif ? (sort!.dir === "asc" ? ", sekarang dari kecil ke besar" : ", sekarang dari besar ke kecil") : ""}`}
      className={clsx(
        "tap inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors py-0.5",
        aktif
          ? "text-emerald-400 font-extrabold underline decoration-emerald-400 decoration-2 underline-offset-4"
          : "text-muted hover:text-main",
        className
      )}
    >
      {label}
      <Ikon className={clsx("size-3 shrink-0", !aktif ? "opacity-40" : "text-emerald-400")} aria-hidden />
    </button>
  );
}

function Gambar({ src, reels }: { src: string | null; reels: boolean }) {
  const [rusak, setRusak] = useState(false);
  const Ikon = reels ? Video : Images;
  return (
    <div className="relative grid h-[72px] w-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-surface">
      {src && !rusak ? (
        <Image src={src} alt="" fill sizes="64px" className="object-cover" onError={() => setRusak(true)} />
      ) : (
        <Ikon className="size-5 text-muted" aria-hidden />
      )}
    </div>
  );
}

type Saring = "semua" | "er" | "viral" | "dikecualikan";

export function DaftarKonten({
  judul,
  baris,
  kolom,
  aksi,
  kosong,
  sibuk,
}: {
  judul: string;
  baris: BarisKonten[];
  kolom: Kolom[];
  /** Tombol per konten (Ubah, Kecualikan). */
  aksi: (b: BarisKonten) => React.ReactNode;
  kosong: string;
  sibuk?: boolean;
}) {
  const [format, setFormat] = useState("semua");
  const [saring, setSaring] = useState<Saring>("semua");
  const [cari, setCari] = useState("");

  const formats = useMemo(() => [...new Map(baris.map((b) => [b.format, b.formatLabel])).entries()], [baris]);
  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return baris.filter(
      (b) =>
        (format === "semua" || b.format === format) &&
        (saring === "semua" ||
          (saring === "er" && (b.m?.er ?? 0) >= TARGET_ER) ||
          (saring === "viral" && Boolean(b.m?.viral)) ||
          (saring === "dikecualikan" && b.dikecualikan)) &&
        (!q || b.title.toLowerCase().includes(q) || (b.pic ?? "").toLowerCase().includes(q))
    );
  }, [baris, format, saring, cari]);

  const getters: SortGetters<BarisKonten> = {
    konten: (b) => b.title,
    tanggal: (b) => b.publishAt,
    pic: (b) => b.pic,
    interaksi: (b) => (b.m ? b.m.likes + b.m.comments + b.m.shares + b.m.saves : null),
    viral: (b) => b.m?.viral ?? null,
    sumber: (b) => `${b.m?.sumber ?? "manual"}${b.dikecualikan ? " dikecualikan" : ""}`,
    ...Object.fromEntries(kolom.map((k) => [k.key, k.nilai])),
  };
  const tabel = useSort<BarisKonten>(tersaring, getters);
  const urut = (k: string, label: string, className?: string) => (
    <PilUrut key={k} k={k} label={label} sort={tabel.sort} onSort={tabel.toggle} className={className} />
  );

  // Lebar kolom sama untuk judul pil dan isi kartu supaya angkanya sejajar.
  const grid = { "--kolom": `minmax(220px,1fr) 64px repeat(${kolom.length}, minmax(60px,76px)) 112px` } as React.CSSProperties;

  return (
    <section id="daftar" aria-label={judul} className={clsx("@container scroll-mt-40 lg:scroll-mt-24 space-y-3 transition-opacity", sibuk && "opacity-60")} style={grid}>
      <h2 className="flex items-center gap-2.5 text-xl font-extrabold text-main">
        <span aria-hidden className="h-5 w-1.5 rounded-full bg-kobalt" />
        {judul} ({tersaring.length === baris.length ? baris.length : `${tersaring.length} dari ${baris.length}`})
      </h2>

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
          {/* Saring Format: hanya tampil jika lebih dari 1 jenis format */}
          {formats.length > 1 && (
            <div role="group" aria-label="Saring format" className="flex items-center gap-1.5 text-muted">
              <span className="font-bold text-main">Format:</span>
              <button
                type="button"
                className={clsx(
                  "tap cursor-pointer transition-colors py-0.5",
                  format === "semua"
                    ? "text-emerald-400 font-extrabold underline decoration-emerald-400 decoration-2 underline-offset-4"
                    : "text-muted hover:text-main"
                )}
                aria-pressed={format === "semua"}
                onClick={() => setFormat("semua")}
              >
                Semua
              </button>
              {formats.map(([v, label]) => (
                <React.Fragment key={v}>
                  <span className="text-line select-none">|</span>
                  <button
                    type="button"
                    className={clsx(
                      "tap cursor-pointer transition-colors py-0.5",
                      format === v
                        ? "text-emerald-400 font-extrabold underline decoration-emerald-400 decoration-2 underline-offset-4"
                        : "text-muted hover:text-main"
                    )}
                    aria-pressed={format === v}
                    onClick={() => setFormat(v)}
                  >
                    {label}
                  </button>
                </React.Fragment>
              ))}
              <span className="text-line select-none mx-1">·</span>
            </div>
          )}

          {/* Saring Status: Plain Text with | Divider */}
          <div role="group" aria-label="Saring status" className="flex items-center gap-1.5 text-muted">
            <span className="font-bold text-main">Filter:</span>
            <button
              type="button"
              className={clsx(
                "tap cursor-pointer transition-colors py-0.5",
                saring === "semua"
                  ? "text-emerald-400 font-extrabold underline decoration-emerald-400 decoration-2 underline-offset-4"
                  : "text-muted hover:text-main"
              )}
              aria-pressed={saring === "semua"}
              onClick={() => setSaring("semua")}
            >
              Semua
            </button>
            {([["er", `ER ≥ ${TARGET_ER}%`], ["viral", "Viral"], ["dikecualikan", "Dikecualikan"]] as const).map(([v, label]) => (
              <React.Fragment key={v}>
                <span className="text-line select-none">|</span>
                <button
                  type="button"
                  className={clsx(
                    "tap cursor-pointer transition-colors py-0.5",
                    saring === v
                      ? "text-emerald-400 font-extrabold underline decoration-emerald-400 decoration-2 underline-offset-4"
                      : "text-muted hover:text-main"
                  )}
                  aria-pressed={saring === v}
                  onClick={() => setSaring((s) => (s === v ? "semua" : v))}
                >
                  {label}
                </button>
              </React.Fragment>
            ))}
          </div>
        </div>

        <label className="relative ml-auto w-full sm:w-60">
          <span className="sr-only">Cari judul atau PIC</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" className="input pl-9" placeholder="Cari judul atau PIC" value={cari} onChange={(e) => setCari(e.target.value)} />
        </label>
      </div>

      <div role="group" aria-label="Urutkan" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span className="font-bold text-main">Urutkan:</span>
        {urut("tanggal", "Tanggal")}
        <span className="text-line select-none">|</span>
        {urut("interaksi", "Interaksi")}
        <span className="text-line select-none">|</span>
        {urut("viral", "Viral")}
        <span className="text-line select-none">|</span>
        {urut("sumber", "Sumber")}
      </div>

      {/* Judul kolom: layar lebar sejajar dengan angka, layar sempit digeser. */}
      <div className="flex gap-2 overflow-x-auto py-1 @min-[1000px]:grid @min-[1000px]:grid-cols-[var(--kolom)] @min-[1000px]:overflow-visible @min-[1000px]:rounded-2xl @min-[1000px]:border @min-[1000px]:border-line @min-[1000px]:bg-sunken @min-[1000px]:px-3 @min-[1000px]:py-2">
        {urut("konten", "Konten", "shrink-0 @min-[1000px]:justify-self-start")}
        {urut("pic", "PIC", "shrink-0")}
        {kolom.map((k) => urut(k.key, k.label, "shrink-0 @min-[1000px]:px-1"))}
        <span className="hidden items-center justify-center text-xs font-extrabold text-muted @min-[1000px]:flex">Aksi</span>
      </div>

      {tabel.sorted.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line px-4 py-12 text-center text-sm text-muted">
          {baris.length ? "Tidak ada konten yang cocok dengan saringan." : kosong}
        </div>
      ) : (
        <ul className="space-y-2.5">
          {tabel.sorted.map((b) => (
            <li
              key={b.id}
              className={clsx(
                "grid grid-cols-1 gap-3 rounded-3xl border bg-surface p-3 @min-[1000px]:grid-cols-[var(--kolom)] @min-[1000px]:items-center @min-[1000px]:gap-2",
                b.dikecualikan ? "border-dashed border-control" : "border-line"
              )}
            >
              <div className="flex min-w-0 gap-3">
                <Gambar src={b.thumb} reels={b.format === "reels_video"} />
                <div className="min-w-0 space-y-1.5">
                  <h3 className="line-clamp-2 break-words text-sm font-extrabold leading-snug text-main">{b.title}</h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                    <span className="rounded-full border border-kobalt px-2 py-0.5 font-bold text-kobalt">{b.formatLabel}</span>
                    {b.publishAt && <span className="font-semibold">{formatDate(b.publishAt)}</span>}
                    {b.url && (
                      <a href={b.url} target="_blank" rel="noopener noreferrer" className="tap inline-flex items-center gap-1 font-bold text-kobalt hover:underline">
                        <ExternalLink className="size-3" aria-hidden /> Buka
                      </a>
                    )}
                    {b.m?.viral && (
                      <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-extrabold" style={{ color: "var(--c-bahaya)", borderColor: "var(--c-bahaya)" }}>
                        <Flame className="size-3" aria-hidden /> Viral
                      </span>
                    )}
                    <span className="font-semibold uppercase">{b.m?.sumber ?? "manual"}</span>
                    {b.dikecualikan && <span className="font-extrabold" style={{ color: "var(--c-target)" }}>Dikecualikan dari KPI</span>}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-sm font-bold text-main @min-[1000px]:justify-center">
                <span className="text-xs font-bold text-muted @min-[1000px]:sr-only">PIC</span>
                {b.pic ?? strip}
              </div>

              {/* Layar sempit: kotak angka berlabel. Layar lebar: tiap angka satu kolom. */}
              <dl className="grid grid-cols-4 gap-2 @min-[1000px]:contents">
                {kolom.map((k) => (
                  <div key={k.key} className="rounded-xl bg-sunken px-1 py-2 text-center @min-[1000px]:bg-transparent @min-[1000px]:p-0">
                    <dt className="text-[11px] font-bold text-muted @min-[1000px]:sr-only">{k.label}</dt>
                    <dd className="text-[13px] sm:text-sm font-extrabold text-main tabular-nums">{k.teks(b)}</dd>
                  </div>
                ))}
              </dl>

              <div className="flex flex-wrap justify-end gap-1.5 @min-[1000px]:flex-col @min-[1000px]:items-stretch">{aksi(b)}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
