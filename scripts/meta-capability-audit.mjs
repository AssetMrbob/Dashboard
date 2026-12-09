#!/usr/bin/env node
// Audit kapabilitas Meta Graph API: READ-ONLY (hanya GET), tidak menulis ke database, tidak mencetak token/secret.
// Pakai: META_ACCESS_TOKEN=... META_API_VERSION=v25.0 META_INSTAGRAM_ACCOUNT_ID=... [META_AD_ACCOUNT_IDS=act_1,act_2]
//        [META_BUSINESS_ID=...] [META_APP_ID=... META_APP_SECRET=...] node scripts/meta-capability-audit.mjs [--out=dir]
//        [--discovery=username] [--hashtag=kata]   (dua terakhir opt-in: hashtag memakai kuota 30 hashtag unik/7 hari)
import { writeFileSync, mkdirSync } from "node:fs";

const BASE = "https://graph.facebook.com";
const clip = (s, n = 160) => String(s ?? "").slice(0, n);

export function scrub(text, secrets) {
  let t = String(text);
  for (const s of secrets) if (s && s.length > 6) t = t.split(s).join("[disembunyikan]");
  return t.replace(/(access_token|appsecret_proof|input_token)=[^&\s"]+/gi, "$1=[disembunyikan]");
}

export async function probe(ctx, name, path, params = {}, { scope = "-", permission = "-" } = {}) {
  const u = new URL(`${BASE}/${ctx.version}/${path}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
  const row = { endpoint: name, path: path.replace(/\d{6,}/g, "<id>"), params: Object.keys(params).join(","), scope, permission, status: "?", detail: "" };
  try {
    const res = await ctx.fetch(u, { headers: { Authorization: `Bearer ${ctx.token}` }, signal: AbortSignal.timeout(20000) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      row.status = "TIDAK TERSEDIA";
      row.detail = scrub(`HTTP ${res.status} code=${body?.error?.code ?? "-"} sub=${body?.error?.error_subcode ?? "-"} ${clip(body?.error?.message)}`, ctx.secrets);
    } else {
      const data = body.data;
      const empty = Array.isArray(data) ? data.length === 0 : body && Object.keys(body).length === 0;
      row.status = empty ? "KOSONG (tersedia, tanpa data)" : "TERSEDIA";
      row.detail = Array.isArray(data) ? `${data.length} item` : `field: ${Object.keys(body).slice(0, 12).join(",")}`;
      if (Array.isArray(data) && data[0]?.name) row.detail += `; metrik: ${data.map((d) => d.name).join(",")}`;
    }
  } catch (e) { row.status = "GAGAL JARINGAN"; row.detail = scrub(e.message, ctx.secrets); }
  ctx.rows.push(row);
  return row;
}

export async function runAudit(env, opts = {}, fetchImpl = fetch) {
  const token = env.META_ACCESS_TOKEN, version = env.META_API_VERSION, ig = env.META_INSTAGRAM_ACCOUNT_ID;
  if (!token || !version || !ig) throw new Error("META_ACCESS_TOKEN, META_API_VERSION, META_INSTAGRAM_ACCOUNT_ID wajib diisi");
  const ctx = { token, version: version.startsWith("v") ? version : `v${version}`, fetch: fetchImpl, rows: [], secrets: [token, env.META_APP_SECRET] };
  const P = (...a) => probe(ctx, ...a);

  if (env.META_APP_ID && env.META_APP_SECRET) {
    const u = new URL(`${BASE}/debug_token`); u.searchParams.set("input_token", token);
    try {
      const r = await fetchImpl(u, { headers: { Authorization: `Bearer ${env.META_APP_ID}|${env.META_APP_SECRET}` } });
      const d = (await r.json())?.data ?? {};
      ctx.rows.push({ endpoint: "debug_token", path: "debug_token", params: "-", scope: "token", permission: "app token", status: d.is_valid ? "TERSEDIA" : "TIDAK VALID",
        detail: `type=${d.type} valid=${d.is_valid} expires=${d.expires_at ? new Date(d.expires_at * 1000).toISOString().slice(0, 10) : "-"} scopes=${(d.scopes ?? []).join(",")}` });
    } catch (e) { ctx.rows.push({ endpoint: "debug_token", path: "debug_token", params: "-", scope: "token", permission: "-", status: "GAGAL JARINGAN", detail: scrub(e.message, ctx.secrets) }); }
  }

  const igScope = `IG ${ig.slice(0, 4)}…`;
  await P("IG profil", ig, { fields: "username,followers_count,follows_count,media_count" }, { scope: igScope, permission: "instagram_basic" });
  const media = await (async () => {
    try {
      const u = new URL(`${BASE}/${ctx.version}/${ig}/media`); u.searchParams.set("fields", "id,media_product_type,timestamp,permalink"); u.searchParams.set("limit", "25");
      return ((await (await fetchImpl(u, { headers: { Authorization: `Bearer ${token}` } })).json()).data) ?? [];
    } catch { return []; }
  })();
  await P("IG media list", `${ig}/media`, { fields: "id,media_product_type,timestamp,permalink,media_type,like_count,comments_count", limit: 5 }, { scope: igScope, permission: "instagram_basic" });
  const reel = media.find((m) => m.media_product_type === "REELS"), feed = media.find((m) => m.media_product_type === "FEED");
  const mediaMetrics = ["views", "reach", "likes", "comments", "shares", "saved", "total_interactions", "ig_reels_avg_watch_time", "ig_reels_video_view_total_time", "reels_skip_rate", "follows", "profile_visits"];
  for (const [label, m] of [["Reel", reel], ["Feed", feed]]) {
    if (!m) { ctx.rows.push({ endpoint: `Media insights ${label}`, path: "<media>/insights", params: "-", scope: igScope, permission: "instagram_manage_insights", status: "BELUM DIUJI", detail: `tidak ada ${label} di 25 media terakhir` }); continue; }
    for (const metric of mediaMetrics) await P(`Media insights ${label}: ${metric}`, `${m.id}/insights`, { metric }, { scope: igScope, permission: "instagram_manage_insights" });
  }
  await P("Media field video duration", reel?.id ?? ig, reel ? { fields: "media_type,media_product_type,video_duration" } : { fields: "id" }, { scope: igScope, permission: "instagram_basic" });
  for (const metric of ["views", "reach", "accounts_engaged", "total_interactions", "follows_and_unfollows", "reposts"])
    await P(`Akun insights: ${metric}`, `${ig}/insights`, { metric, period: "day", metric_type: "total_value", ...(metric === "follows_and_unfollows" ? { breakdown: "follow_type" } : {}) }, { scope: igScope, permission: "instagram_manage_insights" });
  await P("Akun insights: follower_count (deret harian)", `${ig}/insights`, { metric: "follower_count", period: "day" }, { scope: igScope, permission: "instagram_manage_insights" });
  await P("Audiens: follower_demographics age,gender", `${ig}/insights`, { metric: "follower_demographics", period: "lifetime", metric_type: "total_value", breakdown: "age,gender" }, { scope: igScope, permission: "instagram_manage_insights" });
  await P("Audiens: follower_demographics country", `${ig}/insights`, { metric: "follower_demographics", period: "lifetime", metric_type: "total_value", breakdown: "country" }, { scope: igScope, permission: "instagram_manage_insights" });
  await P("Stories (aktif 24 jam)", `${ig}/stories`, { fields: "id,timestamp" }, { scope: igScope, permission: "instagram_basic" });
  if (env.META_BUSINESS_ID) {
    await P("Akun IG milik Business", `${env.META_BUSINESS_ID}/owned_instagram_accounts`, { fields: "id,username", limit: 25 }, { scope: "Business", permission: "business_management" });
    await P("Akun IG klien Business", `${env.META_BUSINESS_ID}/client_instagram_accounts`, { fields: "id,username", limit: 25 }, { scope: "Business", permission: "business_management" });
  }
  for (const act of (env.META_AD_ACCOUNT_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean)) {
    const id = act.startsWith("act_") ? act : `act_${act}`;
    await P("Meta Ads insights", `${id}/insights`, { fields: "spend,impressions,reach,clicks", date_preset: "last_7d" }, { scope: `Ads ${id.slice(0, 8)}…`, permission: "ads_read" });
  }
  if (opts.discovery) await P("Business Discovery", ig, { fields: `business_discovery.username(${opts.discovery}){followers_count,media_count,media.limit(3){view_count,like_count,comments_count}}` }, { scope: "kompetitor (opt-in)", permission: "instagram_basic" });
  else ctx.rows.push({ endpoint: "Business Discovery", path: "<ig>?fields=business_discovery", params: "-", scope: "kompetitor", permission: "instagram_basic", status: "BELUM DIUJI", detail: "jalankan dengan --discovery=<username>" });
  if (opts.hashtag) {
    const h = await P("Hashtag Search (memakai kuota 30/7 hari)", "ig_hashtag_search", { user_id: ig, q: opts.hashtag }, { scope: "hashtag (opt-in)", permission: "instagram_basic" });
    void h;
  } else ctx.rows.push({ endpoint: "Hashtag Search", path: "ig_hashtag_search", params: "-", scope: "hashtag", permission: "instagram_basic", status: "BELUM DIUJI", detail: "jalankan dengan --hashtag=<kata>; memakai kuota 30 hashtag unik per 7 hari" });
  return { version: ctx.version, generated_at: new Date().toISOString(), rows: ctx.rows };
}

export function toMarkdown(r) {
  const esc = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
  return `# Capability matrix Meta (${r.version}) — ${r.generated_at}\n\n| Endpoint | Path | Parameter | Scope akun | Izin | Hasil uji nyata | Detail/batas |\n|---|---|---|---|---|---|---|\n` +
    r.rows.map((x) => `| ${esc(x.endpoint)} | ${esc(x.path)} | ${esc(x.params)} | ${esc(x.scope)} | ${esc(x.permission)} | ${esc(x.status)} | ${esc(x.detail)} |`).join("\n") + "\n";
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
  runAudit(process.env, { discovery: arg("discovery"), hashtag: arg("hashtag") }).then((r) => {
    const dir = arg("out") ?? "meta-audit"; mkdirSync(dir, { recursive: true });
    writeFileSync(`${dir}/capability-matrix.json`, JSON.stringify(r, null, 2)); writeFileSync(`${dir}/capability-matrix.md`, toMarkdown(r));
    console.log(`Selesai: ${r.rows.length} pengujian → ${dir}/capability-matrix.md (token tidak ditulis)`);
  }).catch((e) => { console.error(scrub(e.message, [process.env.META_ACCESS_TOKEN, process.env.META_APP_SECRET])); process.exit(1); });
}
