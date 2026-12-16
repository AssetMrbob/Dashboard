"use client";

import { useMemo, useState } from "react";
import { ArrowDownAZ, CalendarDays, FileText, LayoutGrid, List, Megaphone, MoreVertical, Plus, Search, TvMinimalPlay } from "lucide-react";
import { InstagramMark, TikTokMark } from "./social-icons";

/** Satu naskah di daftar. Status & kalender ditampilkan kecil supaya daftar tetap sesederhana Google Docs. */
export interface NaskahDoc { id: string; title: string; platform: string; owner: string; mine?: boolean; status: "draft" | "acc" | "revisi"; statusText?: string; inCalendar?: boolean; openedAt: string; href?: string }

const PLATFORMS = ["Semua", "Instagram", "TikTok", "IG Story", "YouTube", "Iklan", "Request"];
const DAY = 86400000;
function PlatformIcon({ platform }: { platform: string }) {
  const cls = "size-6 shrink-0";
  if (platform === "Instagram" || platform === "IG Story") return <InstagramMark className={cls + " text-[#d6249f]"} aria-hidden />;
  if (platform === "TikTok") return <TikTokMark className={cls + " text-[var(--s3-text)]"} aria-hidden />;
  if (platform === "YouTube") return <TvMinimalPlay className={cls + " text-[#ff0000]"} aria-hidden />;
  if (platform === "Iklan") return <Megaphone className={cls + " text-[var(--s3-action-text)]"} aria-hidden />;
  return <FileText className={cls + " text-[#4285f4]"} aria-hidden />;
}
function group(iso: string, today: string) {
  const diff = (Date.parse(today) - Date.parse(iso.slice(0, 10))) / DAY;
  return diff <= 0 ? "Hari ini" : diff <= 7 ? "7 hari sebelumnya" : diff <= 30 ? "30 hari sebelumnya" : "Sebelumnya";
}

export function NaskahDocList({ docs, today, onOpen, hrefOf, toolbar = true }: { docs: NaskahDoc[]; today: string; onOpen?: (id: string) => void; /** Alamat halaman naskah: aplikasi desktop memakainya untuk "Buka di tab baru". */ hrefOf?: (id: string) => string | null | undefined; /** false: pencarian & filter disediakan halaman. */ toolbar?: boolean }) {
  const [platform, setPlatform] = useState("Semua");
  const [q, setQ] = useState("");
  const [az, setAz] = useState(false);
  // HP: tampil bertahap supaya daftar tidak terlalu panjang.
  const [phoneLimit, setPhoneLimit] = useState(20);
  const rows = useMemo(() => docs
    .filter((d) => platform === "Semua" || d.platform === platform)
    .filter((d) => !q || d.title.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => az ? a.title.localeCompare(b.title, "id") : b.openedAt.localeCompare(a.openedAt)), [docs, platform, q, az]);
  const groups = az ? [["Semua naskah", rows] as const] : (["Hari ini", "7 hari sebelumnya", "30 hari sebelumnya", "Sebelumnya"] as const)
    .map((g) => [g, rows.filter((d) => group(d.openedAt, today) === g)] as const).filter(([, r]) => r.length);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {toolbar && <><div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--s3-muted)]" aria-hidden />
          <input aria-label="Cari naskah" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari naskah" className="s3-focus h-11 w-full rounded-full border-0 bg-[var(--s3-nested)] pl-10 pr-4 text-[14px] outline-none" />
        </div>
        <button type="button" className="s3-focus inline-flex h-11 cursor-pointer items-center gap-2 rounded-2xl bg-[var(--s3-action)] px-4 text-[14px] font-semibold text-[var(--s3-on-action)] hover:bg-[var(--s3-action-hover)]"><Plus className="size-5" />Naskah baru</button>
      </div>
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Platform">
        {PLATFORMS.map((p) => <button key={p} type="button" role="tab" aria-selected={platform === p} onClick={() => setPlatform(p)} className={`s3-focus h-8 cursor-pointer rounded-lg border px-3 text-[13px] font-medium ${platform === p ? "border-transparent bg-[var(--s3-soft)] text-[var(--s3-action-text)]" : "border-[var(--s3-border)] hover:bg-[var(--s3-nested)]"}`}>{p}</button>)}
      </div></>}

      {/* HP: satu kartu dua baris per naskah, judul utuh, tanpa geser ke samping. */}
      <div className="flex min-w-0 flex-col md:hidden">
        <div className="flex justify-end"><button type="button" aria-label={az ? "Urut terbaru" : "Urut A–Z"} aria-pressed={az} onClick={() => setAz((v) => !v)} className={`s3-focus grid size-10 cursor-pointer place-items-center rounded-full hover:bg-[var(--s3-nested)] ${az ? "text-[var(--s3-action-text)]" : ""}`}><ArrowDownAZ className="size-[18px]" /></button></div>
        {(() => { let shown = 0; return groups.map(([g, list]) => {
          const room = Math.max(0, phoneLimit - shown); const part = list.slice(0, room); shown += part.length;
          if (!part.length) return null;
          return <section key={g} aria-label={g}>
            <h3 className="pb-1 pl-1 pt-3 text-[13px] font-semibold text-[var(--s3-muted)]">{g}</h3>
            {part.map((d) => (
              <button key={d.id} type="button" data-open-href={hrefOf?.(d.id) ?? undefined} onClick={() => onOpen?.(d.id)} className="s3-focus flex w-full cursor-pointer items-start gap-3 border-b border-[var(--s3-border)] px-1 py-3 text-left hover:bg-[var(--s3-nested)]">
                <PlatformIcon platform={d.platform} />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[14px] font-medium leading-snug">{d.title || "Naskah tanpa judul"}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[var(--s3-muted)]">
                    <span className={`inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 font-semibold ${d.status === "acc" ? "bg-[var(--s3-soft)] text-[var(--s3-action-text)]" : d.status === "revisi" ? "bg-[var(--s3-warn-soft)] text-[var(--s3-warn)]" : "bg-[var(--s3-nested)]"}`}><span className="size-1.5 rounded-full bg-current" aria-hidden />{d.statusText ?? (d.status === "acc" ? "Naskah ACC" : d.status === "revisi" ? "Revisi" : "Draft")}</span>
                    <span>{d.platform}</span>
                    {d.inCalendar && <CalendarDays className="size-3.5" aria-label="Ada di kalender konten" />}
                  </span>
                </span>
              </button>
            ))}
          </section>;
        }); })()}
        {rows.length > phoneLimit && <button type="button" onClick={() => setPhoneLimit((n) => n + 20)} className="s3-focus mt-3 h-11 cursor-pointer rounded-xl border border-[var(--s3-border)] text-[13px] font-semibold hover:bg-[var(--s3-nested)]">Tampilkan lagi · {rows.length - phoneLimit}</button>}
        {!rows.length && <p className="py-10 text-center text-[13px] text-[var(--s3-muted)]">Tidak ada naskah yang cocok.</p>}
      </div>

      <div className="hidden min-w-0 overflow-x-auto md:block">
        <table className="w-full min-w-[640px] table-fixed border-collapse text-[14px]">
          <thead>
            <tr className="text-left">
              <th className="py-2 pl-3 font-medium"><span className="sr-only">Nama</span></th>
              <th className="w-[150px] py-2 font-medium text-[var(--s3-muted)]">Status</th>
              <th className="w-[150px] py-2 font-medium text-[var(--s3-muted)]">Platform</th>
              <th className="w-[96px] py-2 pr-2 text-right">
                <span className="inline-flex gap-1">
                  <button type="button" aria-label={az ? "Urut terbaru" : "Urut A–Z"} aria-pressed={az} onClick={() => setAz((v) => !v)} className="s3-focus grid size-9 cursor-pointer place-items-center rounded-full hover:bg-[var(--s3-nested)]"><ArrowDownAZ className="size-[18px]" /></button>
                  <button type="button" aria-label="Tampilan daftar" className="s3-focus grid size-9 place-items-center rounded-full text-[var(--s3-action-text)]"><List className="size-[18px]" /></button>
                  <button type="button" aria-label="Tampilan kotak" className="s3-focus hidden size-9 place-items-center rounded-full hover:bg-[var(--s3-nested)] sm:grid"><LayoutGrid className="size-[18px]" /></button>
                </span>
              </th>
            </tr>
          </thead>
          {groups.map(([g, list]) => (
            <tbody key={g}>
              <tr><th colSpan={4} className="pb-2 pl-3 pt-5 text-left text-[14px] font-medium">{g}</th></tr>
              {list.map((d) => (
                <tr key={d.id} data-open-href={hrefOf?.(d.id) ?? undefined} onClick={() => onOpen?.(d.id)} className="group cursor-pointer border-b border-[var(--s3-border)] hover:bg-[var(--s3-nested)]">
                  <td className="min-w-0 overflow-hidden py-2.5 pl-3">
                    <span className="flex min-w-0 items-center gap-4">
                      <PlatformIcon platform={d.platform} />
                      <button type="button" onClick={(e) => { e.stopPropagation(); onOpen?.(d.id); }} title={d.title || undefined} className="s3-focus block min-w-0 flex-1 truncate text-left font-medium hover:underline">{d.title || "Naskah tanpa judul"}</button>
                      {d.inCalendar && <CalendarDays className="size-4 shrink-0 text-[var(--s3-muted)]" aria-label="Ada di kalender konten" />}
                    </span>
                  </td>
                  <td className="py-2.5"><span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[12.5px] font-semibold ${d.status === "acc" ? "bg-[var(--s3-soft)] text-[var(--s3-action-text)]" : d.status === "revisi" ? "bg-[var(--s3-warn-soft)] text-[var(--s3-warn)]" : "bg-[var(--s3-nested)] text-[var(--s3-muted)]"}`}><span className="size-1.5 rounded-full bg-current" aria-hidden />{d.statusText ?? (d.status === "acc" ? "Naskah ACC" : d.status === "revisi" ? "Revisi" : "Draft")}</span></td>
                  <td className="py-2.5 text-[var(--s3-text)]">{d.platform}</td>
                  <td className="py-2.5 pr-2 text-right"><button type="button" aria-label={`Menu ${d.title}`} onClick={(e) => e.stopPropagation()} className="s3-focus inline-grid size-9 place-items-center rounded-full hover:bg-[var(--s3-border)]"><MoreVertical className="size-5" /></button></td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        {!rows.length && <p className="py-10 text-center text-[13px] text-[var(--s3-muted)]">Tidak ada naskah yang cocok.</p>}
      </div>
    </div>
  );
}
