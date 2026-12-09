"use server";
import { createHash } from "node:crypto";
import { getMe } from "@/lib/auth";
import { graphGet, graphPaged, metaConfigFromEnv } from "@/lib/meta/graph";
import { runAudit, type AuditResult } from "@/lib/meta/capability-audit.mjs";
import { checkAccountMapping, postKeyFromPermalink, summarizeComparison, type MappingCheck, type PostCompareRow } from "@/lib/meta/compare";
import { runMetaSync, type SyncOutcome } from "@/lib/meta/run-sync";

/** Semua aksi: hanya Super Admin yang login. Hasil sudah dibersihkan; token/secret tidak pernah dikembalikan ke browser. */
async function superAdmin() {
  const me = await getMe();
  if (me.profile.role !== "super_admin") return null;
  return me;
}
const DENIED = { ok: false as const, error: "Hanya Super Admin." };
const msg = (e: unknown) => (e instanceof Error ? e.message : "Gagal").slice(0, 300);

export async function metaStatus() {
  const me = await superAdmin();
  if (!me) return DENIED;
  const env = ["META_APP_ID", "META_APP_SECRET", "META_ACCESS_TOKEN", "META_API_VERSION", "META_INSTAGRAM_ACCOUNT_ID", "META_AD_ACCOUNT_IDS", "META_BUSINESS_ID", "META_INGEST_EMAIL", "META_INGEST_PASSWORD", "META_INGEST_SECRET"]
    .map((k) => ({ nama: k, terpasang: Boolean(process.env[k]) }));
  const [acc, posts, runs] = await Promise.all([
    me.supabase.from("meta_ig_accounts").select("ig_id,username,in_scope,maps_to_social_platform"),
    me.supabase.from("meta_ig_posts").select("media_id", { count: "exact", head: true }),
    me.supabase.from("meta_ingest_runs").select("created_at,summary").order("created_at", { ascending: false }).limit(3),
  ]);
  return { ok: true as const, env, versi: process.env.META_API_VERSION ?? null, akun: (acc.data ?? []).map((a) => ({ ...a, ig_id: `${a.ig_id.slice(0, 4)}…${a.ig_id.slice(-3)}` })), jumlahPostShadow: posts.count ?? 0, runTerakhir: runs.data ?? [] };
}

export async function metaAudit(): Promise<{ ok: true; hasil: AuditResult } | { ok: false; error: string }> {
  if (!(await superAdmin())) return DENIED;
  try { return { ok: true, hasil: await runAudit(process.env as Record<string, string | undefined>) }; } catch (e) { return { ok: false, error: msg(e) }; }
}

export async function metaRegister(): Promise<{ ok: boolean; error?: string; cek?: MappingCheck; username?: string }> {
  const me = await superAdmin();
  if (!me) return DENIED;
  try {
    const cfg = metaConfigFromEnv();
    const profil = await graphGet<{ username?: string; followers_count?: number }>(cfg, cfg.igId, { fields: "username,followers_count" });
    const media = await graphPaged<{ permalink?: string }>(cfg, `${cfg.igId}/media`, { fields: "permalink", limit: 50 }, { maxPages: 2 });
    const metaKeys = media.map((m) => postKeyFromPermalink(m.permalink)).filter((k): k is string => k !== null);
    const [{ data: posts }, { data: daily }] = await Promise.all([
      me.supabase.from("social_posts").select("post_key").eq("platform", "instagram").limit(1000),
      me.supabase.from("social_daily").select("followers").eq("platform", "instagram").not("followers", "is", null).order("metric_date", { ascending: false }).limit(1),
    ]);
    const cek = checkAccountMapping(metaKeys, new Set((posts ?? []).map((p) => p.post_key as string)), profil.followers_count ?? null, (daily?.[0]?.followers as number | undefined) ?? null);
    if (!cek.ok) return { ok: false, error: `Akun Meta tidak cocok dengan Instagram Metricool: ${cek.reasons.join(" ")}`, cek, username: profil.username };
    const { error } = await me.supabase.rpc("meta_register_account", { p_ig_id: cfg.igId, p_username: profil.username ?? "" });
    if (error) return { ok: false, error: `Gagal mendaftar: ${error.message.slice(0, 200)}`, cek };
    return { ok: true, cek, username: profil.username };
  } catch (e) { return { ok: false, error: msg(e) }; }
}

export async function metaSync(dry: boolean): Promise<SyncOutcome | typeof DENIED> {
  if (!(await superAdmin())) return DENIED;
  return runMetaSync(dry);
}

export async function metaCompare() {
  const me = await superAdmin();
  if (!me) return DENIED;
  const [posts, daily] = await Promise.all([
    me.supabase.from("meta_vs_metricool_posts").select("*").order("published_at", { ascending: false }).limit(500),
    me.supabase.from("meta_vs_metricool_daily").select("*").order("metric_date", { ascending: false }).limit(30),
  ]);
  if (posts.error) return { ok: false as const, error: posts.error.message.slice(0, 200) };
  const rows = (posts.data ?? []) as PostCompareRow[];
  return { ok: true as const, ringkasan: summarizeComparison(rows), contohPost: rows.slice(0, 12), harian: daily.data ?? [] };
}

/** Samakan hash di database dengan META_INGEST_SECRET yang terpasang di server (secret tidak keluar dari server; hanya hash yang disimpan). */
export async function metaSyncSecretHash(): Promise<{ ok: boolean; error?: string; cocokSebelum?: boolean }> {
  const me = await superAdmin();
  if (!me) return DENIED;
  const secret = process.env.META_INGEST_SECRET;
  if (!secret || secret.length < 32 || secret === process.env.CRON_SECRET) return { ok: false, error: "META_INGEST_SECRET belum dipasang dengan benar (min. 32 karakter, beda dari CRON_SECRET)." };
  const hash = createHash("sha256").update(secret, "utf8").digest("hex");
  const { error } = await me.supabase.rpc("meta_set_ingest_hash", { p_hash: hash });
  return error ? { ok: false, error: error.message.slice(0, 200) } : { ok: true };
}
