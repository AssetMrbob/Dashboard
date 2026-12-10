import "server-only";
import { createClient } from "@supabase/supabase-js";
import { metaConfigFromEnv } from "./graph";
import { buildInstagramPayload, toShadowPayload } from "./instagram-sync";

export type SyncOutcome = {
  ok: boolean; dry: boolean; error?: string;
  summary?: unknown; warnings?: string[]; ingest?: unknown; promote?: unknown;
  contoh?: { posts: unknown[]; accounts: unknown[] };
};

/** Tarik data Instagram dari Meta lalu (kecuali dry) tulis ke tabel shadow meta_* dan salin ke tabel dashboard (social_*) lewat akun ingestion khusus. Tidak pernah mengembalikan secret. */
export async function runMetaSync(dry: boolean, jendela: { dailyDays?: number; windowDays?: number; skipRecentDays?: number } = {}): Promise<SyncOutcome> {
  try {
    const cfg = metaConfigFromEnv();
    const result = await buildInstagramPayload(cfg, jendela);
    const payload = toShadowPayload(cfg.igId, cfg.version, result);
    const { summary, warnings } = result;
    if (dry) {
      return { ok: true, dry, summary, warnings,
        contoh: { posts: payload.posts.slice(0, 3).map((p) => ({ ...p, caption: (p.caption ?? "").slice(0, 60) })), accounts: payload.accounts.slice(0, 7) } };
    }
    const secret = process.env.META_INGEST_SECRET, cron = process.env.CRON_SECRET;
    if (!secret || secret.length < 32 || secret === cron) return { ok: false, dry, error: "META_INGEST_SECRET belum dipasang dengan benar (min. 32 karakter, beda dari CRON_SECRET).", summary, warnings };
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const email = process.env.META_INGEST_EMAIL, password = process.env.META_INGEST_PASSWORD;
    if (!url || !anon || !email || !password) return { ok: false, dry, error: "Konfigurasi akun ingestion belum lengkap.", summary, warnings };
    const db = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const login = await db.auth.signInWithPassword({ email, password });
    if (login.error) return { ok: false, dry, error: "Login akun ingestion gagal.", summary, warnings };
    const { data, error } = await db.rpc("ingest_meta_instagram", { p_secret: secret, payload });
    if (error) return { ok: false, dry, error: `Simpan ke database gagal: ${error.message.slice(0, 200)}`, summary, warnings };
    // Salin ke tabel yang dibaca dashboard (menggantikan penarikan Metricool). Jika gagal, data shadow tetap tersimpan.
    const prom = await db.rpc("meta_promote_instagram", { p_secret: secret, payload });
    if (prom.error) return { ok: false, dry, error: `Salin ke tabel dashboard gagal: ${prom.error.message.slice(0, 200)}`, summary, warnings, ingest: data };
    return { ok: true, dry, summary, warnings, ingest: data, promote: prom.data };
  } catch (e) {
    return { ok: false, dry, error: (e as Error).message.slice(0, 300) };
  }
}
