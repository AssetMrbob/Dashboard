"use client";

import * as React from "react";
import { Check, ChevronDown, CalendarDays, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { buttonVariants } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { MEMBERS, PERIOD, TODAY } from "./fixtures";
import { dayLabel } from "./stats";
import { useSpvData } from "./data-context";
import type { Profile } from "@/lib/types";

const triggerCls = cn(buttonVariants({ variant: "secondary", size: "md" }), "min-w-[160px] justify-between font-semibold text-[13px]");

/** Pilih anggota yang bisa dicari (Command di dalam Popover). */
export function MemberPicker({
  value,
  onChange,
  allLabel = "Semua anggota",
  membersList,
  trigger,
  triggerClassName,
  ariaLabel = "Pilih anggota",
  showAvatar = false,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  allLabel?: string;
  membersList?: Profile[];
  /** Optional custom trigger content (e.g. avatar + name). Default keeps the filter button look. */
  trigger?: React.ReactNode;
  triggerClassName?: string;
  ariaLabel?: string;
  /** Show each member's real avatar in the list. */
  showAvatar?: boolean;
}) {
  const spv = useSpvData();
  const list = membersList ?? spv?.members ?? MEMBERS;
  const [open, setOpen] = React.useState(false);
  const cur = list.find((m) => m.id === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={triggerClassName ?? triggerCls} aria-label={ariaLabel}>
        {trigger ?? <>{cur?.nickname ?? allLabel}<ChevronDown className="size-4 opacity-70" aria-hidden /></>}
      </PopoverTrigger>
      <PopoverContent className="w-[240px]">
        <Command>
          <CommandInput placeholder="Cari anggota…" />
          <CommandList>
            <CommandEmpty>Tidak ditemukan.</CommandEmpty>
            <CommandItem value={allLabel} onSelect={() => { onChange(null); setOpen(false); }}>
              {allLabel}{value === null ? <Check className="size-4 text-[var(--s3-action-text)]" aria-hidden /> : null}
            </CommandItem>
            {list.map((m) => (
              <CommandItem key={m.id} value={`${m.nickname} ${m.job_title}`} onSelect={() => { onChange(m.id); setOpen(false); }}>
                <span className="flex min-w-0 items-center gap-2">{showAvatar && <Avatar name={m.nickname} src={m.avatar_url} size={24} />}<span className="min-w-0">{m.nickname}<span className="block text-[11px] text-[var(--s3-muted)]">{m.job_title}</span></span></span>
                {value === m.id ? <Check className="size-4 text-[var(--s3-action-text)]" aria-hidden /> : null}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** Pilih satu tanggal di dalam periode (Calendar di dalam Popover). */
export function DateFilter({ value, onChange }: { value: string | null; onChange: (d: string | null) => void }) {
  const [open, setOpen] = React.useState(false);
  const toDate = (s: string) => new Date(s + "T00:00:00");
  const toStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return (
    <div className="flex items-center gap-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger className={triggerCls} aria-label="Pilih tanggal">
          <span className="flex items-center gap-2"><CalendarDays className="size-4" aria-hidden />{value ? dayLabel(value) : "Semua tanggal"}</span>
          <ChevronDown className="size-4 opacity-70" aria-hidden />
        </PopoverTrigger>
        <PopoverContent className="w-auto">
          <Calendar
            mode="single"
            selected={value ? toDate(value) : undefined}
            onSelect={(d) => { onChange(d ? toStr(d) : null); setOpen(false); }}
            defaultMonth={toDate(TODAY)}
            disabled={[{ before: toDate(PERIOD.start_date) }, { after: toDate(TODAY) }]}
          />
        </PopoverContent>
      </Popover>
      {value ? (
        <button type="button" onClick={() => onChange(null)} aria-label="Hapus filter tanggal" className="s3-focus grid size-11 place-items-center rounded-xl hover:bg-[var(--s3-soft)] cursor-pointer">
          <X className="size-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

/** Select pendek dengan pilihan tetap. */
export function OptionSelect<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as T)}>
      <SelectTrigger aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent>
        {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
