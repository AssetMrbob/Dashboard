import "server-only";

/** Klien Graph API Meta (read only). Token hanya dipakai di server dan dikirim lewat header, bukan URL. */
export type MetaConfig = { token: string; version: string; igId: string };
export type Fetch = typeof fetch;

const BASE = "https://graph.facebook.com";

export class MetaApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: number, readonly subcode?: number) {
    super(message);
    this.name = "MetaApiError";
  }
}

export function metaConfigFromEnv(env: Record<string, string | undefined> = process.env): MetaConfig {
  const missing = ["META_ACCESS_TOKEN", "META_API_VERSION", "META_INSTAGRAM_ACCOUNT_ID"].filter((k) => !env[k]?.trim());
  if (missing.length) throw new Error(`Env Meta belum lengkap: ${missing.join(", ")}`);
  let version = env.META_API_VERSION!.trim();
  if (/^\d+\.\d+$/.test(version)) version = `v${version}`;
  if (!/^v\d+\.\d+$/.test(version)) throw new Error("META_API_VERSION harus berformat vNN.N");
  const igId = env.META_INSTAGRAM_ACCOUNT_ID!.trim();
  if (!/^\d+$/.test(igId)) throw new Error("META_INSTAGRAM_ACCOUNT_ID harus berupa angka");
  return { token: env.META_ACCESS_TOKEN!.trim(), version, igId };
}

function bersihkan(msg: string, token: string): string {
  return msg.split(token).join("[token]").slice(0, 300);
}

async function request<T>(cfg: MetaConfig, url: URL, f: Fetch): Promise<T> {
  if (url.origin !== BASE) throw new Error("URL Meta tidak valid");
  const res = await f(url, {
    headers: { Authorization: `Bearer ${cfg.token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let json: { error?: { message?: string; code?: number; error_subcode?: number } } | undefined;
  try { json = JSON.parse(text); } catch { /* bukan JSON */ }
  if (!res.ok || json?.error) {
    const e = json?.error;
    throw new MetaApiError(bersihkan(e?.message ?? `HTTP ${res.status}`, cfg.token), res.status, e?.code, e?.error_subcode);
  }
  return json as T;
}

export async function graphGet<T>(cfg: MetaConfig, path: string, params: Record<string, string | number | undefined> = {}, f: Fetch = fetch): Promise<T> {
  const url = new URL(`${BASE}/${cfg.version}/${path.replace(/^\//, "")}`);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v));
  return request<T>(cfg, url, f);
}

/** Ikuti paging.next sampai maxPages, atau sampai `stop` mengembalikan true untuk halaman terakhir. */
export async function graphPaged<T>(
  cfg: MetaConfig,
  path: string,
  params: Record<string, string | number | undefined>,
  opts: { maxPages: number; stop?: (page: T[]) => boolean },
  f: Fetch = fetch,
): Promise<T[]> {
  const out: T[] = [];
  let res = await graphGet<{ data?: T[]; paging?: { next?: string } }>(cfg, path, params, f);
  for (let page = 1; ; page++) {
    const rows = res.data ?? [];
    out.push(...rows);
    const next = res.paging?.next;
    if (!next || page >= opts.maxPages || opts.stop?.(rows)) break;
    res = await request(cfg, new URL(next), f);
  }
  return out;
}
