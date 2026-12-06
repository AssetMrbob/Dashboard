"use client";
import imageCompression from "browser-image-compression";
import { createClient } from "@/lib/supabase/client";
import { PesanError, pesanError } from "@/lib/errors";
import { parseStorageRef, toStorageRef } from "@/lib/storage-url";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

/** Bucket privat untuk gambar konten (editor blok, thumbnail, aset kalender & project). */
export const KONTEN_BUCKET = "konten";
/** Bucket public, khusus foto profil. */
export const AVATAR_BUCKET = "uploads";

/** Tolak di browser sebelum upload: hanya JPG/PNG/WebP/GIF, hasil akhir ≤ 2 MB. */
export async function prepareImage(file: File): Promise<Blob> {
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    throw new PesanError("Hanya gambar JPG, PNG, WebP, atau GIF yang diizinkan.");
  }
  // GIF tidak dikompres (animasi akan hilang); cukup dicek ukurannya.
  if (file.type === "image/gif") {
    if (file.size > MAX_UPLOAD_BYTES) throw new PesanError("GIF maksimal 2 MB.");
    return file;
  }
  let out: Blob;
  try {
    out = await imageCompression(file, { maxSizeMB: 1, maxWidthOrHeight: 1920, useWebWorker: true, fileType: "image/webp" });
  } catch (err) {
    console.error("[upload.kompres]", err);
    throw new PesanError("Gambar tidak bisa diproses. Coba file lain.");
  }
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(out.type)) throw new PesanError("Format hasil kompresi tidak didukung.");
  if (out.size > MAX_UPLOAD_BYTES) throw new PesanError("Gambar masih lebih dari 2 MB setelah dikompres.");
  return out;
}

async function put(bucket: string, path: string, blob: Blob) {
  const supabase = createClient();
  const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: blob.type, upsert: false });
  if (error) throw new PesanError(`Upload gagal: ${pesanError(error, "upload")}`);
  return supabase;
}

/**
 * Unggah gambar konten ke bucket privat `konten/<user_id>/<uuid>.<ext>`.
 * Mengembalikan referensi stabil `storage://konten/<path>` (bukan signed URL yang kedaluwarsa).
 * Tampilkan dengan <StorageImage> atau resolveStorageUrl().
 */
export async function uploadKonten(file: File, userId: string): Promise<string> {
  const blob = await prepareImage(file);
  const path = `${userId}/${crypto.randomUUID()}.${EXT[blob.type] ?? "webp"}`;
  await put(KONTEN_BUCKET, path, blob);
  return toStorageRef(KONTEN_BUCKET, path);
}

/** Unggah foto profil ke bucket public `uploads/<user_id>/avatar-...`; mengembalikan URL public. */
export async function uploadAvatar(file: File, userId: string): Promise<string> {
  const blob = await prepareImage(file);
  const path = `${userId}/avatar-${crypto.randomUUID()}.${EXT[blob.type] ?? "webp"}`;
  const supabase = await put(AVATAR_BUCKET, path, blob);
  return supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;
}

/**
 * Hapus objek `storage://konten/...` setelah barisnya dihapus atau thumbnail diganti (B013).
 * Best-effort: RLS storage hanya mengizinkan pengunggah atau SPV, jadi kegagalan diabaikan
 * dan tidak membatalkan aksi utama. Referensi di luar bucket konten tidak disentuh.
 */
export async function removeKontenRef(ref: string | null | undefined): Promise<void> {
  const parsed = ref ? parseStorageRef(ref) : null;
  if (!parsed || parsed.bucket !== KONTEN_BUCKET) return;
  try {
    const { error } = await createClient().storage.from(KONTEN_BUCKET).remove([parsed.path]);
    if (error) console.warn("[upload.hapus]", error.message);
  } catch (err) {
    console.warn("[upload.hapus]", err);
  }
}
