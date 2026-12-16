"use client";

import * as React from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { useSpvData } from "./data-context";
import { dayLabel, hhmm, minutesLate, type MemberStat } from "./stats";

/**
 * Kalender disiplin laporan (heatmap). Sel berisi jam kirim asli (WIB, 24 jam), "–" bila kosong.
 * Tanggal, hari ini, dan laporan diambil dari data periode yang sedang dibuka (bukan data contoh).
 * Kolom kiri: foto profil + nama lengkap (tidak terpotong).
 * Klik sel = buka laporan anggota di tanggal itu. Klik judul tanggal = laporan seluruh tim.
 * Keyboard: Tab masuk ke grid, panah untuk pindah sel, Enter untuk membuka.
 */
const PHONE_QUERY = "(max-width: 767.98px)";
function subscribePhone(cb: () => void) { const m = window.matchMedia(PHONE_QUERY); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); }

export function ReportCalendar({ stats, onCell, onDay }: { stats: MemberStat[]; onCell: (userId: string, date: string) => void; onDay: (date: string) => void }) {
  const vp = React.useRef<HTMLDivElement>(null);
  const grid = React.useRef<HTMLDivElement>(null);
  const spv = useSpvData();
  const TODAY = spv.today;
  // HP: cukup 5 hari kerja terakhir supaya tabel muat tanpa digeser ke samping.
  const phone = React.useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE_QUERY).matches, () => false);
  const WORKDAYS = phone ? spv.workdays.filter((d) => d <= spv.today).slice(-5) : spv.workdays;
  const REPORTS = spv.rawReports;
  const todayIdx = WORKDAYS.indexOf(TODAY);
  React.useEffect(() => {
    const el = vp.current;
    const cell = grid.current?.querySelector<HTMLElement>(`[data-c="${todayIdx}"]`);
    if (el && cell) el.scrollLeft = Math.max(0, cell.offsetLeft - el.clientWidth + cell.offsetWidth + 16);
  }, [todayIdx]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    const r = Number(t.dataset.r), c = Number(t.dataset.c);
    if (!Number.isFinite(r) || !Number.isFinite(c)) return;
    const d = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key];
    if (!d) return;
    e.preventDefault();
    for (let rr = r + d[0], cc = c + d[1]; rr >= -1 && rr <= stats.length && cc >= 0 && cc < WORKDAYS.length; rr += d[0], cc += d[1]) {
      const next = grid.current?.querySelector<HTMLElement>(`[data-r="${rr}"][data-c="${cc}"]:not([disabled])`);
      if (next) { next.focus(); next.scrollIntoView({ block: "nearest", inline: "nearest" }); return; }
      if (d[0] === 0 && d[1] === 0) return;
    }
  };

  return (
    <ScrollArea horizontal viewportRef={vp} className="w-full">
      <div ref={grid} role="grid" aria-label="Kalender disiplin laporan" onKeyDown={onKeyDown} className="min-w-max pb-3">
        <div role="row" className="flex gap-1 md:gap-1.5">
          <span role="columnheader" className="sticky left-0 z-10 w-[80px] md:w-[148px] shrink-0 self-stretch bg-[var(--s3-card)] shadow-[8px_0_0_var(--s3-card)]" />
          {WORKDAYS.map((d, c) => {
            const future = d > TODAY;
            return (
              <button key={d} role="columnheader" type="button" data-r={-1} data-c={c} disabled={future} onClick={() => onDay(d)}
                aria-label={`Laporan semua anggota ${dayLabel(d, { weekday: "long", day: "numeric", month: "long" })}`}
                className={cn("s3-focus flex h-11 w-[36px] md:w-[52px] shrink-0 flex-col items-center justify-center rounded-lg text-[11px] leading-tight text-[var(--s3-muted)]",
                  !future && "cursor-pointer hover:bg-[var(--s3-soft)] hover:text-[var(--s3-text)]", d === TODAY && "font-bold text-[var(--s3-action-text)]")}>
                <span>{dayLabel(d, { weekday: "short" })}</span>
                <span className="s3-tnum text-[13px]">{dayLabel(d, { day: "numeric" })}</span>
              </button>
            );
          })}
        </div>
        {stats.map((s, r) => (
          <div role="row" key={s.profile.id} className="mt-1.5 flex items-center gap-1 md:gap-1.5">
            <span role="rowheader" title={s.profile.full_name || s.profile.nickname} className="sticky left-0 z-10 flex min-h-9 w-[80px] md:w-[148px] shrink-0 items-center gap-2 bg-[var(--s3-card)] pr-2 text-[12px] font-semibold leading-tight md:text-[13px] shadow-[8px_0_0_var(--s3-card)]">
              <span className="hidden md:contents"><Avatar name={s.profile.nickname} src={s.profile.avatar_url ?? (s as { avatar?: string | null }).avatar ?? null} size={26} /></span>
              <span className="min-w-0 whitespace-normal break-words">{s.profile.nickname}</span>
            </span>
            {WORKDAYS.map((d, c) => {
              const st = s.days[d];
              const rep = REPORTS.find((x) => x.user_id === s.profile.id && x.date === d);
              const time = rep ? hhmm(rep.submitted_at) : null;
              const late = rep && !rep.on_time ? minutesLate(rep.submitted_at) : 0;
              const future = st === "nanti";
              const off = st === "sakit" ? "Sakit" : st === "izin" ? "Izin" : st === "cuti" ? "Cuti" : null;
              const statusText = off ? `${off} (tidak wajib lapor)` : st === "tepat" ? "Tepat waktu" : st === "telat" ? `Terlambat ${late} menit` : st === "hari-ini" ? "Belum lapor (hari ini)" : st === "kosong" ? "Tidak ada laporan" : "Belum berjalan";
              const cell = (
                <button type="button" role="gridcell" data-r={r} data-c={c} disabled={future}
                  onClick={() => onCell(s.profile.id, d)}
                  aria-label={`${s.profile.nickname}, ${dayLabel(d, { weekday: "long", day: "numeric", month: "long" })}: ${time ? `dikirim ${time} WIB, ` : ""}${statusText}`}
                  className={cn(
                    "s3-focus s3-tnum grid h-9 w-[36px] md:w-[52px] shrink-0 place-items-center rounded-lg text-[11px] md:text-[12px] font-semibold transition-transform duration-150",
                    !future && "cursor-pointer hover:scale-[1.06]",
                    st === "tepat" && "bg-[var(--s3-soft)] text-[var(--s3-action-text)]",
                    st === "telat" && "bg-[var(--s3-warn-soft)] text-[var(--s3-warn)]",
                    (st === "kosong" || st === "hari-ini") && "border-[1.5px] border-dashed border-[var(--s3-bad)] text-[var(--s3-bad)]",
                    future && "bg-[var(--s3-nested)] text-transparent",
                    off && "bg-[var(--s3-nested)] text-[10.5px] text-[var(--s3-muted)]",
                    d === TODAY && "ring-2 ring-[var(--s3-brand)] ring-offset-1 ring-offset-[var(--s3-card)]"
                  )}>
                  {future ? "" : time ?? off ?? "–"}
                </button>
              );
              if (future) return <React.Fragment key={d}>{cell}</React.Fragment>;
              return (
                <Tooltip key={d}>
                  <TooltipTrigger asChild>{cell}</TooltipTrigger>
                  <TooltipContent>
                    <strong className="block">{s.profile.nickname}</strong>
                    <span className="block text-[var(--s3-muted)]">{dayLabel(d, { weekday: "long", day: "numeric", month: "long" })}</span>
                    <span className="mt-1 block">{time ? `Dikirim ${time} WIB` : "Tidak ada jam kirim"}</span>
                    <span className="block">{statusText}</span>
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}

export function CalendarLegend() {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-[var(--s3-muted)]">
      <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-[var(--s3-soft)] ring-1 ring-[var(--s3-brand)]/40" />Tepat (≤ 16:30)</span>
      <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-[var(--s3-warn-soft)] ring-1 ring-[var(--s3-warn)]/40" />Terlambat</span>
      <span className="flex items-center gap-1.5"><span className="size-3 rounded border border-dashed border-[var(--s3-bad)]" />Kosong</span>
      <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-[var(--s3-nested)] ring-1 ring-[var(--s3-border)]" />Sakit / Izin / Cuti</span>
    </span>
  );
}
