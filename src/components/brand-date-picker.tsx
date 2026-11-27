"use client";

import { useEffect, useId, useRef, useState } from "react";
import clsx from "clsx";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, formatDate, todayWib } from "@/lib/date";

const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export function BrandDatePicker({ value, onChange, ariaLabel, placeholder = "Pilih tanggal", inlineMenu = false, disabled = false }: {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  inlineMenu?: boolean;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState((value || todayWib()).slice(0, 7));
  const root = useRef<HTMLDivElement>(null);
  const calendarId = useId();

  useEffect(() => { if (value) setMonth(value.slice(0, 7)); }, [value]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("mousedown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);

  const first = new Date(`${month}-01T00:00:00Z`);
  const start = addDays(`${month}-01`, -((first.getUTCDay() + 6) % 7));
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const monthLabel = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  const shift = (delta: number) => { const date = new Date(first); date.setUTCMonth(date.getUTCMonth() + delta); setMonth(date.toISOString().slice(0, 7)); };

  return <div ref={root} className="relative w-full">
    <button type="button" disabled={disabled} aria-label={ariaLabel} aria-expanded={open} aria-controls={calendarId}
      onClick={() => setOpen((current) => !current)}
      className="flex w-full items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-left text-sm text-main outline-none transition-colors hover:border-kobalt focus-visible:border-kobalt focus-visible:ring-2 focus-visible:ring-kobalt/20 disabled:opacity-50">
      <span className={value ? "font-medium" : "text-muted"}>{value ? formatDate(value) : placeholder}</span>
      <CalendarDays className="size-4 shrink-0 text-kobalt" />
    </button>
    {open && <div id={calendarId} className={clsx("z-50 mt-1 w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-3 shadow-xl", inlineMenu ? "relative" : "absolute left-0")}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <button type="button" className="btn-ghost size-8 p-0" onClick={() => shift(-1)} aria-label="Bulan sebelumnya"><ChevronLeft className="size-4" /></button>
        <strong className="text-xs capitalize text-main">{monthLabel}</strong>
        <button type="button" className="btn-ghost size-8 p-0" onClick={() => shift(1)} aria-label="Bulan berikutnya"><ChevronRight className="size-4" /></button>
      </div>
      <div className="grid grid-cols-7 gap-1">{DAYS.map((day) => <span key={day} className="py-1 text-center text-[11px] font-bold text-muted">{day}</span>)}
        {cells.map((day) => <button key={day} type="button" aria-label={new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`))}
          aria-pressed={day === value} onClick={() => { onChange(day); setOpen(false); }}
          className={clsx("rounded-lg py-1.5 text-xs transition-colors hover:bg-kobalt-soft hover:text-kobalt", day === value ? "bg-kobalt font-bold text-white hover:bg-kobalt hover:text-white" : day.startsWith(month) ? "text-main" : "text-muted/50")}>{Number(day.slice(8))}</button>)}
      </div>
      <div className="mt-2 flex justify-between border-t border-line pt-2 text-xs font-bold">
        <button type="button" className="text-muted hover:text-main" onClick={() => { onChange(""); setOpen(false); }}>Hapus</button>
        <button type="button" className="text-kobalt" onClick={() => { onChange(todayWib()); setOpen(false); }}>Hari ini</button>
      </div>
    </div>}
  </div>;
}
