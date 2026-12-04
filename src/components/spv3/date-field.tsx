"use client";

import { useState } from "react";
import { CalendarDays, X } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDate } from "@/lib/date";

const pad = (n: number) => String(n).padStart(2, "0");
export const toDateString = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromDateString = (v: string) => { const [y, m, d] = v.split("-").map(Number); return new Date(y, m - 1, d); };

/** Pemilih tanggal in-app (menggantikan input date bawaan browser). Nilai: yyyy-mm-dd atau "". */
export function DateField({ value, onChange, ariaLabel, placeholder = "Pilih tanggal", clearable = true, disabled = false, min, max, className = "" }: {
  value: string; onChange: (v: string) => void; ariaLabel: string; placeholder?: string; clearable?: boolean; disabled?: boolean; min?: string; max?: string; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = /^\d{4}-\d{2}-\d{2}$/.test(value) ? fromDateString(value) : undefined;
  return <div className={`flex items-center gap-1 ${className}`}>
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" disabled={disabled} aria-label={ariaLabel} className="s3-control s3-focus inline-flex h-9 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 text-left text-[13px] text-[var(--s3-text)] disabled:opacity-50">
          <CalendarDays className="size-4 shrink-0 text-[var(--s3-muted)]" />
          <span className={`truncate ${selected ? "" : "text-[var(--s3-muted)]"}`}>{selected ? formatDate(value) : placeholder}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-2">
        <Calendar mode="single" selected={selected} defaultMonth={selected} disabled={min || max ? [...(min ? [{ before: fromDateString(min) }] : []), ...(max ? [{ after: fromDateString(max) }] : [])] : undefined}
          onSelect={(d) => { if (d) { onChange(toDateString(d)); setOpen(false); } }} />
      </PopoverContent>
    </Popover>
    {clearable && value && !disabled && <button type="button" aria-label={`Hapus ${ariaLabel}`} onClick={() => onChange("")} className="s3-focus grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]"><X className="size-4" /></button>}
  </div>;
}
