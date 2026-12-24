"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import clsx from "clsx";
import { ArrowDown, ArrowUp, ChevronsUpDown, ExternalLink, Flame, Images, Link2Off, Search, Video } from "lucide-react";
import { formatDate } from "@/lib/date";
import { TARGET_ER } from "@/lib/performa";
import { useSort, type SortGetters, type SortState } from "@/lib/use-sort";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import { angka } from "./charts";

export interface BarisKonten {
  id: string;
  title: string;
  format: string;
  formatLabel: string;
  publishAt: string | null;
  url: string | null;
  thumb: string | null;
  fallbackThumb?: string | null;
  pic: string | null;
  pillar?: string | null;
  talent?: string | null;
  publicationStatus?: string | null;
  /** Video-only retention measurements; null means unavailable, never zero-filled. */
  hookRate?: number | null;
  watchSeconds?: number | null;
  reposts?: number | null;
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
  kpiEligible?: boolean;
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

const videoMetric=(key:string,label:string,get:(b:BarisKonten)=>number|null|undefined,unit:string):Kolom=>({
  key,label,nilai:b=>b.format==="reels_video"?(get(b)??null):null,
  teks:b=>{const v=b.format==="reels_video"?get(b):null;return v==null||!Number.isFinite(v)?strip:`${angka(v,1)}${unit}`;}
});
const hookColumn=videoMetric("hook","Hook 3s",b=>b.hookRate,"%");
const watchColumn=videoMetric("watch","Avg. tonton",b=>b.watchSeconds," dtk");

const repostColumn: Kolom = { key: "reposts", label: "Repost", nilai: b => b.reposts ?? null, teks: b => b.reposts == null ? strip : angka(b.reposts) };

export const KOLOM_IG: Kolom[] = [
  kol("views", "Views", (m) => m.views),
  kol("reach", "Reach", (m) => m.reach, (n) => (n > 0 ? angka(n) : strip)),
  kol("likes", "Like", (m) => m.likes),
  kol("comments", "Komen", (m) => m.comments),
  kol("shares", "Share", (m) => m.shares),
  kol("saves", "Save", (m) => m.saves),
  repostColumn,
  kol("er", "ER", (m) => m.er, (n) => <ER n={n} />),
  hookColumn,watchColumn,
];

export const KOLOM_TIKTOK: Kolom[] = [
  repostColumn,
  kol("views", "Views", (m) => m.views),
  kol("likes", "Like", (m) => m.likes),
  kol("comments", "Komen", (m) => m.comments),
  kol("shares", "Share", (m) => m.shares),
  kol("er", "ER", (m) => m.er, (n) => <ER n={n} />),
  hookColumn,watchColumn,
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
          ? "text-[var(--s3-action-text)] font-semibold"
          : "text-muted hover:text-main",
        className
      )}
    >
      {label}
      <Ikon className={clsx("size-3 shrink-0", !aktif ? "opacity-40" : "text-[var(--s3-action-text)]")} aria-hidden />
    </button>
  );
}

/** Never synthesize a permalink. Missing source data must be visible. */
export function ContentSourceLink({url,compact=false}:{url?:string|null;compact?:boolean}){
  let href:string|null=null;
  try{if(url){const u=new URL(url);if(u.protocol==="https:"||u.protocol==="http:")href=u.href;}}catch{}
  return href?<a href={href} target="_blank" rel="noopener noreferrer" title="Buka postingan asli" aria-label="Buka postingan asli di tab baru" className="s3-focus inline-flex shrink-0 items-center gap-1 rounded-md text-[11px] font-medium text-[var(--s3-action-text)] hover:underline"><ExternalLink className="size-3 shrink-0"/>{!compact&&"Buka konten"}</a>:<span className="shrink-0 text-[10px] text-muted" title="Permalink belum tersedia dari sumber">Link —</span>;
}

// Keep the Next image optimizer: direct remote images violate the app's img-src CSP.
export function ContentThumb({ src, reels, fallbackSrc, title, large = false }: { src: string | null; reels: boolean; fallbackSrc?: string | null; title?: string; large?: boolean }) {
  return <ContentThumbImage key={JSON.stringify([src,fallbackSrc])} src={src} fallbackSrc={fallbackSrc} reels={reels} title={title} large={large}/>;
}
function ContentThumbImage({src,fallbackSrc,reels,title,large}:{src:string|null;fallbackSrc?:string|null;reels:boolean;title?:string;large:boolean}){
  const [attempt,setAttempt]=useState(0);
  const directStorage=(v:string)=>{try{const u=new URL(v);return u.protocol==="https:"&&u.origin===new URL(process.env.NEXT_PUBLIC_SUPABASE_URL??"").origin;}catch{return false;}};
  const supported=(v:string)=>{if(v.startsWith("/")&&!v.startsWith("//"))return true;if(directStorage(v))return true;try{const u=new URL(v);return u.protocol==="https:"&&["cdninstagram.com","fbcdn.net","tiktokcdn.com","tiktokcdn-us.com","tiktokcdn-eu.com"].some(h=>u.hostname.endsWith("."+h));}catch{return false;}};
  const candidates=[...new Set([src,fallbackSrc].filter((v):v is string=>!!v?.trim()).map(v=>v.trim()).filter(supported))];
  const current=candidates[attempt];
  const Ikon = reels ? Video : Images;
  return <div className={clsx("relative grid shrink-0 place-items-center overflow-hidden rounded-md border border-line bg-[var(--s3-nested)]",large?"size-24 sm:size-32":"size-12")} title={current?title:"Cover belum tersedia"}>
    {current?<Image key={current} src={current} alt={title??""} fill sizes={large?"128px":"48px"} unoptimized={directStorage(current)} className="object-contain" onError={()=>setAttempt(v=>v+1)}/>:<div className="flex flex-col items-center gap-0.5 text-muted"><Ikon className="size-4" aria-hidden/><span className="text-[7px] leading-none">Cover —</span></div>}
  </div>;
}

type Saring = "semua" | "er" | "viral" | "dikecualikan" | "belum_terhubung";
const belumTerhubung = (b: BarisKonten) => !b.dikecualikan && b.kpiEligible === false;

export function DaftarKonten({
  judul,
  baris,
  kolom,
  aksi,
  onDetail,
  kosong,
  sibuk,
}: {
  judul: string;
  baris: BarisKonten[];
  kolom: Kolom[];
  /** Tombol per konten (Ubah, Kecualikan). */
  aksi: (b: BarisKonten) => React.ReactNode;
  onDetail?: (id:string)=>void;
  kosong: string;
  sibuk?: boolean;
}) {
  const [format, setFormat] = useState("semua");
  const [saring, setSaring] = useState<Saring>("semua");
  const [cari, setCari] = useState("");

  const jumlahBelumTerhubung = useMemo(() => baris.filter(belumTerhubung).length, [baris]);
  const formats = useMemo(() => [...new Map(baris.map((b) => [b.format, b.formatLabel])).entries()], [baris]);
  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return baris.filter(
      (b) =>
        (format === "semua" || b.format === format) &&
        (saring === "semua" ||
          (saring === "er" && (b.m?.er ?? 0) >= TARGET_ER) ||
          (saring === "viral" && Boolean(b.m?.viral)) ||
          (saring === "dikecualikan" && b.dikecualikan) ||
          (saring === "belum_terhubung" && belumTerhubung(b))) &&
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


  return (
    <section id="daftar" aria-label={judul} className={clsx("@container scroll-mt-40 lg:scroll-mt-24 space-y-3 transition-opacity", sibuk && "opacity-60")}>
      <h2 className="text-[16px] font-bold text-main">
        {judul} ({tersaring.length === baris.length ? baris.length : `${tersaring.length} dari ${baris.length}`})
      </h2>

      <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] lg:grid-cols-[minmax(180px,1fr)_180px_170px_190px_auto]">
        <div className="relative min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--s3-muted)]" aria-hidden/>
          <Input type="search" aria-label="Cari judul atau PIC" placeholder="Cari judul atau PIC..." value={cari} onChange={e=>setCari(e.target.value)} className="pl-9"/>
        </div>
        <Select value={format} onValueChange={setFormat}>
          <SelectTrigger aria-label="Filter format" className="w-full"><SelectValue/></SelectTrigger>
          <SelectContent><SelectItem value="semua">Semua format</SelectItem>{formats.map(([v,label])=><SelectItem key={v} value={v}>{label}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={saring} onValueChange={v=>setSaring(v as Saring)}>
          <SelectTrigger aria-label="Filter status" className="w-full"><SelectValue/></SelectTrigger>
          <SelectContent><SelectItem value="semua">Semua status</SelectItem><SelectItem value="er">{`ER ≥ ${TARGET_ER}%`}</SelectItem><SelectItem value="viral">Viral</SelectItem><SelectItem value="dikecualikan">Dikecualikan</SelectItem>{(jumlahBelumTerhubung>0||saring==="belum_terhubung")&&<SelectItem value="belum_terhubung">Belum terhubung Kalender</SelectItem>}</SelectContent>
        </Select>
        <Select value={tabel.sort?.key??""} onValueChange={k=>tabel.toggle(k)}>
          <SelectTrigger aria-label="Urutkan konten" className="w-full"><SelectValue placeholder="Urutkan"/></SelectTrigger>
          <SelectContent>{[{key:"tanggal",label:"Tanggal"},{key:"interaksi",label:"Interaksi"},{key:"viral",label:"Viral"},{key:"sumber",label:"Sumber"},{key:"konten",label:"Judul"},{key:"pic",label:"PIC"},...kolom].map(k=><SelectItem key={k.key} value={k.key}>{k.label}</SelectItem>)}</SelectContent>
        </Select>
        <Button variant="secondary" size="md" disabled={!tabel.sort} onClick={()=>tabel.sort&&tabel.toggle(tabel.sort.key)} aria-label="Ubah arah urutan">{tabel.sort?.dir==="asc"?<ArrowUp className="size-4"/>:tabel.sort?.dir==="desc"?<ArrowDown className="size-4"/>:<ChevronsUpDown className="size-4"/>}</Button>
      </div>

      {jumlahBelumTerhubung>0&&<div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-[var(--s3-warn)]/30 bg-[var(--s3-warn-soft)] px-3 py-2 text-[12px]">
        <Link2Off className="size-4 shrink-0 text-[var(--s3-warn)]" aria-hidden/>
        <span className="min-w-0 flex-1 text-[var(--s3-text)]"><strong className="font-semibold">{jumlahBelumTerhubung} konten belum terhubung ke Kalender</strong> · belum dihitung KPI sampai dihubungkan.</span>
        <Button size="sm" variant="secondary" onClick={()=>setSaring(saring==="belum_terhubung"?"semua":"belum_terhubung")}>{saring==="belum_terhubung"?"Tampilkan semua":"Tampilkan yang belum"}</Button>
      </div>}

      <div className="s3-surface min-w-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="s3-stack w-full min-w-[980px] border-collapse text-[12px]">
            <thead className="bg-[var(--s3-nested)] text-[var(--s3-muted)]">
              <tr>
                <th scope="col" className="min-w-[260px] px-3 py-2 text-left font-medium">{urut("konten","Konten")}</th>
                <th scope="col" className="px-2 py-2 text-left font-medium">{urut("pic","PIC")}</th>
                {kolom.map(k=><th key={k.key} scope="col" className="px-2 py-2 text-right font-medium">{urut(k.key,k.label)}</th>)}
                <th scope="col" className="px-3 py-2 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {tabel.sorted.map(b=><tr key={b.id} className={clsx("border-t border-[var(--s3-border)] transition-colors hover:bg-[var(--s3-nested)]",b.dikecualikan&&"bg-[var(--s3-warn-soft)]")}>
                <td className="px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button type="button" onClick={()=>onDetail?.(b.id)} className="s3-focus shrink-0 rounded-md" aria-label={`Lihat detail ${b.title}`}><ContentThumb src={b.thumb} fallbackSrc={b.fallbackThumb} title={b.title} reels={b.format==="reels_video"}/></button>
                    <div className="min-w-0 flex-1">
                      <button type="button" onClick={()=>onDetail?.(b.id)} title={b.title} className="s3-focus block max-w-[360px] text-left text-[13px] font-medium leading-snug text-[var(--s3-text)] hover:text-[var(--s3-action-text)]"><span className="line-clamp-2 break-words">{b.title}</span></button>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-[var(--s3-muted)]">
                        <span className="rounded bg-[var(--s3-soft)] px-1.5 py-0.5 font-medium text-[var(--s3-action-text)]">{b.formatLabel}</span>
                        <span>{b.publishAt?formatDate(b.publishAt):"—"}</span>
                        <ContentSourceLink url={b.url}/>
                        <span>{b.m?.sumber?.toUpperCase()??"—"}</span>{b.pillar&&<span title="Content pillar">{b.pillar}</span>}{b.publicationStatus&&<span>{b.publicationStatus}</span>}{b.talent&&<span title="Talent">Talent: {b.talent}</span>}
                        {b.m?.viral&&<span className="inline-flex items-center gap-0.5 font-medium text-[var(--s3-warn)]"><Flame className="size-3"/>Viral</span>}
                        {b.dikecualikan&&<span className="font-medium text-[var(--s3-warn)]">Di luar KPI</span>}{!b.dikecualikan&&b.kpiEligible===false&&<span className="font-medium text-[var(--s3-warn)]">Belum terhubung ke Kalender</span>}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-2 py-2 font-medium">{b.pic??strip}</td>
                {kolom.map(k=><td key={k.key} className="s3-tnum whitespace-nowrap px-2 py-2 text-right font-medium">{k.teks(b)}</td>)}
                <td className="px-3 py-2"><div className="flex min-w-[102px] flex-wrap items-center justify-end gap-1">{aksi(b)}</div></td>
              </tr>)}
              {!tabel.sorted.length&&<tr><td colSpan={kolom.length+3} className="px-3 py-6 text-center text-[12px] text-[var(--s3-muted)]">{baris.length?"Tidak ada konten yang cocok dengan saringan.":kosong}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
