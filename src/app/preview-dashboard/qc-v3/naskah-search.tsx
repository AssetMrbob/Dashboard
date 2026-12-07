"use client";

import { useId, useMemo, useState } from "react";
import { FileText, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { NaskahOption } from "@/lib/naskah-qc";

/** Kotak cari naskah berdasarkan judul. Menggantikan isian link pada pengajuan QC tipe Naskah. */
export function NaskahSearch({
  options,
  value,
  onChange,
}: {
  options: NaskahOption[];
  value: NaskahOption | null;
  onChange: (next: NaskahOption | null) => void;
}) {
  const listId = useId();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const hasil = useMemo(() => {
    const kata = q.trim().toLowerCase();
    const list = kata ? options.filter((o) => o.title.toLowerCase().includes(kata)) : options;
    return list.slice(0, 8);
  }, [options, q]);

  if (value) {
    return (
      <div className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--s3-brand-border)] bg-[var(--s3-soft)] px-3 text-[13px]">
        <FileText className="size-4 shrink-0 text-[var(--s3-action-text)]" aria-hidden />
        <span className="min-w-0 flex-1 truncate font-semibold">{value.title}</span>
        <span className="shrink-0 text-[11px] text-[var(--s3-muted)]">{value.kind === "iklan" ? "Naskah iklan" : "Konten"}</span>
        <button type="button" aria-label="Ganti naskah" onClick={() => { onChange(null); setQ(""); setOpen(true); }} className="s3-focus -mr-1 grid size-8 shrink-0 place-items-center rounded-lg hover:bg-[var(--s3-nested)]">
          <X className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--s3-muted)]" aria-hidden />
      <Input
        id="qc-naskah"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        className="w-full pl-9"
        placeholder="Cari judul naskah…"
        value={q}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
      />
      {open && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-[calc(100%+4px)] z-20 max-h-64 overflow-y-auto rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-1 shadow-lg">
          {hasil.length ? hasil.map((o) => (
            <li key={o.kind + o.id} role="option" aria-selected={false}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(o); setOpen(false); }} className="s3-focus flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[13px] hover:bg-[var(--s3-soft)]">
                <FileText className="size-4 shrink-0 text-[var(--s3-muted)]" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{o.title}</span>
                <span className="shrink-0 text-[11px] text-[var(--s3-muted)]">{o.kind === "iklan" ? "Iklan" : o.platform}</span>
              </button>
            </li>
          )) : <li className="px-3 py-2.5 text-[13px] text-[var(--s3-muted)]">Tidak ada naskah dengan judul itu</li>}
        </ul>
      )}
    </div>
  );
}
