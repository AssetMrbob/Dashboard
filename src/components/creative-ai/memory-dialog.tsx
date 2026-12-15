"use client";

import * as React from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { MEMORY_CATEGORIES, MEMORY_LABEL, type Memory, type MemoryCategory } from "@/lib/creative-ai/types";
import { api, useCreativeAi } from "./provider";

const field = "s3-focus w-full rounded-xl border border-[var(--s3-line)] bg-[var(--s3-card)] px-3 text-[16px] md:text-[14px]";
function Editor({ initial, busy, submit, cancel }: { initial?: Memory; busy: boolean; submit: (c: MemoryCategory, t: string) => void; cancel: () => void }) {
  const [category, setCategory] = React.useState<MemoryCategory>(initial?.category ?? "format"), [text, setText] = React.useState(initial?.content ?? "");
  return <form className="space-y-2.5" onSubmit={(e) => { e.preventDefault(); submit(category, text); }}>
    <textarea autoFocus aria-label="Isi memory" value={text} maxLength={300} rows={2} placeholder="Contoh: Jawab dengan poin singkat dan tabel." onChange={(e) => setText(e.target.value)} className={field + " resize-none py-2.5"} />
    <div className="flex flex-wrap items-center gap-2"><select aria-label="Kategori" value={category} onChange={(e) => setCategory(e.target.value as MemoryCategory)} className={field + " h-10 !w-auto"}>{MEMORY_CATEGORIES.map((c) => <option key={c} value={c}>{MEMORY_LABEL[c]}</option>)}</select><span className="flex-1" />
      <Button type="button" size="sm" variant="secondary" onClick={cancel}>Batal</Button><Button size="sm" disabled={busy || text.trim().length < 3}>Simpan</Button></div>
  </form>;
}

export function MemoryDialog() {
  const ai = useCreativeAi(), { memoryOpen: open, setMemoryOpen, setMemoryEnabled, onError } = ai;
  const [items, setItems] = React.useState<Memory[] | null>(null), [edit, setEdit] = React.useState<string | null>(null), [error, setError] = React.useState<string | null>(null), [busy, setBusy] = React.useState(false), [wipe, setWipe] = React.useState(false);
  const load = React.useCallback(async () => { try { const r = await api<{ items: Memory[]; enabled: boolean }>("/memories"); setItems(r.items); setMemoryEnabled(r.enabled); } catch (e) { setError(onError(e)); } }, [onError, setMemoryEnabled]);
  React.useEffect(() => { if (open) { setEdit(null); setWipe(false); setError(null); void load(); } else setItems(null); }, [open, load]);
  const run = async (path: string, init: RequestInit) => { setBusy(true); setError(null); try { await api(path, init); await load(); setEdit(null); setWipe(false); } catch (e) { setError(onError(e)); } setBusy(false); };
  return <Dialog open={open} onOpenChange={setMemoryOpen}>
    <DialogContent open={open} solidOverlay title="Personal Memory" description="Hanya kamu yang bisa melihatnya. Dipakai Creative AI di semua percakapanmu." className="md:w-[600px] lg:w-[600px]">
      <div className="space-y-5">
        <label className="flex cursor-pointer items-center justify-between gap-4"><span className="min-w-0"><strong className="block text-[14px] font-semibold">Gunakan memory</strong><span className="text-[13px] text-[var(--s3-muted)]">Jika dimatikan, memory tidak dibaca atau ditambah. Riwayat chat tetap ada.</span></span>
          <input type="checkbox" role="switch" checked={ai.memoryEnabled} disabled={busy} onChange={(e) => void run("/memories", { method: "PATCH", body: JSON.stringify({ enabled: e.target.checked }) })} className="peer sr-only" /><span aria-hidden className="relative h-6 w-11 shrink-0 rounded-full bg-[var(--s3-line)] transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-[var(--s3-brand)] peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--s3-brand)]" /></label>
        {error && <p role="alert" className="text-[13px] text-[var(--s3-bad)]">{error}</p>}
        {edit === "new" ? <Editor busy={busy} cancel={() => setEdit(null)} submit={(category, content) => void run("/memories", { method: "POST", body: JSON.stringify({ category, content }) })} /> : <Button size="sm" variant="secondary" onClick={() => setEdit("new")}>Tambah memory</Button>}
        {items === null ? <p className="text-[13px] text-[var(--s3-muted)]">Memuat…</p> : !items.length ? <p className="text-[14px] text-[var(--s3-muted)]">Belum ada memory. Creative AI menyimpan preferensi kerja yang kamu sebutkan sendiri saat chat.</p>
          : <ul className="divide-y divide-[var(--s3-border)] border-y border-[var(--s3-border)]">{items.map((m) => <li key={m.id} className="py-3">{edit === m.id ? <Editor initial={m} busy={busy} cancel={() => setEdit(null)} submit={(category, content) => void run("/memories", { method: "PATCH", body: JSON.stringify({ id: m.id, category, content }) })} />
            : <div className="flex items-start gap-2"><div className="min-w-0 flex-1"><p className="break-words text-[14px] leading-snug">{m.content}</p><p className="mt-1 text-[12px] text-[var(--s3-muted)]">{MEMORY_LABEL[m.category]} · {m.origin === "auto" ? "dari percakapan" : "ditambah manual"} · {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(m.updated_at))}</p></div>
              <button type="button" aria-label="Edit memory" className="s3-focus grid size-9 cursor-pointer place-items-center rounded-lg text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]" onClick={() => setEdit(m.id)}><Pencil className="size-4" /></button>
              <button type="button" aria-label="Hapus memory" disabled={busy} className="s3-focus grid size-9 cursor-pointer place-items-center rounded-lg text-[var(--s3-bad)] hover:bg-[var(--s3-soft)]" onClick={() => void run(`/memories?id=${m.id}`, { method: "DELETE" })}><Trash2 className="size-4" /></button></div>}</li>)}</ul>}
        {!!items?.length && (wipe ? <div className="flex flex-wrap items-center gap-2"><p className="min-w-0 flex-1 text-[13.5px]">Hapus semua memory? Tidak bisa dikembalikan.</p><Button size="sm" variant="secondary" onClick={() => setWipe(false)}>Batal</Button><Button size="sm" variant="danger" disabled={busy} onClick={() => void run("/memories?id=all", { method: "DELETE" })}>Hapus semua</Button></div>
          : <Button size="sm" variant="ghost" className="text-[var(--s3-bad)]" onClick={() => setWipe(true)}>Hapus semua memory</Button>)}
      </div>
    </DialogContent>
  </Dialog>;
}
