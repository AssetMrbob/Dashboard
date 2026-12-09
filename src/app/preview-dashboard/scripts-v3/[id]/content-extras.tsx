"use client";

import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NotionSelect } from "@/components/spv3/notion-fields";
import { pillarTone } from "@/components/spv3/content-chips";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import { Input } from "@/components/ui/input";
import { resolveStorageUrl,isStorageRef } from "@/lib/storage-url";
import { createClient } from "@/lib/supabase/client";
import { removeKontenRef } from "@/lib/upload";
import { pesanError } from "@/lib/errors";
import { FORMAT_LABEL, isHttpUrl, type ContentItem, type Format } from "@/lib/content";

type ExtrasPatch = Partial<Pick<ContentItem, "format" | "pillar" | "thumbnail_url">>;

/**
 * Paritas editor existing di V3: format, pillar, thumbnail (unggah), hapus konten.
 * Simpan lewat `persist` milik editor induk (antrean + versi `updated_at` yang sama dengan autosave judul/isi),
 * supaya autosave tidak membuat panel ini menganggap konten "diubah orang lain" (B012).
 */
export function ContentExtras({ item, pillars, canDelete, canEdit, backHref, persist, children }: { item: ContentItem; canEdit:boolean; pillars: string[]; canDelete: boolean; backHref: string; persist: (patch: ExtrasPatch) => Promise<boolean>; children: (parts: { pillar: ReactNode; format: ReactNode; thumbnail: ReactNode; remove: ReactNode; msg: ReactNode }) => ReactNode }) {
  const router = useRouter();
  const [format, setFormat] = useState<string>(item.format ?? "");
  const [pillar, setPillar] = useState<string>(item.pillar ?? "");
  const [thumb, setThumb] = useState<string | null>(item.thumbnail_url);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [thumbDraft,setThumbDraft]=useState(isStorageRef(item.thumbnail_url)?"":item.thumbnail_url??"");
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

  async function saveThumb(value:string){
    const next=value.trim();if(!canEdit||lock.current)return;
    if(next&&!isHttpUrl(next)){setMsg("Masukkan link thumbnail yang valid.");return;}
    if((next||null)===thumb)return;
    if(!next&&isStorageRef(thumb)&&!await askConfirm({title:"Lepaskan thumbnail lama?",message:"File lama tetap tersimpan.",confirmLabel:"Lepaskan",danger:true}))return;
    if(await save({thumbnail_url:next||null})){setThumb(next||null);setThumbDraft(next);}
  }
  async function openLegacyThumb(){
    try{const url=await resolveStorageUrl(thumb);if(!isHttpUrl(url))throw Error("Thumbnail tidak tersedia.");window.location.assign(url);}
    catch(e){setMsg(pesanError(e));}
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
    thumbnail: <div className="w-full min-w-0 space-y-1"><div className="flex flex-wrap items-center gap-2"><Input type="url" aria-label="Link thumbnail" placeholder="https://..." value={thumbDraft} disabled={busy||!canEdit} onChange={e=>setThumbDraft(e.target.value)} className="min-w-0 flex-1"/>{canEdit&&<Button type="button" size="sm" variant="secondary" disabled={busy||(!thumbDraft.trim()&&isStorageRef(thumb))||(thumbDraft.trim()||null)===thumb} onClick={()=>void saveThumb(thumbDraft)}>Simpan</Button>}</div>{thumb&&isHttpUrl(thumb)&&<a href={thumb} target="_blank" rel="noopener noreferrer" className="break-all text-xs underline">Buka link thumbnail</a>}{isStorageRef(thumb)&&<div className="flex gap-2"><Button type="button" size="sm" variant="ghost" onClick={()=>void openLegacyThumb()}>Buka thumbnail lama</Button>{canEdit&&<Button type="button" size="sm" variant="ghost" disabled={busy} onClick={()=>void saveThumb("")}>Lepaskan</Button>}</div>}</div>,
    remove: canDelete ? <Button type="button" size="sm" variant="danger" disabled={busy} onClick={() => void remove()}><Trash2 className="size-4" />Hapus konten</Button> : null,
    msg: msg ? <p role="status" className="text-xs text-[var(--s3-muted)]">{msg}</p> : null,
  })}</>;
}
