// Pembatas percobaan gagal sederhana (fixed window) yang disimpan di memori modul.
// KETERBATASAN: hanya berlaku per instance server (serverless bisa punya beberapa
// instance dan memori hilang saat instance baru dibuat). Ini lapisan tambahan,
// bukan pengganti rate limit Supabase.

export type Limiter = {
  /** true bila key sedang diblokir. */
  blocked(key: string): boolean;
  /** Catat satu kegagalan. */
  fail(key: string): void;
  /** Hapus catatan key (mis. setelah login berhasil). */
  reset(key: string): void;
  /** Jumlah key yang tersimpan (untuk uji). */
  size(): number;
};

export function createLimiter({ max, windowMs, maxKeys = 5000, now = () => Date.now() }: {
  max: number; windowMs: number; maxKeys?: number; now?: () => number;
}): Limiter {
  const hits = new Map<string, { count: number; first: number }>();

  const fresh = (key: string) => {
    const h = hits.get(key);
    if (h && now() - h.first >= windowMs) { hits.delete(key); return undefined; }
    return h;
  };

  const sweep = () => {
    const t = now();
    for (const [k, h] of hits) if (t - h.first >= windowMs) hits.delete(k);
    // Masih penuh: buang yang paling lama agar memori tidak tumbuh tanpa batas.
    while (hits.size >= maxKeys) {
      const oldest = hits.keys().next().value;
      if (oldest === undefined) break;
      hits.delete(oldest);
    }
  };

  return {
    blocked: (key) => (fresh(key)?.count ?? 0) >= max,
    fail: (key) => {
      const h = fresh(key);
      if (h) { h.count += 1; return; }
      if (hits.size >= maxKeys) sweep();
      hits.set(key, { count: 1, first: now() });
    },
    reset: (key) => { hits.delete(key); },
    size: () => hits.size,
  };
}

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
/** 5 gagal / 15 menit per email. */
export const loginEmailLimiter = createLimiter({ max: 5, windowMs: LOGIN_WINDOW_MS });
/** 20 gagal / 15 menit per IP (lebih longgar: satu kantor bisa berbagi satu IP). */
export const loginIpLimiter = createLimiter({ max: 20, windowMs: LOGIN_WINDOW_MS });

/** IP klien dari header proxy (Vercel mengisi x-forwarded-for; ambil entri pertama). */
export function clientIp(headers: Pick<Headers, "get">): string {
  const xff = headers.get("x-forwarded-for");
  const first = xff?.split(",")[0]?.trim();
  return first || headers.get("x-real-ip")?.trim() || "unknown";
}
