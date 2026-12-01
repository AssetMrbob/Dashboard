"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, Check, Copy, MessageSquare } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { Button } from "@/components/ui/button";
import { blocksToText } from "@/lib/block-text";
import { CONTENT_LABEL, FORMAT_LABEL, PLATFORM_LABEL, PRODUCTION_LABEL, SCRIPT_LABEL, THUMB_LABEL, isHttpUrl, type ContentItem } from "@/lib/content";
import type { Profile } from "@/lib/types";

const BlockEditor = dynamic(() => import("@/components/block-editor"), { ssr: false, loading: () => <div className="h-64" /> });
type Reply = { id: string; author: string; authorId: string; text: string; at: string };
type Comment = { id: string; blockId: string; quote: string; start?: number; author: string; authorId: string; text: string; at: string; resolved: boolean; replies: Reply[] };
type Anchor = { blockId: string; quote: string; start?: number };

function rangeForQuote(block: HTMLElement, quote: string, start?: number): Range | null {
  const content = block.querySelector(".bn-inline-content") ?? block;
  const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  const full = nodes.map((node) => node.data).join("");
  const from = start !== undefined && full.slice(start, start + quote.length) === quote ? start : full.indexOf(quote);
  if (from < 0) return null;
  const locate = (offset: number) => {
    let cursor = 0;
    for (const node of nodes) {
      if (offset <= cursor + node.data.length) return { node, offset: offset - cursor };
      cursor += node.data.length;
    }
    return null;
  };
  const a = locate(from), b = locate(from + quote.length);
  if (!a || !b) return null;
  const range = document.createRange();
  range.setStart(a.node, a.offset); range.setEnd(b.node, b.offset);
  return range;
}

export function ScriptDocumentPreview({ me, teamSlug, item, people = [], theme, fixture = false }: { me: Profile; teamSlug?: string; item: ContentItem; people?: Profile[]; theme: "light" | "dark"; fixture?: boolean }) {
  const canEdit = fixture || me.role === "super_admin" || me.role === "leader" || item.created_by === me.id || item.pic_id === me.id;
  const base = `phase09e:${me.id}:${item.id}`;
  const [ready, setReady] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [blocks, setBlocks] = useState<unknown[]>(Array.isArray(item.content) ? item.content : []);
  const [comments, setComments] = useState<Comment[]>([]);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [selectedBlock, setSelectedBlock] = useState("");
  const [commentText, setCommentText] = useState("");
  const [reply, setReply] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const [saveState, setSaveState] = useState("Data asli · baca saja");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingDraft = useRef<{ title: string; blocks: unknown[] } | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const documentRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [positions, setPositions] = useState<Record<string, number>>({});
  const [railHeight, setRailHeight] = useState(0);
  const [composerOpen, setComposerOpen] = useState(false);
  const person = (id: string | null) => id ? people.find((p) => p.id === id)?.nickname ?? (id === me.id ? me.nickname : "—") : "—";
  const date = (value: string | null) => value ? new Date(value).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }) + " WIB" : "—";

  useEffect(() => {
    try {
      const draft = localStorage.getItem(`${base}:draft`);
      const savedComments = localStorage.getItem(`${base}:comments`);
      if (draft && canEdit) {
        const parsed = JSON.parse(draft) as { title?: string; blocks?: unknown[] };
        if (typeof parsed.title === "string") setTitle(parsed.title);
        if (Array.isArray(parsed.blocks)) { setBlocks(parsed.blocks); setEditorKey(1); }
        setSaveState("Draft lokal dipulihkan");
      }
      if (savedComments) { const parsed = JSON.parse(savedComments); if (Array.isArray(parsed)) setComments(parsed); }
      else if (fixture && item.id === "fixture-ig-reels") setComments([{ id: "fixture-review", blockId: "fixture-ig-reels-opening", quote: "Masih takut salah ngomong Inggris? Coba tiga langkah ini di kelas.", author: "Nadia", authorId: "fixture-nadia", text: "Hook sudah kuat. Tolong sebutkan bahwa tips ini cocok untuk pemula agar pesannya lebih jelas.", at: "2026-12-01T10:15:00+07:00", resolved: false, replies: [{ id: "fixture-reply", author: "Ayu", authorId: "fixture-ayu", text: "Siap, saya revisi kalimat pembuka sebelum produksi.", at: "2026-12-01T10:30:00+07:00" }] }]);
    } catch { setSaveState("Draft lokal tidak dapat dibaca"); }
    setReady(true);
  }, [base, canEdit, fixture, item.id]);

  const saveDraft = useCallback((nextTitle: string, nextBlocks: unknown[]) => {
    if (!canEdit) return;
    setSaveState("Menyimpan draft lokal…");
    pendingDraft.current = { title: nextTitle, blocks: nextBlocks };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      try { localStorage.setItem(`${base}:draft`, JSON.stringify(pendingDraft.current)); pendingDraft.current = null; setSaveState("Draft tersimpan di browser ini"); }
      catch { setSaveState("Gagal menyimpan draft lokal"); }
    }, 900);
  }, [base, canEdit]);
  const editorReady = useCallback((next: unknown[]) => {
    setBlocks(next);
    if (canEdit && item.id.startsWith("local:")) saveDraft(title, next);
  }, [canEdit, item.id, saveDraft, title]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    if (pendingDraft.current) {
      try { localStorage.setItem(`${base}:draft`, JSON.stringify(pendingDraft.current)); } catch { /* local-only draft cannot be recovered */ }
    }
  }, [base]);
  const persistComments = (next: Comment[]) => { setComments(next); try { localStorage.setItem(`${base}:comments`, JSON.stringify(next)); } catch { /* status lokal tetap terlihat */ } };
  const blockOptions = useMemo(() => blocks.flatMap((raw, index) => {
    if (!raw || typeof raw !== "object") return [];
    const b = raw as { id?: string; content?: unknown };
    if (!b.id) return [];
    const preview = blocksToText([b]).slice(0, 70) || `Blok ${index + 1}`;
    return [{ id: b.id, label: preview }];
  }), [blocks]);
  const activeAnchor = useMemo(() => anchor ?? (selectedBlock ? { blockId: selectedBlock, quote: blockOptions.find((b) => b.id === selectedBlock)?.label ?? "" } : null), [anchor, blockOptions, selectedBlock]);
  useEffect(() => {
    const root = documentRef.current;
    if (!root || !ready) return;
    const registry = typeof CSS !== "undefined" && "highlights" in CSS ? CSS.highlights as unknown as Map<string, Highlight> : null;
    let frame = 0;
    const update = () => {
      const rootTop = root.getBoundingClientRect().top;
      const ranges: Range[] = [];
      const entries = [
        ...(composerOpen && activeAnchor ? [{ id: "composer", blockId: activeAnchor.blockId, quote: activeAnchor.quote, start: activeAnchor.start }] : []),
        ...comments,
      ].map((entry) => {
        const block = root.querySelector<HTMLElement>(`[data-id="${CSS.escape(entry.blockId)}"]`);
        const range = block ? rangeForQuote(block, entry.quote, entry.start) : null;
        if (range && entry.id !== "composer") ranges.push(range);
        return { id: entry.id, top: Math.max(0, (range?.getBoundingClientRect().top ?? block?.getBoundingClientRect().top ?? rootTop) - rootTop) };
      }).sort((a, b) => a.top - b.top);
      if (registry && typeof Highlight !== "undefined") registry.set("script-comment", new Highlight(...ranges));
      root.querySelectorAll("[data-script-commented]").forEach((node) => node.removeAttribute("data-script-commented"));
      if (!registry) comments.forEach((comment) => root.querySelector<HTMLElement>(`[data-id="${CSS.escape(comment.blockId)}"]`)?.setAttribute("data-script-commented", "true"));
      let bottom = 0;
      const next: Record<string, number> = {};
      for (const entry of entries) {
        const top = Math.max(entry.top, bottom ? bottom + 12 : 0);
        next[entry.id] = top;
        bottom = top + (cardRefs.current[entry.id]?.offsetHeight ?? 150);
      }
      setPositions((previous) => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
      setRailHeight((previous) => previous === bottom ? previous : bottom);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(root);
    Object.values(cardRefs.current).forEach((card) => { if (card) observer.observe(card); });
    window.addEventListener("resize", schedule);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener("resize", schedule); registry?.delete("script-comment"); };
  }, [activeAnchor, blocks, comments, composerOpen, ready]);
  const addComment = () => {
    if (!activeAnchor || !commentText.trim()) return;
    const next: Comment = { id: crypto.randomUUID(), blockId: activeAnchor.blockId, quote: activeAnchor.quote, start: activeAnchor.start, author: me.nickname, authorId: me.id, text: commentText.trim(), at: new Date().toISOString(), resolved: false, replies: [] };
    persistComments([next, ...comments]); setCommentText(""); setAnchor(null); setComposerOpen(false);
  };
  const addReply = (id: string) => {
    const text = reply[id]?.trim(); if (!text) return;
    persistComments(comments.map((c) => c.id === id ? { ...c, replies: [...c.replies, { id: crypto.randomUUID(), author: me.nickname, authorId: me.id, text, at: new Date().toISOString() }] } : c));
    setReply((prev) => ({ ...prev, [id]: "" }));
  };
  const copy = async () => { try { await navigator.clipboard.writeText(`${title}\n\n${blocksToText(blocks)}`); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); } };
  const back = `/preview-dashboard/scripts-v3${fixture ? `?mode=fixture${theme === "dark" ? "&tema=gelap" : ""}` : theme === "dark" ? "?tema=gelap" : ""}`;
  const metadata: [string, string][] = [
    ["Platform", PLATFORM_LABEL[item.platform] ?? item.platform],
    ["Format", item.format ? FORMAT_LABEL[item.format] : "—"],
    ["Status naskah", SCRIPT_LABEL[item.script_status]],
    ["Produksi", item.production_status ? PRODUCTION_LABEL[item.production_status] : "—"],
    ["Thumbnail", item.thumbnail_status ? THUMB_LABEL[item.thumbnail_status] : "—"],
    ["Konten", item.content_status ? CONTENT_LABEL[item.content_status] : "—"],
    ["Pillar", item.pillar || "—"],
    ["PIC", person(item.pic_id)],
    ["Pembuat", person(item.created_by)],
    ["Tim", fixture ? "Sosmed (contoh)" : item.team_id || "—"],
    ["Jadwal publish", date(item.publish_at)],
    ["Revisi", String(item.revision_count)],
    ["Sumber", item.source || "—"],
    ["Template", item.template || "—"],
    ["Talent", item.talent || "—"],
    ["Referensi", item.reference || "—"],
    ["Aset", item.assets || "—"],
    ["Ide", item.is_idea ? "Ya" : "Tidak"],
    ["Dibuat", date(item.created_at)],
    ["Diperbarui", date(item.updated_at)],
  ];
  const fixtureHref = `/preview-dashboard/scripts-v3/fixture-ig-reels?mode=fixture${theme === "dark" ? "&tema=gelap" : ""}`;
  return <AppShell role={me.role} teamSlug={teamSlug} activeHref="/naskah" initialTheme={theme}>
    <PageHeader title="Script Editor" indicator={<PreviewIndicator>{fixture ? "DATA CONTOH · KOMENTAR LOKAL" : "PRATINJAU · KOMENTAR LOKAL"}</PreviewIndicator>} />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link href={back} className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--s3-action-text)]"><ArrowLeft className="size-4" /> Semua scripts</Link>
      <div className="flex flex-wrap gap-2">
        {!fixture && <Button size="sm" variant="secondary" asChild><Link href={fixtureHref}>Data Contoh</Link></Button>}
        <Button size="sm" variant="secondary" onClick={() => setComposerOpen(true)}><MessageSquare className="size-4" /> Comment</Button>
        <Button size="sm" variant="secondary" onClick={copy}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "Disalin" : "Salin seluruh isi"}</Button>
      </div>
    </div>
    <div className={`script-document grid min-w-0 gap-0 ${comments.length || composerOpen ? "xl:grid-cols-[minmax(0,1fr)_320px]" : "grid-cols-1"}`}>
      <article ref={documentRef} className="script-document-canvas min-h-[calc(100dvh-150px)] min-w-0 bg-[var(--s3-card)] px-5 py-8 sm:px-10 lg:px-16">
        <input aria-label="Judul naskah" value={title} readOnly={!canEdit} onChange={(event) => { setTitle(event.target.value); saveDraft(event.target.value, blocks); }}
          className="w-full bg-transparent text-[30px] font-bold tracking-tight text-[var(--s3-text)] outline-none placeholder:text-[var(--s3-muted)] sm:text-[36px]" placeholder="Tanpa judul" />
        <dl className="mt-5 grid gap-x-6 gap-y-2 border-b border-[var(--s3-border)] pb-6 text-[12px] sm:grid-cols-2 2xl:grid-cols-3">
          {metadata.map(([label, value]) => <div key={label} className="grid min-w-0 grid-cols-[104px_minmax(0,1fr)] gap-2">
            <dt className="font-medium text-[var(--s3-muted)]">{label}</dt><dd className="m-0 min-w-0 break-words font-medium text-[var(--s3-text)]">{value}</dd>
          </div>)}
          <div className="grid min-w-0 grid-cols-[104px_minmax(0,1fr)] gap-2"><dt className="font-medium text-[var(--s3-muted)]">Link postingan</dt><dd className="m-0 min-w-0 break-all font-medium">{item.post_url && isHttpUrl(item.post_url) ? <a href={item.post_url} target="_blank" rel="noreferrer" className="text-[var(--s3-action-text)]">{item.post_url}</a> : "—"}</dd></div>
          <div className="grid min-w-0 grid-cols-[104px_minmax(0,1fr)] gap-2"><dt className="font-medium text-[var(--s3-muted)]">Thumbnail URL</dt><dd className="m-0 min-w-0 break-all font-medium text-[var(--s3-text)]">{item.thumbnail_url || "—"}</dd></div>
        </dl>
        <p className="mt-3 text-[12px] text-[var(--s3-muted)]">{saveState} · Ketik / untuk perintah. Pilih teks untuk memberi komentar.</p>
        <div className="mt-7">{ready && <BlockEditor key={editorKey} initial={blocks} userId={me.id} editable={canEdit} allowUpload={false} useSpvTheme
          onSelection={setAnchor} onComment={(selected) => { if (selected) { setAnchor(selected); setSelectedBlock(""); setComposerOpen(true); } }}
          onReady={editorReady} onChange={(next) => { setBlocks(next); saveDraft(title, next); }} />}</div>
      </article>
      {(comments.length > 0 || composerOpen) && <aside className="script-comments-rail relative min-w-0 border-l border-[var(--s3-border)] bg-[var(--s3-card)] p-3 sm:p-4"
        style={{ "--script-comment-rail-height": `${railHeight + 24}px` } as CSSProperties} aria-label="Komentar naskah">
        <p className="mb-3 text-[11px] leading-relaxed text-[var(--s3-muted)] xl:sr-only">Komentar hanya tersimpan di browser ini, belum terkirim ke tim.</p>
        {composerOpen && <div ref={(node) => { cardRefs.current.composer = node; }} className="script-comment-card s3-nested mb-3 p-3 text-[12px] xl:absolute xl:left-3 xl:right-3 xl:mb-0" style={{ top: positions.composer ?? 0 }}>
          <div className="flex items-center justify-between gap-2"><strong>Comment</strong><button type="button" onClick={() => setComposerOpen(false)} className="text-[var(--s3-muted)]">Tutup</button></div>
          <p className="mt-2 text-[var(--s3-muted)]">Pilih teks di editor atau satu blok.</p>
          <select aria-label="Pilih blok komentar" value={selectedBlock} onChange={(event) => { setSelectedBlock(event.target.value); setAnchor(null); }} className="s3-focus mt-2 w-full rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-2 text-[12px]"><option value="">Pilih blok…</option>{blockOptions.map((block) => <option key={block.id} value={block.id}>{block.label}</option>)}</select>
          {activeAnchor && <blockquote className="mt-2 line-clamp-3 border-l-2 border-[var(--s3-warn)] pl-2 text-[var(--s3-text)]">“{activeAnchor.quote}”</blockquote>}
          <textarea aria-label="Tulis komentar" value={commentText} onChange={(event) => setCommentText(event.target.value)} rows={3} placeholder="Bagian yang perlu diperbaiki…" className="s3-focus mt-2 w-full resize-y rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-2 text-[12px]" />
          <Button size="sm" onClick={addComment} disabled={!activeAnchor || !commentText.trim()}>Simpan komentar lokal</Button>
        </div>}
        {comments.map((comment) => <div key={comment.id} ref={(node) => { cardRefs.current[comment.id] = node; }}
          className="script-comment-card s3-nested mb-3 p-3 text-[12px] xl:absolute xl:left-3 xl:right-3 xl:mb-0" style={{ top: positions[comment.id] ?? 0 }}>
          <div className="flex items-start justify-between gap-2"><strong>{comment.author}</strong><span className="text-[11px] text-[var(--s3-muted)]">{date(comment.at)}</span></div>
          <button type="button" onClick={() => document.querySelector(`[data-id="${CSS.escape(comment.blockId)}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" })}
            className="mt-2 block max-w-full truncate text-left font-medium text-[var(--s3-warn)]">“{comment.quote}”</button>
          <p className="mt-2 whitespace-pre-wrap text-[var(--s3-text)]">{comment.text}</p>
          {(comment.replies ?? []).map((entry) => <div key={entry.id} className="mt-2 border-l-2 border-[var(--s3-brand)] pl-2"><strong>{entry.author}</strong><p className="whitespace-pre-wrap">{entry.text}</p></div>)}
          <div className="mt-3 flex gap-2"><input aria-label={`Balas komentar ${comment.author}`} value={reply[comment.id] ?? ""} onChange={(event) => setReply((previous) => ({ ...previous, [comment.id]: event.target.value }))} placeholder="Balas…" className="s3-focus min-w-0 flex-1 rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] px-2" /><Button size="sm" variant="secondary" disabled={!reply[comment.id]?.trim()} onClick={() => addReply(comment.id)}>Balas</Button></div>
          <Button size="sm" variant="ghost" className="mt-2" onClick={() => persistComments(comments.map((entry) => entry.id === comment.id ? { ...entry, resolved: !entry.resolved } : entry))}>{comment.resolved ? "Buka kembali" : "Tandai selesai"}</Button>
        </div>)}
      </aside>}
    </div>
  </AppShell>;
}
