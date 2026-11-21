// Referensi gambar privat: `storage://<bucket>/<path>`. Disimpan di database
// (stabil), diubah menjadi signed URL hanya saat ditampilkan.
// Aman dipakai di client; tidak ada import server-only.
import { createClient } from "@/lib/supabase/client";

export const STORAGE_SCHEME = "storage://";
export const SIGNED_URL_TTL_SEC = 60 * 60; // 1 jam
const MARGIN_MS = 5 * 60 * 1000; // perbarui 5 menit sebelum kedaluwarsa

export function toStorageRef(bucket: string, path: string) {
  return `${STORAGE_SCHEME}${bucket}/${path}`;
}

export function isStorageRef(ref: unknown): ref is string {
  return typeof ref === "string" && ref.startsWith(STORAGE_SCHEME);
}

/** `storage://konten/a/b.webp` → { bucket: "konten", path: "a/b.webp" }; null bila tidak valid. */
export function parseStorageRef(ref: string): { bucket: string; path: string } | null {
  if (!isStorageRef(ref)) return null;
  const rest = ref.slice(STORAGE_SCHEME.length);
  const i = rest.indexOf("/");
  if (i <= 0 || i === rest.length - 1) return null;
  const bucket = rest.slice(0, i);
  const path = rest.slice(i + 1);
  if (!/^[a-z0-9_-]+$/i.test(bucket) || path.split("/").some((s) => s === "" || s === "." || s === "..")) return null;
  return { bucket, path };
}

type SignClient = {
  storage: { from(bucket: string): { createSignedUrl(path: string, expiresIn: number): Promise<{ data: { signedUrl: string } | null; error: unknown }> } };
};

export function createStorageResolver({ getClient, ttlSec = SIGNED_URL_TTL_SEC, now = () => Date.now() }: {
  getClient: () => SignClient; ttlSec?: number; now?: () => number;
}) {
  const cache = new Map<string, { url: string; until: number }>();
  const pending = new Map<string, Promise<string>>();

  /**
   * `storage://...` → signed URL (berlaku `ttlSec`, di-cache di memori).
   * URL http(s), data:, blob: diteruskan apa adanya (data lama di bucket `uploads` tetap tampil).
   * Skema lain (mis. javascript:) → string kosong.
   */
  async function resolve(ref: string | null | undefined): Promise<string> {
    if (!ref) return "";
    if (!isStorageRef(ref)) return /^(https?:|data:image\/|blob:)/i.test(ref) ? ref : "";
    const hit = cache.get(ref);
    if (hit && hit.until > now()) return hit.url;
    const inflight = pending.get(ref);
    if (inflight) return inflight;

    const parsed = parseStorageRef(ref);
    if (!parsed) throw new Error("Referensi gambar tidak valid.");
    const p = (async () => {
      const { data, error } = await getClient().storage.from(parsed.bucket).createSignedUrl(parsed.path, ttlSec);
      if (error || !data?.signedUrl) {
        console.error("[storage.signedUrl]", error);
        throw new Error("Gambar tidak bisa dimuat.");
      }
      cache.set(ref, { url: data.signedUrl, until: now() + ttlSec * 1000 - MARGIN_MS });
      return data.signedUrl;
    })();
    pending.set(ref, p);
    try {
      return await p;
    } finally {
      pending.delete(ref);
    }
  }

  return { resolve, clear: () => cache.clear() };
}

let client: SignClient | null = null;
const defaultResolver = createStorageResolver({ getClient: () => (client ??= createClient() as unknown as SignClient) });

/** Lihat createStorageResolver. Dipakai <StorageImage> dan editor blok. */
export const resolveStorageUrl = defaultResolver.resolve;
