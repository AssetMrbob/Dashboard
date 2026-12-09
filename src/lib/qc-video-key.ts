/**
 * Referensi video QC di Cloudflare R2 disimpan sebagai parameter `qcv` pada link karya
 * (mis. https://drive.google.com/file/d/ID/view?qcv=qc%2F<user>%2F<uuid>-nama.mp4).
 * Link Drive tetap berfungsi sebagai arsip, dan tidak perlu perubahan skema database.
 * Berkas ini aman dipakai di browser maupun server (tanpa rahasia).
 */
export const QC_VIDEO_PARAM = "qcv";
export const QC_VIDEO_MAX_BYTES = 2 * 1024 * 1024 * 1024; // 2 GiB
export const QC_VIDEO_EXT: Record<string, string> = {
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

const KEY_RE = /^qc\/[0-9a-f-]{36}\/[0-9a-f-]{36}-[A-Za-z0-9._-]{1,110}$/;

export function isVideoKey(key: string): boolean {
  return KEY_RE.test(key);
}

export function videoExt(name: string): string | null {
  const ext = name.toLowerCase().match(/\.([a-z0-9]{2,5})$/)?.[1];
  return ext && QC_VIDEO_EXT[ext] ? ext : null;
}

/** Nama berkas aman untuk dipakai di key R2. */
export function safeVideoName(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^[._-]+/, "");
  return (cleaned || "video").slice(-110);
}

/** Tambahkan referensi R2 ke link karya. */
export function withVideoKey(url: string, key: string | null | undefined): string {
  if (!key || !isVideoKey(key)) return url;
  try {
    const u = new URL(url.trim());
    u.searchParams.set(QC_VIDEO_PARAM, key);
    return u.href;
  } catch {
    return url;
  }
}

/** Ambil referensi R2 dari link karya, atau null bila tidak ada / tidak valid. */
export function videoKeyFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const key = new URL(url).searchParams.get(QC_VIDEO_PARAM);
    return key && isVideoKey(key) ? key : null;
  } catch {
    return null;
  }
}

/**
 * Link karya yang dipakai bila editor hanya mengunggah video (tanpa link Drive):
 * halaman QC itu sendiri + referensi R2. Setelah video R2 dihapus, link ini tidak
 * mengarah ke file apa pun, jadi arsip final tetap harus disimpan editor di Drive.
 */
export function videoOnlyUrl(origin: string, key: string): string {
  return withVideoKey(`${origin}/preview-dashboard/qc-v3`, key);
}

/** Link karya efektif: link yang diisi, atau link khusus-video bila link kosong tapi video sudah diunggah. */
export function effectiveWorkUrl(url: string, key: string | null | undefined, origin: string): string {
  const u = url.trim();
  if (u) return withVideoKey(u, key);
  return key ? videoOnlyUrl(origin, key) : "";
}
