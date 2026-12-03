"use client";

import { SelectField } from "@/components/spv3/select-field";
import { DateField } from "@/components/spv3/date-field";

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const BASE_MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));

/** Pengganti <input type="time">: jam & menit lewat dropdown kustom. Nilai "HH:mm" atau "". */
export function TimeField({ value, onChange, ariaLabel, disabled, className = "" }: { value: string; onChange: (v: string) => void; ariaLabel: string; disabled?: boolean; className?: string }) {
  const [h, m] = /^\d{2}:\d{2}/.test(value) ? [value.slice(0, 2), value.slice(3, 5)] : ["", ""];
  const minutes = m && !BASE_MINUTES.includes(m) ? [...BASE_MINUTES, m].sort() : BASE_MINUTES;
  return <div className={`flex items-center gap-1 ${className}`}>
    <SelectField ariaLabel={`${ariaLabel} (jam)`} disabled={disabled} value={h} placeholder="--" onChange={(v) => onChange(v ? `${v}:${m || "00"}` : "")} options={[{ value: "", label: "--" }, ...HOURS.map((x) => ({ value: x }))]} />
    <span aria-hidden>:</span>
    <SelectField ariaLabel={`${ariaLabel} (menit)`} disabled={disabled || !h} value={m} placeholder="--" onChange={(v) => h && onChange(`${h}:${v || "00"}`)} options={minutes.map((x) => ({ value: x }))} />
  </div>;
}

/** Pengganti <input type="datetime-local">. Nilai "YYYY-MM-DDTHH:mm" atau "". */
export function DateTimeField({ value, onChange, ariaLabel, disabled }: { value: string; onChange: (v: string) => void; ariaLabel: string; disabled?: boolean }) {
  const [d, t] = value.includes("T") ? value.split("T") : [value, ""];
  return <div className="flex flex-wrap items-center gap-2">
    <DateField value={d} ariaLabel={`${ariaLabel} (tanggal)`} disabled={disabled} onChange={(v) => onChange(v ? `${v}T${t.slice(0, 5) || "09:00"}` : "")} className="min-w-[160px] flex-1" />
    <TimeField value={t} ariaLabel={ariaLabel} disabled={disabled || !d} onChange={(v) => d && onChange(`${d}T${v || "00:00"}`)} />
  </div>;
}
