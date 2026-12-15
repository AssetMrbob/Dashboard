"use client";

import * as React from "react";
import Link from "next/link";
import { parseMarkdown, type Inline, type ListItem } from "@/lib/creative-ai/markdown";
import type { Block } from "@/lib/creative-ai/types";
import { AiBlock } from "./blocks";

function Text({ c }: { c: Inline[] }) {
  return <>{c.map((x, i) => x.t === "b" ? <strong key={i} className="font-semibold">{x.v}</strong> : x.t === "i" ? <em key={i}>{x.v}</em> : x.t === "code" ? <code key={i}>{x.v}</code>
    : x.t === "link" ? <Link key={i} href={x.href} prefetch={false} className="s3-focus rounded font-medium text-[var(--s3-action-text)] underline underline-offset-2">{x.v}</Link> : <React.Fragment key={i}>{x.v}</React.Fragment>)}</>;
}
function Items({ items }: { items: ListItem[] }) {
  return <>{items.map((it, i) => { const Sub = it.sub[0]?.ordered ? "ol" : "ul"; return <li key={i}><Text c={it.c} />{it.sub.length > 0 && <Sub><Items items={it.sub} /></Sub>}</li>; })}</>;
}

/** Render AST sebagai elemen React. Tidak memakai dangerouslySetInnerHTML. */
export const Markdown = React.memo(function Markdown({ source, blocks }: { source: string; blocks: Block[] }) {
  const nodes = React.useMemo(() => parseMarkdown(source), [source]);
  return <div className="cai-md">{nodes.map((n, i) => {
    switch (n.k) {
      case "h": { const H = (n.level === 2 ? "h3" : n.level === 3 ? "h4" : "h5") as "h3"; return <H key={i}><Text c={n.c} /></H>; }
      case "p": return <p key={i}><Text c={n.c} /></p>;
      case "quote": return <blockquote key={i}><Text c={n.c} /></blockquote>;
      case "hr": return <hr key={i} className="border-[var(--s3-border)]" />;
      case "code": return <pre key={i} tabIndex={0}><code>{n.v}</code></pre>;
      case "list": return n.ordered ? <ol key={i} start={n.start}><Items items={n.items} /></ol> : <ul key={i}><Items items={n.items} /></ul>;
      case "table": return <div key={i} className="cai-table" tabIndex={0} role="region" aria-label="Tabel"><table><thead><tr>{n.head.map((c, j) => <th key={j} scope="col"><Text c={c} /></th>)}</tr></thead><tbody>{n.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}><Text c={c} /></td>)}</tr>)}</tbody></table></div>;
      case "visual": { const b = blocks.find((x) => x.id === n.id); return b ? <AiBlock key={i} block={b} /> : null; }
    }
  })}</div>;
});
