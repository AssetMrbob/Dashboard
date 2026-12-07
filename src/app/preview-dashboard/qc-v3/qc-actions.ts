"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getMe } from "@/lib/auth";
import { pesanError } from "@/lib/errors";
import { QC_KATEGORI, rapikanUrl } from "@/lib/qc";
import { loadNaskahQc, naskahFromUrl } from "@/lib/naskah-qc";

// Semua perubahan lewat fungsi database qc_* (lihat 0013_qc_revisi.sql). Fungsi itu yang
// memeriksa siapa boleh apa dan membuat notifikasi; pengecekan di sini hanya untuk pesan jelas.

type Result = { ok: boolean; message: string };

const urlSchema = z
  .string()
  .trim()
  .min(1, "Link wajib diisi.")
  .max(1000, "Link terlalu panjang.")
  .refine((u) => rapikanUrl(u) !== null, "Link harus diawali https:// (misalnya link Google Drive).")
  // Rapikan (spasi jadi %20, "http:foo" jadi "http://foo/") supaya sama dengan aturan database.
  .transform((u) => rapikanUrl(u) as string)
  .refine((u) => u.length <= 1000, "Link terlalu panjang.");

const submitSchema = z.object({
  title: z.string().trim().min(1, "Judul wajib diisi.").max(200, "Judul maksimal 200 karakter."),
  type: z.enum(["desain", "video", "naskah"]),
  format: z.string().trim().min(1).max(60).default("Request"),
  leader: z.string().uuid("Pilih leader tujuan."),
  url: urlSchema,
  note: z.string().trim().max(2000, "Catatan maksimal 2000 karakter.").default(""),
});

const resubmitSchema = z.object({
  item: z.string().uuid(),
  url: urlSchema,
  note: z.string().trim().max(2000, "Catatan maksimal 2000 karakter.").default(""),
});

const reviewSchema = z.object({
  item: z.string().uuid(),
  decision: z.enum(["revisi", "acc", "ditolak"]),
  jenis: z.enum(["minor", "major"]).optional(),
  kategori: z.array(z.string().max(80)).max(20).default([]),
  keterangan: z.string().trim().max(4000, "Keterangan maksimal 4000 karakter.").default(""),
  annotations: z
    .array(
      z.object({
        id: z.string().max(64),
        tool: z.enum(["comment", "rect", "pointer", "circle", "text", "arrow"]).default("comment"),
        x: z.number().min(-100).max(100),
        y: z.number().min(-100).max(100),
        width: z.number().min(0).max(100).optional(),
        height: z.number().min(0).max(100).optional(),
        text: z.string().max(500).optional(),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        timestamp: z.number().min(0).max(86400).optional(),
        timestampFormatted: z.string().max(10).optional(),
        author: z.string().max(100),
        createdAt: z.string().max(40),
        resolved: z.boolean(),
      }),
    )
    .max(100)
    .default([]),
});

function pesanValidasi(e: z.ZodError) {
  return e.issues[0]?.message ?? "Isian tidak valid.";
}

export async function submitQc(input: unknown): Promise<Result> {
  const { supabase } = await getMe();
  const parsed = submitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: pesanValidasi(parsed.error) };
  const v = parsed.data;
  const { error } = await supabase.rpc("qc_submit", {
    p_title: v.title,
    p_type: v.type,
    p_format: v.format,
    p_leader: v.leader,
    p_url: v.url,
    p_note: v.note,
  });
  if (error) return { ok: false, message: pesanError(error, "qc.submit") };
  revalidatePath("/preview-dashboard/qc-v3");
  return { ok: true, message: "Terkirim ke leader." };
}

export async function resubmitQc(input: unknown): Promise<Result> {
  const { supabase } = await getMe();
  const parsed = resubmitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: pesanValidasi(parsed.error) };
  const v = parsed.data;
  const { error } = await supabase.rpc("qc_resubmit", { p_item: v.item, p_url: v.url, p_note: v.note });
  if (error) return { ok: false, message: pesanError(error, "qc.resubmit") };
  revalidatePath("/preview-dashboard/qc-v3");
  return { ok: true, message: "Revisi terkirim ke leader." };
}

export async function reviewQc(input: unknown): Promise<Result> {
  const { supabase } = await getMe();
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: pesanValidasi(parsed.error) };
  const v = parsed.data;
  if (v.decision === "revisi") {
    if (!v.jenis) return { ok: false, message: "Pilih jenis revisi: Minor atau Major." };
    if (!v.keterangan && v.kategori.length === 0 && v.annotations.length === 0) {
      return { ok: false, message: "Isi daftar revisi: kategori, keterangan, atau koreksi di gambar." };
    }
  }
  // Kategori hanya dari daftar yang dikenal, supaya notifikasi dan laporan tidak diisi teks bebas.
  const dikenal = new Set(Object.values(QC_KATEGORI).flat());
  const kategori = v.kategori.filter((k) => dikenal.has(k));
  const { error } = await supabase.rpc("qc_review", {
    p_item: v.item,
    p_decision: v.decision,
    p_jenis: v.decision === "revisi" ? v.jenis : null,
    p_kategori: v.decision === "revisi" ? kategori : [],
    p_keterangan: v.keterangan,
    p_annotations: v.annotations,
  });
  if (error) return { ok: false, message: pesanError(error, "qc.review") };
  if (v.decision === "revisi") await sinkronRevisiNaskah(supabase, v.item);
  revalidatePath("/preview-dashboard/qc-v3");
  return { ok: true, message: v.decision === "acc" ? "ACC tersimpan." : v.decision === "revisi" ? "Revisi dikirim ke tim." : "Karya ditolak." };
}

const forwardSchema = z.object({ item: z.string().uuid() });

/** Leader meneruskan karya yang sudah ACC ke SPV; siklus mengulang dari putaran 1 di lapis SPV. */
export async function forwardQc(input: unknown): Promise<Result> {
  const { supabase } = await getMe();
  const parsed = forwardSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: pesanValidasi(parsed.error) };
  const { error } = await supabase.rpc("qc_forward", { p_item: parsed.data.item });
  if (error) return { ok: false, message: pesanError(error, "qc.forward") };
  revalidatePath("/preview-dashboard/qc-v3");
  return { ok: true, message: "Diteruskan ke SPV. Notifikasi sudah dikirim." };
}

/**
 * Naskah konten yang diajukan QC lewat halaman naskah: setiap "revisi" menambah kolom
 * content_items.revision_count (dihitung ulang dari riwayat QC, jadi tidak dobel).
 * Best effort: gagal di sini tidak membatalkan keputusan QC yang sudah tersimpan.
 */
async function sinkronRevisiNaskah(supabase: Awaited<ReturnType<typeof getMe>>["supabase"], item: string) {
  try {
    const round = await supabase.from("qc_rounds").select("file_url").eq("item_id", item).limit(1).maybeSingle();
    const naskah = naskahFromUrl(round.data?.file_url as string | undefined);
    if (!naskah || naskah.kind !== "konten") return;
    const info = await loadNaskahQc(supabase, naskah.id);
    await supabase.from("content_items").update({ revision_count: Math.min(1000, info.revisi) }).eq("id", naskah.id);
    revalidatePath(`/preview-dashboard/scripts-v3/${naskah.id}`);
  } catch {
    // Diabaikan: hitungan tetap tampil dari riwayat QC di halaman naskah.
  }
}
