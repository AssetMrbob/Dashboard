import { NextResponse } from "next/server";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { createClient } from "@/lib/supabase/server";
import { isCanvaEmbed, nasOrCanvaEmbedUrl } from "@/lib/qc";

export const dynamic = "force-dynamic";

/** Alamat yang tidak boleh diambil server (jaringan internal/metadata cloud). */
function privateIp(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80")) return true;
    const m = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/); return m ? privateIp(m[1]) : false;
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

async function safeUrl(raw: string): Promise<URL | null> {
  let u: URL; try { u = new URL(raw); } catch { return null; }
  if (!["http:", "https:"].includes(u.protocol) || u.username || u.password) return null;
  if (u.port && !["80", "443"].includes(u.port)) return null;
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return null;
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => []);
  if (!addrs.length || addrs.some((a) => privateIp(a.address))) return null;
  return u;
}

const pick = (html: string, re: RegExp) => { const m = html.match(re); return m ? m[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim() : null; };
const meta = (html: string, key: string) => pick(html, new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']*)["']`, "i")) ?? pick(html, new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${key}["']`, "i"));

async function canvaRatio(design: URL): Promise<number | null> {
  try {
    const r = await fetch(`https://www.canva.com/_oembed?url=${encodeURIComponent(design.origin + design.pathname)}`, { signal: AbortSignal.timeout(5000) });
    const html = String(((await r.json()) as { html?: string }).html ?? "");
    const w = Number(html.match(/\bwidth="(\d+)"/)?.[1]), h = Number(html.match(/\bheight="(\d+)"/)?.[1]);
    return w > 0 && h > 0 ? w / h : null;
  } catch { return null; }
}

/** Ringkasan link (judul, deskripsi, gambar) untuk kartu preview. Hanya untuk pengguna yang masuk. */
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk kembali" }, { status: 401 });
  const raw = new URL(request.url).searchParams.get("url") ?? "";
  if (raw.length > 2000) return NextResponse.json({ error: "Link terlalu panjang" }, { status: 400 });
  let target = await safeUrl(raw);
  if (!target) return NextResponse.json({ error: "Link tidak bisa dipratinjau" }, { status: 400 });
  try {
    let res: Response | null = null;
    for (let hop = 0; hop < 4; hop++) {
      res = await fetch(target, { redirect: "manual", signal: AbortSignal.timeout(5000), headers: { "user-agent": "Mozilla/5.0 (compatible; CreativeDashboardBot/1.0; +link-preview)", accept: "text/html,*/*;q=0.5" } });
      const loc = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && loc) { const next = await safeUrl(new URL(loc, target).toString()); if (!next) return NextResponse.json({ error: "Link tidak bisa dipratinjau" }, { status: 400 }); target = next; continue; }
      break;
    }
    if (!res) throw new Error("no response");
    // Rasio desain Canva dari oEmbed resmi: dipakai halaman QC supaya letak titik sama di semua layar.
    const ratio = new URL(request.url).searchParams.has("rasio") && isCanvaEmbed(nasOrCanvaEmbedUrl(target.toString())) ? await canvaRatio(target) : undefined;
    const type = res.headers.get("content-type") ?? "";
    if (type.startsWith("image/")) return NextResponse.json({ url: target.toString(), host: target.hostname, image: target.toString() }, { headers: { "cache-control": "private, max-age=3600" } });
    if (!type.includes("html")) return NextResponse.json({ url: target.toString(), host: target.hostname, title: null, ratio }, { headers: { "cache-control": "private, max-age=3600" } });
    const reader = res.body?.getReader(); let html = ""; const dec = new TextDecoder();
    while (reader && html.length < 400_000) { const { done, value } = await reader.read(); if (done) break; html += dec.decode(value, { stream: true }); if (/<\/head>/i.test(html)) break; }
    reader?.cancel().catch(() => {});
    const img = meta(html, "og:image") ?? meta(html, "twitter:image");
    let image: string | null = null; try { image = img ? new URL(img, target).toString() : null; } catch { image = null; }
    if (image && !image.startsWith("https://")) image = null;
    return NextResponse.json({
      url: target.toString(), host: target.hostname,
      title: meta(html, "og:title") ?? meta(html, "twitter:title") ?? pick(html, /<title[^>]*>([^<]*)<\/title>/i),
      description: meta(html, "og:description") ?? meta(html, "description"),
      image, site: meta(html, "og:site_name"), ratio,
    }, { headers: { "cache-control": "private, max-age=3600" } });
  } catch {
    return NextResponse.json({ url: target.toString(), host: target.hostname, title: null }, { headers: { "cache-control": "private, max-age=600" } });
  }
}
