"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ExternalLink } from "lucide-react";

/** Ubah link yang dikenal menjadi sematan (embed) atau gambar; selain itu pakai kartu ringkasan dari /api/link-preview. */
export function embedFor(href: string): { kind: "frame"; src: string; tall?: boolean } | { kind: "image"; src: string } | null {
  let u: URL; try { u = new URL(href); } catch { return null; }
  const h = u.hostname.replace(/^www\.|^m\./, "");
  const yt = h === "youtu.be" ? u.pathname.slice(1) : h.endsWith("youtube.com") ? (u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{6,})/)?.[1]) : null;
  if (yt && /^[\w-]{6,}$/.test(yt)) return { kind: "frame", src: `https://www.youtube.com/embed/${yt}` };
  const drive = h === "drive.google.com" ? (u.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] ?? u.searchParams.get("id")) : null;
  if (drive) return { kind: "frame", src: `https://drive.google.com/file/d/${drive}/preview`, tall: true };
  const doc = h === "docs.google.com" ? u.pathname.match(/^\/(document|spreadsheets|presentation)\/d\/([\w-]+)/) : null;
  if (doc) return { kind: "frame", src: `https://docs.google.com/${doc[1]}/d/${doc[2]}/preview`, tall: true };
  const ig = h === "instagram.com" ? u.pathname.match(/^\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/) : null;
  if (ig) return { kind: "frame", src: `https://www.instagram.com/${ig[1] === "reels" ? "reel" : ig[1]}/${ig[2]}/embed`, tall: true };
  const tt = h.endsWith("tiktok.com") ? u.pathname.match(/\/video\/(\d+)/)?.[1] : null;
  if (tt) return { kind: "frame", src: `https://www.tiktok.com/embed/v2/${tt}`, tall: true };
  if (/\.(png|jpe?g|gif|webp|avif)$/i.test(u.pathname) || h === "i.pinimg.com") return { kind: "image", src: href };
  return null;
}

type Summary = { url: string; host: string; title?: string | null; description?: string | null; image?: string | null; site?: string | null };
const cache = new Map<string, Promise<Summary>>();
function summary(href: string) {
  if (!cache.has(href)) cache.set(href, fetch(`/api/link-preview?url=${encodeURIComponent(href)}`).then((r) => r.json()).catch(() => ({ url: href, host: new URL(href).hostname })));
  return cache.get(href)!;
}

function Card({ href }: { href: string }) {
  const embed = embedFor(href);
  const [data, setData] = useState<Summary | null>(null);
  useEffect(() => { let live = true; if (!embed) void summary(href).then((d) => { if (live) setData(d); }); return () => { live = false; }; }, [href, embed]);
  let host = ""; try { host = new URL(href).hostname.replace(/^www\./, ""); } catch { /* biarkan kosong */ }
  return <>
    {embed?.kind === "frame" && <iframe src={embed.src} title={`Pratinjau ${host}`} loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" className={`block w-full border-0 bg-black ${embed.tall ? "h-[420px]" : "aspect-video"}`} />}
    {embed?.kind === "image" && /* eslint-disable-next-line @next/next/no-img-element */ <img src={embed.src} alt="" className="block max-h-[320px] w-full object-contain bg-black/20" />}
    {!embed && data?.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={data.image} alt="" className="block max-h-[180px] w-full object-cover" />}
    <div className="flex items-start gap-2 p-3">
      <div className="min-w-0 flex-1">
        {!embed && <p className="line-clamp-2 text-[13px] font-semibold">{data ? data.title || host : "Memuat pratinjau…"}</p>}
        {!embed && data?.description && <p className="mt-1 line-clamp-3 text-[12px] text-[var(--s3-muted)]">{data.description}</p>}
        <p className="mt-1 truncate text-[11px] text-[var(--s3-muted)]">{data?.site ? `${data.site} · ` : ""}{host}</p>
      </div>
      <a href={href} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[12px] font-semibold text-[var(--s3-action-text)] hover:bg-[var(--s3-soft)]">Buka <ExternalLink className="size-3.5" aria-hidden /></a>
    </div>
  </>;
}

/**
 * Pratinjau saat link disorot (seperti Notion), untuk semua <a href="http…"> di dalam elemen ber-atribut data-link-preview.
 * Ctrl/Cmd+klik pada link di editor membuka tab baru.
 */
export function LinkPreviewLayer() {
  const [state, setState] = useState<{ href: string; x: number; y: number; above: boolean } | null>(null);
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const linkOf = (t: EventTarget | null) => { const a = (t as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null; return a && a.closest("[data-link-preview]") && /^https?:/i.test(a.href) ? a : null; };
    const over = (e: MouseEvent) => {
      if ((e.target as Element)?.closest?.("[data-link-preview-card]")) { if (hide.current) clearTimeout(hide.current); return; }
      const a = linkOf(e.target); if (!a) return;
      if (hide.current) clearTimeout(hide.current); if (show.current) clearTimeout(show.current);
      show.current = setTimeout(() => { const r = a.getBoundingClientRect(); const above = r.bottom + 440 > window.innerHeight && r.top > 440; setState({ href: a.href, x: Math.min(Math.max(8, r.left), window.innerWidth - 388), y: above ? r.top - 6 : r.bottom + 6, above }); }, 350);
    };
    const out = (e: MouseEvent) => {
      const leaving = linkOf(e.target) || (e.target as Element)?.closest?.("[data-link-preview-card]"); if (!leaving) return;
      if (show.current) clearTimeout(show.current);
      if (hide.current) clearTimeout(hide.current); hide.current = setTimeout(() => setState(null), 300);
    };
    const click = (e: MouseEvent) => { const a = linkOf(e.target); if (a && (e.metaKey || e.ctrlKey) && a.closest("[contenteditable=true]")) { e.preventDefault(); window.open(a.href, "_blank", "noopener"); } };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setState(null); };
    const close = () => setState(null);
    document.addEventListener("mouseover", over); document.addEventListener("mouseout", out); document.addEventListener("click", click, true); document.addEventListener("keydown", esc); window.addEventListener("scroll", close, true);
    return () => { document.removeEventListener("mouseover", over); document.removeEventListener("mouseout", out); document.removeEventListener("click", click, true); document.removeEventListener("keydown", esc); window.removeEventListener("scroll", close, true); };
  }, []);
  if (!state || typeof document === "undefined") return null;
  return createPortal(<div data-link-preview-card role="dialog" aria-label="Pratinjau link" style={{ left: state.x, top: state.y, transform: state.above ? "translateY(-100%)" : undefined }}
    className="fixed z-[70] w-[380px] max-w-[calc(100vw-16px)] overflow-hidden rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] text-[var(--s3-text)] shadow-[0_18px_40px_-16px_rgb(0_0_0/0.5)]">
    <Card key={state.href} href={state.href} /></div>, document.body);
}

const URL_RE = /(https?:\/\/[^\s<>"')\]]+[^\s<>"')\].,;:!?])/g;
/** Teks biasa dengan link yang bisa diklik. */
export function Linkified({ text }: { text: string }) {
  const parts = text.split(URL_RE);
  return <>{parts.map((p, i) => i % 2 ? <a key={i} href={p} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="break-all underline decoration-[var(--s3-muted)] underline-offset-2 hover:decoration-[var(--s3-text)]">{p}</a> : <span key={i}>{p}</span>)}</>;
}
export const URL_PATTERN = URL_RE;
