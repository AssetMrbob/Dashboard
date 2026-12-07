"use client";

import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NotionSelect } from "@/components/spv3/notion-fields";
import { pillarTone } from "@/components/spv3/content-chips";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import { StorageImage } from "@/components/storage-image";
import { createClient } from "@/lib/supabase/client";
import { removeKontenRef, uploadKonten } from "@/lib/upload";
import { pesanError } from "@/lib/errors";
import { FORMAT_LABEL, type ContentItem, type Format } from "@/lib/content";

type ExtrasPatch = Partial<Pick<ContentItem, "format" | "pillar" | "thumbnail_url">>;

/**
 * Paritas editor existing di V3: format, pillar, thumbnail (unggah), hapus konten.
 * Simpan lewat `persist` milik editor induk (antrean + versi `updated_at` yang sama dengan autosave judul/isi),
 * supaya autosave tidak membuat panel ini menganggap konten "diubah orang lain" (B012).
 */
export function ContentExtras({ item, meId, pillars, canDelete, backHref, persist, children }: { item: ContentItem; meId: string; pillars: string[]; canDelete: boolean; backHref: string; persist: (patch: ExtrasPatch) => Promise<boolean>; children: (parts: { pillar: ReactNode; format: ReactNode; thumbnail: ReactNode; remove: ReactNode; msg: ReactNode }) => ReactNode }) {
  const router = useRouter();
  const [format, setFormat] = useState<string>(item.format ?? "");
  const [pillar, setPillar] = useState<string>(item.pillar ?? "");
  const [thumb, setThumb] = useState<string | null>(item.thumbnail_url);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const pillarOptions = [{ value: "", label: "Tanpa pillar" }, ...[...new Set([...(item.pillar ? [item.pillar] : []), ...pillars])].map((p) => ({ value: p, label: p }))];

  async function save(patch: ExtrasPatch) {
    if (lock.current) return false;
    lock.current = true; setBusy(true); setMsg("");
    try {
      const ok = await persist(patch);
      setMsg(ok ? "Tersimpan." : "Belum tersimpan. Lihat pesan di atas editor.");
      return ok;
    } catch (e) { setMsg(`Gagal menyimpan. ${pesanError(e)}`); return false; }
    finally { lock.current = false; setBusy(false); }
  }

  async function onThumb(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f || lock.current) return;
    setBusy(true); setMsg("");
    try { const old = thumb; const url = await uploadKonten(f, meId); setBusy(false); if (await save({ thumbnail_url: url })) { setThumb(url); await removeKontenRef(old); } }
    catch (x) { setBusy(false); setMsg(pesanError(x, "thumbnail")); }
  }

  async function remove() {
    if (lock.current) return;
    if (!(await askConfirm({ title: "Hapus konten ini?", message: "Konten dan jadwalnya dihapus permanen.", confirmLabel: "Hapus", danger: true }))) return;
    lock.current = true; setBusy(true); setMsg("");
    const { data, error } = await createClient().from("content_items").delete().eq("id", item.id).select("id");
    lock.current = false; setBusy(false);
    if (error || !data?.length) return setMsg(error ? `Gagal menghapus. ${pesanError(error)}` : "Konten tidak terhapus. Hanya Leader Sosmed dan SPV yang bisa menghapus.");
    await removeKontenRef(thumb);
    router.push(backHref);
  }

  return <>{children({
    pillar: <NotionSelect property="pillar" label="Pillar" value={pillar || null} disabled={busy} createTone="purple"
      onRename={async (from, to) => { const { error } = await createClient().from("content_items").update({ pillar: to }).eq("pillar", from).neq("id", item.id); if (error) return pesanError(error); if (pillar === from) { setPillar(to); if (!(await save({ pillar: to }))) setPillar(from); } router.refresh(); return null; }}
      onRemove={async (v) => { const { error } = await createClient().from("content_items").update({ pillar: null }).eq("pillar", v).neq("id", item.id); if (error) return pesanError(error); if (pillar === v) { setPillar(""); if (!(await save({ pillar: null }))) setPillar(v); } router.refresh(); return null; }}
      options={pillarOptions.filter((o) => o.value).map((o) => ({ value: o.value, label: o.label, tone: pillarTone(o.value) }))}
      onChange={async (v) => { const prev = pillar; setPillar(v ?? ""); if (!(await save({ pillar: v }))) setPillar(prev); }}
      onCreate={async (text) => { const prev = pillar; setPillar(text); if (!(await save({ pillar: text }))) setPillar(prev); }} />,
    format: <NotionSelect property="format" label="Format" value={format || null} disabled={busy}
      options={(Object.keys(FORMAT_LABEL) as Format[]).map((k) => ({ value: k, label: FORMAT_LABEL[k], tone: pillarTone(k) }))}
      onChange={async (v) => { const prev = format; setFormat(v ?? ""); if (!(await save({ format: v as Format | null }))) setFormat(prev); }} />,
    thumbnail: <div className="flex flex-wrap items-center gap-2">
      {thumb && <StorageImage src={thumb} alt="Thumbnail" className="h-16 rounded-lg border border-[var(--s3-border)]" />}
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onThumb} />
      <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => fileRef.current?.click()}>{thumb ? "Ganti thumbnail" : "Unggah thumbnail"}</Button></div>,
    remove: canDelete ? <Button type="button" size="sm" variant="danger" disabled={busy} onClick={() => void remove()}><Trash2 className="size-4" />Hapus konten</Button> : null,
    msg: msg ? <p role="status" className="text-xs text-[var(--s3-muted)]">{msg}</p> : null,
  })}</>;
}
