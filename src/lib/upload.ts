"use client";
import imageCompression from "browser-image-compression";
import { createClient } from "@/lib/supabase/client";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

/** Kompres gambar di browser lalu unggah ke bucket `uploads/<user_id>/...`.
 *  Server (bucket Supabase) menolak file > 2 MB dan non-gambar. */
export async function uploadImage(file: File, userId: string, folder = "misc") {
  if (!file.type.startsWith("image/")) throw new Error("Hanya file gambar yang diizinkan.");
  const compressed = await imageCompression(file, {
    maxSizeMB: 1,
    maxWidthOrHeight: 1920,
    useWebWorker: true,
    fileType: file.type === "image/gif" ? undefined : "image/webp",
  });
  if (compressed.size > MAX_UPLOAD_BYTES) throw new Error("Gambar masih lebih dari 2 MB setelah dikompres.");
  const ext = compressed.type.split("/")[1] ?? "webp";
  const path = `${userId}/${folder}/${Date.now()}.${ext}`;
  const supabase = createClient();
  const { error } = await supabase.storage.from("uploads").upload(path, compressed, { contentType: compressed.type });
  if (error) throw new Error(`Upload gagal: ${error.message}`);
  return supabase.storage.from("uploads").getPublicUrl(path).data.publicUrl;
}
