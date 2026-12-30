"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getMe } from "@/lib/auth";
import { pesanError } from "@/lib/errors";
import { QC_KATEGORI, rapikanUrl } from "@/lib/qc";
import { naskahFromUrl, naskahPath } from "@/lib/naskah-qc";
import { deleteVideo } from "@/lib/qc-r2";
import { videoKeyFromUrl } from "@/lib/qc-video-key";
import {designBundleId,validDesignRefs} from "@/lib/qc-design-assets";
import {deleteFinalDesignObjects} from "@/lib/qc-design-server";

// Semua perubahan lewat fungsi database qc_* (lihat 0013_qc_revisi.sql). Fungsi itu yang
// memeriksa siapa boleh apa dan membuat notifikasi; pengecekan di sini hanya untuk pesan jelas.

type Result = { ok: boolean; message: string };

type Db = Awaited<ReturnType<typeof getMe>>["supabase"];
/** Kategori bawaan + kategori tambahan buatan Leader (tabel qc_custom_categories). Bila tabel belum ada, bawaan saja. */
async function kategoriDikenal(supabase: Db): Promise<Set<string>> {
  const res = await supabase.from("qc_custom_categories").select("name");
  const custom = res.error ? [] : (res.data ?? []).map((r: { name: string }) => r.name);
  return new Set([...Object.values(QC_KATEGORI).flat(), ...custom]);
}

const urlSchema = z
  .string()
  .trim()
  .min(1, "Link wajib diisi.")
  .max(1000, "Link terlalu panjang.")
  .refine((u) => rapikanUrl(u) !== null, "Link harus diawali https:// (misalnya link Google Drive).")
  // Rapikan (spasi jadi %20, "http:foo" jadi "http://foo/") supaya sama dengan aturan database.
  .transform((u) => rapikanUrl(u) as string)
  .refine((u) => u.length <= 1000, "Link terlalu panjang.")
  .refine((u) => !designBundleId(u), "Gunakan unggahan aset desain.");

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

const assetsSchema=z.array(z.object({assetId:z.string().uuid(),versionId:z.string().uuid()})).refine(validDesignRefs,"Pilih 1–20 file desain yang berbeda.");
const designSubmitSchema=submitSchema.omit({url:true,type:true}).extend({type:z.literal("desain"),assets:assetsSchema});
const designResubmitSchema=resubmitSchema.omit({url:true}).extend({assets:assetsSchema});
const annotationSchema = z.object({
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
  assetId: z.string().uuid().optional(),
  versionId: z.string().uuid().optional(),
  category: z.string().max(80).optional(),
  page: z.number().int().min(1).max(999).optional(),
});
const reviewSchema = z.object({
  item: z.string().uuid(),
  decision: z.enum(["revisi", "acc", "ditolak"]),
  jenis: z.enum(["minor", "major"]).optional(),
  kategori: z.array(z.string().max(80)).max(20).default([]),
  keterangan: z.string().trim().max(4000, "Keterangan maksimal 4000 karakter.").default(""),
  annotations: z
    .array(
      annotationSchema,
    )
    .max(100)
    .default([]),
});

function pesanValidasi(e: z.ZodError) {
  return e.issues[0]?.message ?? "Isian tidak valid.";
}

export async function submitQc(input: unknown): Promise<Result> {
  const { supabase } = await getMe();
  if(input&&typeof input==="object"&&"assets" in input){
    const parsed=designSubmitSchema.safeParse(input);
    if(!parsed.success)return {ok:false,message:pesanValidasi(parsed.error)};
    const v=parsed.data;
    const {error}=await supabase.rpc("qc_submit_design_assets",{p_title:v.title,p_format:v.format,p_leader:v.leader,p_note:v.note,p_assets:v.assets});
    if(error)return {ok:false,message:pesanError(error,"qc.submit")};
    revalidatePath("/preview-dashboard/qc-v3");return {ok:true,message:"Desain terkirim ke reviewer."};
  }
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

export async function resubmitQc(input: unknown,expectedVersion?:string): Promise<Result> {
  const { supabase } = await getMe();
  if(input&&typeof input==="object"&&"assets" in input){
    const parsed=designResubmitSchema.safeParse(input);
    if(!parsed.success||!expectedVersion)return {ok:false,message:"Data revisi desain tidak valid."};
    const v=parsed.data;
    const {error}=await supabase.rpc("qc_resubmit_design_assets",{p_item:v.item,p_expected:expectedVersion,p_note:v.note,p_assets:v.assets});
    if(error)return {ok:false,message:pesanError(error,"qc.resubmit")};
    revalidatePath("/preview-dashboard/qc-v3");return {ok:true,message:"Revisi desain terkirim."};
  }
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
  const dikenal = await kategoriDikenal(supabase);
  const kategori = [...new Set([...v.kategori,...v.annotations.filter(a=>a.assetId&&a.versionId&&a.category&&QC_KATEGORI.desain.includes(a.category)).map(a=>a.category!)])].filter((k) => dikenal.has(k));
  const { error } = await supabase.rpc("qc_review", {
    p_item: v.item,
    p_decision: v.decision,
    p_jenis: v.decision === "revisi" ? v.jenis : null,
    p_kategori: v.decision === "revisi" ? kategori : [],
    p_keterangan: v.keterangan,
    p_annotations: v.annotations,
  });
  if (error) return { ok: false, message: pesanError(error, "qc.review") };
  const linked=await supabase.from("qc_rounds").select("file_url").eq("item_id",v.item).order("submitted_at",{ascending:false}).limit(1).maybeSingle();
  const naskah=naskahFromUrl(linked.data?.file_url);
  // Video R2 hanya perlu selama QC. ACC dianggap final (video dihapus) bila:
  //  - ACC lapis SPV, atau
  //  - ACC lapis 1 oleh SPV (super admin) / pada karya yang leader tujuannya SPV: tidak ada yang perlu diteruskan.
  // ACC lapis 1 oleh leader biasa belum final karena masih bisa diteruskan ke SPV dengan video yang sama;
  // bila tidak diteruskan, aturan lifecycle bucket yang membersihkannya.
  if (v.decision === "acc") {
    try {
      const key = videoKeyFromUrl(linked.data?.file_url);
      const it = key ? await supabase.from("qc_items").select("layer,status,target_leader_id").eq("id", v.item).maybeSingle() : null;
      let final = it?.data?.layer === 2;
      if (key && it?.data && !final && it.data.layer === 1) {
        const { data: { user } } = await supabase.auth.getUser();
        const ids = [user?.id, it.data.target_leader_id].filter((x): x is string => Boolean(x));
        const roles = ids.length ? await supabase.from("profiles").select("id,role").in("id", ids) : null;
        final = Boolean(roles?.data?.some((r) => r.role === "super_admin"));
      }
      if (key && it?.data?.status === "acc" && final) await deleteItemVideos(supabase, v.item);
    } catch { /* gagal hapus tidak boleh menggagalkan ACC */ }
  }
  const designCleanup=v.decision==="acc"&&designBundleId(linked.data?.file_url)?await deleteFinalDesignObjects(v.item):null;
  if(naskah)revalidatePath(naskahPath(naskah.kind,naskah.id));
  revalidatePath("/preview-dashboard/scripts-v3");
  revalidatePath("/preview-dashboard/calendar-v3");
  revalidatePath("/preview-dashboard/qc-v3");
  return { ok: true, message: v.decision === "acc" ? (designCleanup&&!designCleanup.ok?"ACC tersimpan. Penghapusan file akan dicoba ulang.":"ACC tersimpan.") : v.decision === "revisi" ? "Revisi dikirim ke tim." : "Karya ditolak." };
}

const annotationChangeSchema = z.object({
  round: z.string().uuid(),
  annotation: z.string().max(64),
  text: z.string().trim().min(1).max(500).nullable(),
});

export async function changeQcAnnotation(input: unknown): Promise<Result> {
  const { supabase } = await getMe();
  const parsed = annotationChangeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: pesanValidasi(parsed.error) };
  const { error } = await supabase.rpc("qc_change_annotation", {
    p_round: parsed.data.round,
    p_annotation: parsed.data.annotation,
    p_text: parsed.data.text,
  });
  if (error) return { ok: false, message: pesanError(error, "qc.change_annotation") };
  revalidatePath("/preview-dashboard/qc-v3");
  return { ok: true, message: parsed.data.text === null ? "Komentar dihapus." : "Komentar diperbarui." };
}

const annotationAddSchema = z.object({
  round: z.string().uuid(),
  annotations: z.array(annotationSchema.extend({ text: z.string().trim().min(1).max(500) })).min(1).max(100),
});

/** Revisi yang kelewat, ditambahkan ke putaran yang sudah dikirim. Tidak menambah hitungan revisi. */
export async function addQcAnnotations(input: unknown): Promise<Result> {
  const { supabase } = await getMe();
  const parsed = annotationAddSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: pesanValidasi(parsed.error) };
  const { error } = await supabase.rpc("qc_add_annotations", { p_round: parsed.data.round, p_annotations: parsed.data.annotations });
  if (error) return { ok: false, message: pesanError(error, "qc.add_annotations") };
  revalidatePath("/preview-dashboard/qc-v3");
  return { ok: true, message: "Revisi tambahan terkirim ke tim." };
}

/** Hapus semua video R2 milik karya ini (video dari setiap putaran revisi). Mengembalikan false bila ada yang gagal. */
async function deleteItemVideos(supabase: Awaited<ReturnType<typeof getMe>>["supabase"], itemId: string): Promise<boolean> {
  const { data } = await supabase.from("qc_rounds").select("file_url").eq("item_id", itemId);
  const keys = [...new Set((data ?? []).map((r) => videoKeyFromUrl(r.file_url)).filter((k): k is string => Boolean(k)))];
  const results = await Promise.all(keys.map((k) => deleteVideo(k)));
  return results.every(Boolean);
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
 * Leader memilih TIDAK meneruskan karya yang sudah ACC ke SPV: ACC dianggap final dan video
 * sementara di R2 dihapus. Hak akses sama dengan meneruskan ke SPV (leader tujuan, SPV, atau pengelola tim).
 */
export async function finishQc(input: unknown): Promise<Result> {
  const { supabase } = await getMe();
  const parsed = forwardSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: pesanValidasi(parsed.error) };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Sesi login tidak tersedia." };
  const { data: it } = await supabase.from("qc_items")
    .select("id,layer,status,forwarded_at,target_leader_id,team_id,creator_id").eq("id", parsed.data.item).maybeSingle();
  if (!it) return { ok: false, message: "Karya tidak ditemukan." };
  if (it.layer !== 1 || it.status !== "acc" || it.forwarded_at) return { ok: false, message: "Hanya karya yang sudah ACC leader dan belum diteruskan yang bisa diselesaikan." };
  const admin = (await supabase.rpc("is_super_admin")).data === true;
  const manager = it.team_id ? (await supabase.rpc("can_manage_team", { team: it.team_id })).data === true : false;
  if (!(it.target_leader_id === user.id || admin || manager)) return { ok: false, message: "Hanya leader tujuan yang bisa menyelesaikan karya ini." };
  if (it.creator_id === user.id && !admin) return { ok: false, message: "Tidak bisa menyelesaikan karya sendiri." };
  const {data:lastRound}=await supabase.from("qc_rounds").select("file_url").eq("item_id",it.id).order("layer",{ascending:false}).order("round_no",{ascending:false}).limit(1).maybeSingle();
  if(designBundleId(lastRound?.file_url)){
    const {error}=await supabase.rpc("qc_finish_design_assets",{p_item:it.id});
    if(error)return {ok:false,message:pesanError(error,"qc.forward")};
    revalidatePath("/preview-dashboard/qc-v3");
    const cleanup=await deleteFinalDesignObjects(it.id);
    return {ok:true,message:cleanup.ok?"QC desain selesai. Semua file sementara sudah dihapus.":"QC desain selesai. Penghapusan file akan dicoba ulang."};
  }
  if (!(await deleteItemVideos(supabase, it.id))) return { ok: false, message: "Video belum bisa dihapus dari penyimpanan sementara. Coba lagi." };
  revalidatePath("/preview-dashboard/qc-v3");
  return { ok: true, message: "Selesai. Video sementara sudah dihapus." };
}

/** Direct review is atomic in the database and only accepts the exact saved script version. */
export async function directReviewScript(input:unknown):Promise<Result>{
 const parsed=reviewSchema.extend({version:z.string().datetime({offset:true}),document:z.object({id:z.string().uuid(),kind:z.enum(["ad","content"]),version:z.string().datetime({offset:true})})}).safeParse(input);
 if(!parsed.success)return {ok:false,message:pesanValidasi(parsed.error)};
 const v=parsed.data;
 if(v.decision==="ditolak")return {ok:false,message:"Gunakan putaran QC biasa untuk penolakan."};
 if(v.decision==="revisi"&&(!v.jenis||(!v.keterangan&&!v.kategori.length)))return {ok:false,message:"Pilih jenis dan isi catatan/kategori revisi."};
 const {supabase}=await getMe();
 const known=await kategoriDikenal(supabase);
 const {error}=await supabase.rpc("qc_review_script_revision",{p_item:v.item,p_expected_qc:v.version,p_doc:v.document.id,p_kind:v.document.kind,p_expected_doc:v.document.version,p_decision:v.decision,p_jenis:v.jenis??null,p_kategori:v.kategori.filter(k=>known.has(k)),p_note:v.keterangan});
 if(error)return {ok:false,message:pesanError(error,"qc.review")};
 revalidatePath(naskahPath(v.document.kind==="ad"?"iklan":"konten",v.document.id));
 revalidatePath("/preview-dashboard/scripts-v3");
 revalidatePath("/preview-dashboard/calendar-v3");
 revalidatePath("/preview-dashboard/qc-v3");
 revalidatePath("/preview-dashboard/request-v3");
 revalidatePath("/preview-dashboard/weekly-target-v3");
 return {ok:true,message:v.decision==="acc"?"ACC naskah tersimpan.":"Revisi lanjutan dikirim."};
}
