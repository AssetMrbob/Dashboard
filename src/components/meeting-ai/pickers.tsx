"use client";

import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { MemberPicker } from "@/components/spv3/filters";
import { cn } from "@/lib/utils";
import type { Profile } from "@/lib/types";
import type { DirectoryMember } from "@/lib/meeting-ai/member-resolution";

const fieldTrigger = "s3-focus flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 text-left text-[13px] font-medium text-[var(--s3-text)] disabled:opacity-60";

/**
 * Searchable PIC selector with real avatars. Reuses the dashboard MemberPicker (Popover + Command).
 * `suggestedIds` are listed first; `confirm` marks a suggestion that still needs one click to save.
 */
export function MemberSelect({ value, onChange, members, suggestedIds = [], confirm = false, ariaLabel = "Pilih PIC", placeholder = "Pilih PIC", variant = "field", disabled = false }: {
  value: string | null;
  onChange: (id: string | null) => void;
  members: DirectoryMember[];
  suggestedIds?: string[];
  confirm?: boolean;
  ariaLabel?: string;
  placeholder?: string;
  variant?: "field" | "inline";
  disabled?: boolean;
}) {
  const byId = new Map(members.map(member => [member.id, member]));
  const shown = (value ? byId.get(value) : undefined) ?? (confirm && suggestedIds.length === 1 ? byId.get(suggestedIds[0]) : undefined);
  const label = <span className="inline-flex min-w-0 items-center gap-2">
    {shown ? <Avatar name={shown.nickname} src={shown.avatar_url} size={22} /> : <span aria-hidden className="size-[22px] shrink-0 rounded-full border border-dashed border-[var(--s3-border)]" />}
    <span className={cn("truncate", !shown && "text-[var(--s3-muted)]")}>{shown ? shown.nickname : placeholder}</span>
    {confirm && <span className="shrink-0 rounded-full bg-[var(--s3-warn-soft)] px-2 py-0.5 text-xs text-[var(--s3-warn)]">Konfirmasi</span>}
  </span>;
  if (disabled) return <span className={cn("inline-flex min-w-0 items-center text-sm", variant === "field" && "h-10")}>{label}</span>;
  const ordered = [...suggestedIds.map(id => byId.get(id)).filter((member): member is DirectoryMember => !!member), ...members.filter(member => !suggestedIds.includes(member.id))];
  return <MemberPicker
    value={value}
    onChange={onChange}
    allLabel="PIC belum ditentukan"
    membersList={ordered as unknown as Profile[]}
    showAvatar
    ariaLabel={ariaLabel}
    triggerClassName={variant === "field" ? fieldTrigger : "s3-focus -mx-1.5 inline-flex max-w-full items-center rounded-lg px-1.5 py-1 text-sm hover:bg-[var(--s3-soft)]"}
    trigger={variant === "field" ? <>{label}<ChevronDown className="size-4 shrink-0 opacity-70" aria-hidden /></> : label}
  />;
}

export type SearchOption = { value: string; label: string; hint?: string };

/** Searchable single select (Popover + Command), styled like the dashboard SelectField. */
export function SearchableSelect({ value, onChange, options, placeholder = "Pilih", ariaLabel, searchPlaceholder = "Cari…", disabled = false }: {
  value: string;
  onChange: (value: string) => void;
  options: SearchOption[];
  placeholder?: string;
  ariaLabel?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const current = options.find(option => option.value === value);
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger className={fieldTrigger} aria-label={ariaLabel} disabled={disabled}>
      <span className={cn("truncate", !current && "text-[var(--s3-muted)]")}>{current?.label ?? placeholder}</span>
      <ChevronDown className="size-4 shrink-0 opacity-70" aria-hidden />
    </PopoverTrigger>
    <PopoverContent className="w-[min(320px,calc(100vw-32px))]">
      <Command>
        <CommandInput placeholder={searchPlaceholder} />
        <CommandList>
          <CommandEmpty>Tidak ditemukan.</CommandEmpty>
          {options.map(option => <CommandItem key={option.value} value={`${option.label} ${option.hint ?? ""}`} onSelect={() => { onChange(option.value); setOpen(false); }}>
            <span className="min-w-0">{option.label}{option.hint && <span className="block text-[11px] text-[var(--s3-muted)]">{option.hint}</span>}</span>
            {option.value === value && <Check className="size-4 text-[var(--s3-action-text)]" aria-hidden />}
          </CommandItem>)}
        </CommandList>
      </Command>
    </PopoverContent>
  </Popover>;
}
