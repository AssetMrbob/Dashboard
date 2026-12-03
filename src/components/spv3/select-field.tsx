"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type SelectOption = { value: string; label?: string; disabled?: boolean };
const EMPTY = "__kosong__";

/** Pengganti <select> bawaan browser (dropdown kustom bertema V3). Mendukung form (hidden input `name`). */
export function SelectField({ value, defaultValue = "", onChange, options, placeholder = "Pilih", disabled, name, ariaLabel, className }: {
  value?: string; defaultValue?: string; onChange?: (v: string) => void; options: SelectOption[]; placeholder?: string; disabled?: boolean; name?: string; ariaLabel?: string; className?: string;
}) {
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const real = options.filter((o) => o.value !== "");
  const empty = options.find((o) => o.value === "");
  return <>
    <Select value={current === "" ? EMPTY : current} disabled={disabled} onValueChange={(v) => { const n = v === EMPTY ? "" : v; setInner(n); onChange?.(n); }}>
      <SelectTrigger aria-label={ariaLabel} className={cn("h-10 w-full min-w-0 text-[13px] font-medium [&>span]:truncate", className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {empty && <SelectItem value={EMPTY}>{empty.label ?? placeholder}</SelectItem>}
        {real.map((o) => <SelectItem key={o.value} value={o.value} disabled={o.disabled}>{o.label ?? o.value}</SelectItem>)}
      </SelectContent>
    </Select>
    {name && <input type="hidden" name={name} value={current} />}
  </>;
}

/** Pengganti <select multiple>: daftar pilihan berkotak centang bertema V3. */
export function MultiPick({ value, onChange, options, emptyText = "Tidak ada pilihan." }: { value: string[]; onChange: (v: string[]) => void; options: { value: string; label: string }[]; emptyText?: string }) {
  if (!options.length) return <p className="text-xs text-[var(--s3-muted)]">{emptyText}</p>;
  return <div className="flex max-h-32 flex-wrap gap-1.5 overflow-auto" role="group">
    {options.map((o) => {
      const on = value.includes(o.value);
      return <button key={o.value} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
        className={cn("s3-focus inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-medium", on ? "border-[var(--s3-action-text)] bg-[var(--s3-soft)] text-[var(--s3-action-text)]" : "border-[var(--s3-border)] bg-[var(--s3-card)] text-[var(--s3-muted)]")}>
        {on && <Check className="size-3" aria-hidden />}{o.label}
      </button>;
    })}
  </div>;
}
