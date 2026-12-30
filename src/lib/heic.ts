"use client";
import { PesanError } from "@/lib/errors";

/** Sebagian browser tidak mengenali HEIC dan mengirim tipe kosong, jadi akhiran nama file ikut dicek. */
export const isHeicFile = (f: Pick<File, "type" | "name">) =>
  /^image\/hei[cf]/i.test(f.type) || ((!f.type || f.type === "application/octet-stream") && /\.hei[cf]$/i.test(f.name));

const WAKTU_MAKS = 60_000;

async function keJpeg(file: File): Promise<Blob> {
  // Safari bisa membaca HEIC sendiri; browser lain memakai pengubah yang baru diunduh saat dibutuhkan.
  try {
    const bmp = await createImageBitmap(file);
    const c = document.createElement("canvas");
    c.width = bmp.width; c.height = bmp.height;
    c.getContext("2d")!.drawImage(bmp, 0, 0);
    bmp.close();
    const out = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92));
    if (out) return out;
  } catch { /* lanjut ke pengubah */ }
  const { heicTo } = await import("heic-to/csp");
  return heicTo({ blob: file, type: "image/jpeg", quality: 0.92 });
}

/** Ubah foto HEIC (iPhone) jadi JPG supaya bisa dilihat di semua perangkat; foto lain dikembalikan apa adanya. */
export async function siapkanFoto(files: File[]): Promise<File[]> {
  const out: File[] = [];
  for (const f of files) {
    if (!isHeicFile(f)) { out.push(f); continue; }
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const jpg = await Promise.race([keJpeg(f), new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error("timeout")), WAKTU_MAKS); })]);
      out.push(new File([jpg], f.name.replace(/\.hei[cf]$/i, "") + ".jpg", { type: "image/jpeg" }));
    } catch (e) {
      console.error("[foto.heic]", e);
      throw new PesanError("Foto HEIC ini tidak bisa dibuka. Coba kirim versi JPG.");
    } finally { clearTimeout(timer); }
  }
  return out;
}
