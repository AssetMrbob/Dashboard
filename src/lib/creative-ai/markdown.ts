/** Parser Markdown kecil → AST. Tidak menghasilkan HTML: semua teks dirender React, jadi HTML/skrip dari AI tampil sebagai teks. */
export type Inline = { t: "text" | "b" | "i" | "code"; v: string } | { t: "link"; v: string; href: string };
export type ListItem = { c: Inline[]; sub: ListItem[]; ordered: boolean };
export type MdNode =
  | { k: "h"; level: 2 | 3 | 4; c: Inline[] } | { k: "p"; c: Inline[] } | { k: "quote"; c: Inline[] } | { k: "hr" } | { k: "code"; v: string }
  | { k: "list"; ordered: boolean; start: number; items: ListItem[] } | { k: "table"; head: Inline[][]; rows: Inline[][][] } | { k: "visual"; id: string };

/** Hanya halaman dashboard internal. URL luar, javascript:, //host, dan \\host ditolak. */
export function safeHref(href: string): string | null {
  const h = href.trim();
  return /^\/preview-dashboard\/[\w\-/]*(\?[\w\-=&%.]*)?$/.test(h) ? h : null;
}

const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+?\*\*)|(\[[^\]\n]{1,200}\]\([^)\s]{1,400}\))|((?<![\w*])\*[^*\s][^*\n]*?\*(?![\w*]))|((?<![\w_])_[^_\s][^_\n]*?_(?![\w_]))/g;
export function parseInline(s: string): Inline[] {
  const out: Inline[] = []; let at = 0;
  for (const m of s.matchAll(INLINE)) {
    if (m.index > at) out.push({ t: "text", v: s.slice(at, m.index) });
    const x = m[0];
    if (m[1]) out.push({ t: "code", v: x.slice(1, -1) });
    else if (m[2]) out.push({ t: "b", v: x.slice(2, -2) });
    else if (m[3]) { const p = x.match(/^\[([^\]]+)\]\(([^)]+)\)$/)!; const href = safeHref(p[2]); out.push(href ? { t: "link", v: p[1], href } : { t: "text", v: p[1] }); }
    else out.push({ t: "i", v: x.slice(1, -1) });
    at = m.index + x.length;
  }
  if (at < s.length) out.push({ t: "text", v: s.slice(at) });
  return out;
}

const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => parseInline(c.trim()));
const BULLET = /^(\s*)([-*•]|\d{1,3}[.)])\s+(.*)$/;
export function parseMarkdown(src: string): MdNode[] {
  const lines = src.replace(/\r/g, "").split("\n"), out: MdNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    const visual = l.trim().match(/^\[\[visual:([\w-]+)\]\]$/);
    if (visual) { out.push({ k: "visual", id: visual[1] }); i++; continue; }
    if (/^\s*```/.test(l)) { const body: string[] = []; i++; while (i < lines.length && !/^\s*```/.test(lines[i])) body.push(lines[i++]); i++; out.push({ k: "code", v: body.join("\n") }); continue; }
    const h = l.match(/^\s*(#{1,6})\s+(.*)$/);
    if (h) { out.push({ k: "h", level: Math.min(4, Math.max(2, h[1].length)) as 2 | 3 | 4, c: parseInline(h[2].replace(/\*\*/g, "")) }); i++; continue; }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { out.push({ k: "hr" }); i++; continue; }
    if (l.includes("|") && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1] ?? "")) {
      const head = cells(l), rows: Inline[][][] = []; i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(cells(lines[i++]));
      out.push({ k: "table", head, rows }); continue;
    }
    const b = l.match(BULLET);
    if (b) {
      const ordered = /\d/.test(b[2]), base = b[1].length, items: ListItem[] = [];
      while (i < lines.length) {
        const m = lines[i].match(BULLET);
        if (m) {
          const item: ListItem = { c: parseInline(m[3]), sub: [], ordered: /\d/.test(m[2]) };
          if (m[1].length > base + 1 && items.length) items[items.length - 1].sub.push(item);
          else if (item.ordered !== ordered) break; else items.push(item);
          i++;
        } else if (/^\s{2,}\S/.test(lines[i]) && items.length) { items[items.length - 1].c.push(...parseInline(" " + lines[i].trim())); i++; }
        else if (!lines[i].trim() && BULLET.test(lines[i + 1] ?? "")) i++;
        else break;
      }
      out.push({ k: "list", ordered, start: ordered ? parseInt(b[2], 10) : 1, items }); continue;
    }
    if (/^\s*>\s?/.test(l)) { const q: string[] = []; while (i < lines.length && /^\s*>\s?/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, "")); out.push({ k: "quote", c: parseInline(q.join(" ")) }); continue; }
    const p: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^\s*(#{1,6}\s|```|>)/.test(lines[i]) && !BULLET.test(lines[i]) && !/^\s*\[\[visual:/.test(lines[i]) && !(p.length && lines[i].includes("|") && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1] ?? ""))) p.push(lines[i++].trim());
    if (p.length) out.push({ k: "p", c: parseInline(p.join(" ")) }); else i++;
  }
  return out;
}
export const plainText = (s: string) => s.replace(/\n*\[\[visual:[^\]]*\]\]\n*/g, "\n\n").trim();

/** Kelompok riwayat menurut tanggal WIB. */
export function historyGroup(iso: string, now = new Date()): "Hari ini" | "Kemarin" | "7 hari terakhir" | "30 hari terakhir" | "Lebih lama" {
  const day = (d: Date) => Math.floor((d.getTime() + 7 * 3600_000) / 86400_000);
  const n = day(now) - day(new Date(iso));
  return n <= 0 ? "Hari ini" : n === 1 ? "Kemarin" : n <= 7 ? "7 hari terakhir" : n <= 30 ? "30 hari terakhir" : "Lebih lama";
}
