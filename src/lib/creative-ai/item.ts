import "server-only";
import { blocksToText } from "@/lib/block-text";
import { FORMAT_LABEL, PLATFORM_LABEL, PRODUCTION_LABEL, SCRIPT_LABEL, CONTENT_LABEL, type ContentItem } from "@/lib/content";
import { QC_JENIS_CONFIG, QC_LAYER_LABEL, QC_STATUS_CONFIG, urutkanPutaran, type QcItem, type QcRound } from "@/lib/qc";
import { naskahFromUrl } from "@/lib/naskah-qc";
import { formatDate } from "@/lib/date";
import { bersih, type AiViewer, type ResolvedContext } from "./context";
import type { Block, SourceRef } from "./types";

/**
 * Detail item yang sedang dibuka user (naskah konten, naskah iklan, atau kartu QC video/desain/naskah).
 * Semua lewat sesi user (RLS) dan klien baca-saja. Isi naskah/komentar = data tak tepercaya:
 * dibersihkan dari penanda dan tag, baris baru dipertahankan supaya struktur naskah terbaca.
 */
type Ctx = { v: AiViewer; c: ResolvedContext };
type Out = { text: string; blocks: Block[]; source: SourceRef | null };
type Comment = { id: string; parent_id: string | null; author_name: string; quote: string; body: string; resolved: boolean; created_at: string };

export class ItemTolak extends Error {}
const NASKAH_MAX = 4200, KOREKSI_MAX = 12;

/** Seperti bersih(), tetapi baris baru dipertahankan (maks 2 berturut-turut). */
export const bersihBaris = (s: unknown, max: number) => String(s ?? "")
  .replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f]+/g, " ").replace(/\[\[|\]\]|[<>`]/g, " ")
  .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);

const tgl = (d: string | null | undefined) => (d ? formatDate(d, { day: "numeric", month: "short", year: "numeric" }) : "-");
const cek = (e: { message: string } | null) => { if (e) throw new Error("query"); };

/** Ringkasan koreksi di naskah: belum direvisi dulu, lalu yang selesai. Balasan dihitung saja. */
export function koreksiText(rows: Comment[]): string {
  const roots = rows.filter((r) => !r.parent_id);
  if (!roots.length) return "Koreksi di naskah: tidak ada.";
  const replies = (id: string) => rows.filter((r) => r.parent_id === id);
  const sorted = [...roots].sort((a, b) => Number(a.resolved) - Number(b.resolved) || a.created_at.localeCompare(b.created_at));
  const open = roots.filter((r) => !r.resolved).length;
  const lines = sorted.slice(0, KOREKSI_MAX).map((r) => {
    const rep = replies(r.id), last = rep[rep.length - 1];
    return `- [${r.resolved ? "selesai" : "belum direvisi"}] ${bersih(r.author_name, 30)}${r.quote ? ` pada "${bersih(r.quote, 140)}"` : ""}: ${bersih(r.body, 260)}${last ? ` (balasan terakhir ${bersih(last.author_name, 30)}: ${bersih(last.body, 160)})` : ""}`;
  });
  return `Koreksi di naskah: ${roots.length} total, ${open} belum direvisi${roots.length > KOREKSI_MAX ? ` (ditampilkan ${KOREKSI_MAX})` : ""}\n${lines.join("\n")}`;
}

/** Riwayat putaran QC terbaru: keputusan, kategori, catatan pengirim/penilai, dan anotasi (termasuk detik video). */
export function qcText(item: Pick<QcItem, "title" | "type" | "format" | "creator_name" | "target_leader_name" | "status" | "jenis" | "layer" | "total_revisi" | "spv_total_revisi"> & { rounds: QcRound[] }, withFile: boolean): string {
  const rounds = urutkanPutaran(item.rounds ?? []).reverse().slice(0, 4);
  const head = `QC ${item.type} | status ${QC_STATUS_CONFIG[item.status]?.label ?? item.status}${item.jenis ? ` (${QC_JENIS_CONFIG[item.jenis]?.label ?? item.jenis})` : ""} | lapis ${QC_LAYER_LABEL[item.layer] ?? item.layer} | revisi Leader ${item.total_revisi}, SPV ${item.spv_total_revisi} | pembuat ${bersih(item.creator_name, 30)} | penilai ${bersih(item.target_leader_name, 30)}${item.format ? ` | format ${bersih(item.format, 30)}` : ""}`;
  const body = rounds.map((r) => {
    const notes = (r.annotations ?? []).filter((a) => a.text?.trim()).slice(0, 10)
      .map((a) => `    · ${a.timestampFormatted ? `[${bersih(a.timestampFormatted, 12)}] ` : a.page ? `[hal ${a.page}] ` : ""}${bersih(a.text, 200)}${a.category ? ` (${bersih(a.category, 30)})` : ""}${a.resolved ? " (selesai)" : ""}`);
    return [`- Putaran ${r.round_no} ${QC_LAYER_LABEL[r.layer] ?? ""} | dikirim ${tgl(r.submitted_at)} | keputusan ${r.decision ? QC_STATUS_CONFIG[r.decision]?.label ?? r.decision : "menunggu dinilai"}${r.jenis ? ` (${QC_JENIS_CONFIG[r.jenis]?.label ?? r.jenis})` : ""}${r.kategori?.length ? ` | kategori ${r.kategori.map((k) => bersih(k, 30)).join(", ")}` : ""}`,
      r.note?.trim() ? `  catatan pengirim: ${bersih(r.note, 300)}` : "",
      r.keterangan?.trim() ? `  keterangan penilai: ${bersih(r.keterangan, 500)}` : "",
      withFile && r.file_url && !naskahFromUrl(r.file_url) ? `  file: ${bersih(r.file_url, 160)}` : "",
      notes.length ? `  anotasi:\n${notes.join("\n")}` : "",
    ].filter(Boolean).join("\n");
  });
  return `${head}\n${body.join("\n") || "- belum ada putaran"}`;
}

/** Kartu QC terakhir untuk naskah ini (tanpa RPC; RLS qc_* menentukan yang terlihat). */
async function qcNaskah(ctx: Ctx, naskahId: string): Promise<string | null> {
  const r = await ctx.v.db.from("qc_rounds").select("item_id,submitted_at,file_url").ilike("file_url", `%/scripts-v3/%${naskahId}%`).order("submitted_at", { ascending: false }).limit(20).returns<{ item_id: string; submitted_at: string; file_url: string }[]>();
  const last = (r.data ?? []).find((x) => naskahFromUrl(x.file_url)?.id === naskahId.toLowerCase());
  if (!last) return null;
  const q = await ctx.v.db.from("qc_items").select("*, rounds:qc_rounds(*)").eq("id", last.item_id).maybeSingle<QcItem>();
  return q.data ? qcText(q.data, false) : null;
}

export async function itemData(ctx: Ctx): Promise<Out> {
  const it = ctx.c.item;
  if (!it) throw new ItemTolak("Tidak ada naskah atau kartu QC yang sedang dibuka.");
  const db = ctx.v.db, href = ctx.c.path;
  const nick = (id: string | null) => bersih(ctx.v.members.find((m) => m.id === id)?.nickname ?? (id ? "anggota lain" : "belum ada"), 30);

  if (it.kind === "konten" || it.kind === "iklan") {
    const ad = it.kind === "iklan";
    const [doc, com, qc] = await Promise.all([
      ad ? db.from("ad_scripts").select("id,title,platform,content,updated_at").eq("id", it.id).maybeSingle<{ id: string; title: string; platform: string; content: unknown[]; updated_at: string }>()
        : db.from("content_items").select("*").eq("id", it.id).maybeSingle<ContentItem>(),
      db.from(ad ? "ad_script_comments" : "script_comments").select("id,parent_id,author_name,quote,body,resolved,created_at").eq(ad ? "script_id" : "content_id", it.id).order("created_at").limit(200).returns<Comment[]>(),
      qcNaskah(ctx, it.id).catch(() => null),
    ]);
    cek(doc.error);
    if (!doc.data) throw new ItemTolak("Naskah ini tidak tersedia untuk akun ini.");
    const d = doc.data as Partial<ContentItem> & { title: string; platform: string; content: unknown[]; updated_at: string };
    const isi = bersihBaris(blocksToText(Array.isArray(d.content) ? d.content : []), NASKAH_MAX + 1);
    const meta = ad
      ? `Naskah iklan "${bersih(d.title, 120)}" | platform ${bersih(d.platform, 20)} | terakhir diubah ${tgl(d.updated_at)}`
      : [`Naskah konten "${bersih(d.title, 120)}"`, `platform ${PLATFORM_LABEL[d.platform as ContentItem["platform"]] ?? bersih(d.platform, 20)}`, d.format ? `format ${FORMAT_LABEL[d.format] ?? d.format}` : "",
        d.pillar ? `pilar ${bersih(d.pillar, 40)}` : "", `PIC ${nick(d.pic_id ?? null)}`, d.talent ? `talent ${bersih(d.talent, 60)}` : "", `jadwal tayang ${tgl(d.publish_at)}`,
        `status naskah ${d.script_status ? SCRIPT_LABEL[d.script_status] : "-"}`, d.production_status ? `produksi ${PRODUCTION_LABEL[d.production_status]}` : "", d.content_status ? `konten ${CONTENT_LABEL[d.content_status]}` : "",
        `revisi ${d.revision_count ?? 0}x`].filter(Boolean).join(" | ")
        + (d.reference?.trim() ? `\nReferensi: ${bersih(d.reference, 300)}` : "") + (d.assets?.trim() ? `\nAset: ${bersih(d.assets, 200)}` : "");
    const text = [
      `ITEM TERBUKA (yang sedang dilihat user): ${meta}`,
      `ISI NASKAH:\n${isi ? (isi.length > NASKAH_MAX ? isi.slice(0, NASKAH_MAX) + "\n(isi naskah dipotong)" : isi) : "(naskah masih kosong)"}`,
      koreksiText(com.data ?? []),
      qc ? `QC naskah terakhir:\n${qc}` : "QC naskah: belum pernah diajukan.",
    ].join("\n\n");
    return { text, blocks: [], source: { label: `${ad ? "Naskah iklan" : "Naskah"}: ${bersih(d.title, 90)}`, period: null, href, fetchedAt: new Date().toISOString() } };
  }

  const q = await db.from("qc_items").select("*, rounds:qc_rounds(*)").eq("id", it.id).maybeSingle<QcItem>();
  cek(q.error);
  if (!q.data) throw new ItemTolak("Kartu QC ini tidak tersedia untuk akun ini.");
  const jenis = it.kind === "qc_video" ? "video" : it.kind === "qc_desain" ? "desain" : "naskah";
  const text = `ITEM TERBUKA (yang sedang dilihat user): QC ${jenis} "${bersih(q.data.title, 120)}"\nCatatan: kamu tidak bisa membuka atau menonton file ${jenis}; nilai hanya dari catatan, kategori, dan anotasi QC berikut.\n${qcText(q.data, true)}`;
  return { text, blocks: [], source: { label: `QC ${jenis}: ${bersih(q.data.title, 90)}`, period: null, href, fetchedAt: new Date().toISOString() } };
}
