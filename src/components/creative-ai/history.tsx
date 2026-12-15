"use client";

import * as React from "react";
import { Archive, ArchiveRestore, EllipsisVertical, Pencil, Search, Trash2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { historyGroup } from "@/lib/creative-ai/markdown";
import type { ConversationItem } from "@/lib/creative-ai/types";
import { api, useCreativeAi } from "./provider";

const menuItem = "s3-focus flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left text-[13.5px] hover:bg-[var(--s3-soft)]";
type Item = Pick<ConversationItem, "id" | "title" | "archived_at">;

/** Menu aksi percakapan: ganti nama, arsip, hapus. Semuanya tanpa panggilan AI. */
export function ConversationMenu({ item, className, onDone }: { item: Item; className?: string; onDone?: () => void }) {
  const ai = useCreativeAi();
  const [open, setOpen] = React.useState(false), [mode, setMode] = React.useState<"rename" | "delete" | null>(null);
  const [title, setTitle] = React.useState(item.title), [count, setCount] = React.useState(0), [withMemory, setWithMemory] = React.useState(false), [error, setError] = React.useState<string | null>(null), [pending, setPending] = React.useState(false);
  const locked = ai.busy !== null && ai.chat.id === item.id;
  const act = async (f: () => Promise<string | null>) => { setPending(true); const e = await f(); setPending(false); setError(e); if (!e) { setMode(null); onDone?.(); } };
  const toDialog = React.useRef(false);
  const askDelete = async () => { toDialog.current = true; setOpen(false); setMode("delete"); setWithMemory(false); setCount(0); setError(null); try { setCount((await api<{ memoryCount: number }>(`/conversations/${item.id}`)).memoryCount); } catch { /* jumlah opsional */ } };
  return <>
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild><button type="button" aria-label={`Aksi untuk ${item.title}`} className={cn("s3-focus grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-[var(--s3-muted)] hover:bg-[var(--s3-soft)] hover:text-[var(--s3-text)]", className)}><EllipsisVertical className="size-4" /></button></PopoverTrigger>
      {/* Dialog mengambil fokus; tanpa ini popover mengembalikannya ke tombol menu. */}
      <PopoverContent align="end" className="w-48 p-1.5" onCloseAutoFocus={(e) => { if (toDialog.current) e.preventDefault(); toDialog.current = false; }}>
        <button type="button" className={menuItem} onClick={() => { toDialog.current = true; setOpen(false); setTitle(item.title); setError(null); setMode("rename"); }}><Pencil className="size-4" />Ganti nama</button>
        <button type="button" className={menuItem} onClick={() => { setOpen(false); void act(() => ai.patchItem(item.id, { archived: !item.archived_at })); }}>{item.archived_at ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}{item.archived_at ? "Keluarkan dari arsip" : "Arsipkan"}</button>
        <button type="button" disabled={locked} className={cn(menuItem, "text-[var(--s3-bad)] disabled:opacity-40")} onClick={() => void askDelete()}><Trash2 className="size-4" />Hapus</button>
      </PopoverContent>
    </Popover>
    <Dialog open={mode !== null} onOpenChange={(o) => { if (!o) setMode(null); }}>
      <DialogContent open={mode !== null} solidOverlay title={mode === "rename" ? "Ganti nama percakapan" : "Hapus percakapan?"} className="md:w-[440px] lg:w-[440px]">
        {mode === "rename" ? <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void act(() => ai.patchItem(item.id, { title })); }}>
          <input autoFocus aria-label="Nama percakapan" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} className="s3-focus h-11 w-full rounded-xl border border-[var(--s3-line)] bg-transparent px-3 text-[16px] md:text-[14px]" />
          {error && <p role="alert" className="text-[13px] text-[var(--s3-bad)]">{error}</p>}
          <div className="flex justify-end gap-2"><Button type="button" size="sm" variant="secondary" onClick={() => setMode(null)}>Batal</Button><Button size="sm" disabled={pending || !title.trim()}>Simpan</Button></div>
        </form> : <div className="space-y-4">
          <p className="text-[14px] leading-relaxed text-[var(--s3-muted)]">“{item.title}” beserta semua pesannya dihapus permanen dan tidak bisa dikembalikan. Untuk menyimpannya, pilih Arsipkan.</p>
          {count > 0 && <label className="flex cursor-pointer items-start gap-2.5 text-[14px]"><input type="checkbox" checked={withMemory} onChange={(e) => setWithMemory(e.target.checked)} className="mt-0.5 size-4 accent-[var(--s3-brand)]" /><span>Hapus juga {count} memory dari percakapan ini</span></label>}
          {error && <p role="alert" className="text-[13px] text-[var(--s3-bad)]">{error}</p>}
          <div className="flex justify-end gap-2"><Button size="sm" variant="secondary" onClick={() => setMode(null)}>Batal</Button><Button size="sm" variant="danger" disabled={pending} onClick={() => void act(() => ai.remove(item.id, withMemory))}>Hapus permanen</Button></div>
        </div>}
      </DialogContent>
    </Dialog>
  </>;
}

/** Riwayat + pencarian (judul & isi pesan) + arsip. */
export function HistoryList({ onPick }: { onPick?: () => void }) {
  const ai = useCreativeAi(), { lists, loadList } = ai;
  const [archived, setArchived] = React.useState(false), [q, setQ] = React.useState(""), [found, setFound] = React.useState<ConversationItem[] | null>(null);
  const uid = ai.user?.id;
  React.useEffect(() => { if (uid) void loadList(archived); }, [uid, archived, loadList]);
  React.useEffect(() => {
    const term = q.trim(); if (term.length < 2) { setFound(null); return; }
    const c = new AbortController();
    const t = setTimeout(() => { api<{ items: ConversationItem[] }>(`/conversations?q=${encodeURIComponent(term)}${archived ? "&archived=1" : ""}`, { signal: c.signal }).then((r) => { if (!c.signal.aborted) setFound(r.items); }).catch(() => { if (!c.signal.aborted) setFound([]); }); }, 250);
    return () => { clearTimeout(t); c.abort(); };
  }, [q, archived, lists]);
  const items = found ?? lists[archived ? "archived" : "active"];
  const groups = React.useMemo(() => { const m = new Map<string, ConversationItem[]>(); (items ?? []).forEach((i) => { const g = found ? "Hasil pencarian" : historyGroup(i.last_message_at); m.set(g, [...(m.get(g) ?? []), i]); }); return [...m]; }, [items, found]);
  return <div className="flex min-h-0 flex-1 flex-col gap-2">
    <label className="relative block shrink-0"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--s3-muted)]" aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={archived ? "Cari di arsip" : "Cari percakapan"} aria-label={archived ? "Cari di arsip" : "Cari percakapan"} className="s3-focus h-10 w-full rounded-xl border border-[var(--s3-border)] bg-transparent pl-9 pr-3 text-[16px] placeholder:text-[var(--s3-muted)] md:text-[13.5px]" /></label>
    <div className="cai-scroll -mx-1 min-h-0 flex-1 px-1">
      {items === null ? <p className="px-2 py-3 text-[13px] text-[var(--s3-muted)]">Memuat…</p> : !items.length ? <p className="px-2 py-3 text-[13px] text-[var(--s3-muted)]">{found ? "Tidak ditemukan." : archived ? "Arsip kosong." : "Belum ada percakapan."}</p>
        : groups.map(([g, list]) => <section key={g} aria-label={g} className="mb-3"><h3 className="px-2 pb-1 text-[11.5px] font-semibold text-[var(--s3-muted)]">{g}</h3><ul>{list.map((i) => <li key={i.id} className={cn("group flex items-center rounded-xl hover:bg-[var(--s3-soft)]", ai.chat.id === i.id && "bg-[var(--s3-soft)]")}>
          <button type="button" disabled={!!ai.busy} aria-current={ai.chat.id === i.id ? "true" : undefined} onClick={() => { void ai.openConversation(i.id); onPick?.(); }} className="s3-focus min-h-10 min-w-0 flex-1 cursor-pointer rounded-xl px-2 py-2 text-left text-[13.5px] disabled:cursor-default"><span className="block truncate">{i.title}</span>{i.snippet && <span className="block truncate text-[12px] text-[var(--s3-muted)]">{i.snippet}</span>}</button>
          <ConversationMenu item={i} className="md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100 md:data-[state=open]:opacity-100" /></li>)}</ul></section>)}
    </div>
    <button type="button" aria-pressed={archived} onClick={() => { setArchived(!archived); setQ(""); }} className={cn(menuItem, "shrink-0 text-[var(--s3-muted)]")}><Archive className="size-4" />{archived ? "Kembali ke riwayat" : "Chat diarsipkan"}</button>
  </div>;
}
