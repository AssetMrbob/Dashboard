"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Copy, MessageSquare } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { Pill } from "@/components/spv3/kit";
import { Button } from "@/components/ui/button";
import { blocksToText } from "@/lib/block-text";
import { PLATFORM_LABEL, SCRIPT_LABEL, type ContentItem } from "@/lib/content";
import type { Profile } from "@/lib/types";

const BlockEditor = dynamic(() => import("@/components/block-editor"), { ssr: false, loading: () => <div className="h-64" /> });
type Reply = { id: string; author: string; authorId: string; text: string; at: string };
type Comment = { id: string; blockId: string; quote: string; author: string; authorId: string; text: string; at: string; resolved: boolean; replies: Reply[] };
type Anchor = { blockId: string; quote: string };

export function ScriptDocumentPreview({ me, teamSlug, item, theme, fixture = false }: { me: Profile; teamSlug?: string; item: ContentItem; theme: "light" | "dark"; fixture?: boolean }) {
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
  const activeAnchor = anchor ?? (selectedBlock ? { blockId: selectedBlock, quote: blockOptions.find((b) => b.id === selectedBlock)?.label ?? "" } : null);
  const addComment = () => {
    if (!activeAnchor || !commentText.trim()) return;
    const next: Comment = { id: crypto.randomUUID(), blockId: activeAnchor.blockId, quote: activeAnchor.quote, author: me.nickname, authorId: me.id, text: commentText.trim(), at: new Date().toISOString(), resolved: false, replies: [] };
    persistComments([next, ...comments]); setCommentText(""); setAnchor(null);
  };
  const addReply = (id: string) => {
    const text = reply[id]?.trim(); if (!text) return;
    persistComments(comments.map((c) => c.id === id ? { ...c, replies: [...c.replies, { id: crypto.randomUUID(), author: me.nickname, authorId: me.id, text, at: new Date().toISOString() }] } : c));
    setReply((prev) => ({ ...prev, [id]: "" }));
  };
  const copy = async () => { try { await navigator.clipboard.writeText(`${title}\n\n${blocksToText(blocks)}`); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); } };
  const back = `/preview-dashboard/scripts-v3${fixture ? `?mode=fixture${theme === "dark" ? "&tema=gelap" : ""}` : theme === "dark" ? "?tema=gelap" : ""}`;
  return <AppShell role={me.role} teamSlug={teamSlug} activeHref="/naskah" initialTheme={theme}>
    <PageHeader title="Script Editor" indicator={<PreviewIndicator>{fixture ? "DATA CONTOH · DRAFT & KOMENTAR LOKAL" : "PRATINJAU · DRAFT & KOMENTAR LOKAL"}</PreviewIndicator>} />
    <div className="flex flex-wrap items-center justify-between gap-3"><Link href={back} className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--s3-action-text)]"><ArrowLeft className="size-4" /> Semua scripts</Link><Button size="sm" variant="secondary" onClick={copy}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "Disalin" : "Salin seluruh isi"}</Button></div>
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
      <article className="s3-surface min-w-0 p-5 sm:p-8"><div className="mx-auto max-w-[820px]">
        <input aria-label="Judul naskah" value={title} readOnly={!canEdit} onChange={(e) => { setTitle(e.target.value); saveDraft(e.target.value, blocks); }} className="w-full bg-transparent text-[28px] font-bold tracking-tight outline-none placeholder:text-[var(--s3-muted)]" placeholder="Tanpa judul" />
        <div className="my-3 flex flex-wrap items-center gap-2 text-[12px]"><Pill>{PLATFORM_LABEL[item.platform] ?? item.platform}</Pill><Pill tone={item.script_status === "revisi" ? "warn" : item.script_status === "naskah_acc" ? "ok" : "neutral"}>{SCRIPT_LABEL[item.script_status]}</Pill>{item.publish_at && <Pill>Kalender</Pill>}<span className="text-[var(--s3-muted)]">{saveState}</span></div>
        <div className="border-t border-[var(--s3-border)] pt-5">{ready && <BlockEditor key={editorKey} initial={blocks} userId={me.id} editable={canEdit} allowUpload={false} onSelection={setAnchor} onReady={editorReady} onChange={(next) => { setBlocks(next); saveDraft(title, next); }} />}</div>
      </div></article>
      <aside className="s3-surface h-fit min-w-0 p-4"><div className="flex items-center gap-2"><MessageSquare className="size-4 text-[var(--s3-action-text)]" /><strong className="text-[14px]">Komentar & revisi</strong><Pill>{comments.filter((c) => !c.resolved).length} aktif</Pill></div>
        <p className="mt-2 text-[12px] leading-relaxed text-[var(--s3-muted)]">Komentar hanya tersimpan di browser ini. Tim belum dapat membacanya sampai penyimpanan dan izin akses diintegrasikan.</p>
        <div className="mt-4 space-y-2"><p className="text-[12px] font-semibold">Bagian yang dikomentari</p><p className="text-[11px] text-[var(--s3-muted)]">Pilih teks dalam editor atau pilih blok di bawah.</p><select aria-label="Pilih blok komentar" value={selectedBlock} onChange={(e) => { setSelectedBlock(e.target.value); setAnchor(null); }} className="s3-focus w-full rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-2 text-[12px]"><option value="">Pilih blok…</option>{blockOptions.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select>{activeAnchor && <blockquote className="s3-nested line-clamp-3 p-2 text-[12px]">“{activeAnchor.quote}”</blockquote>}<textarea aria-label="Tulis komentar" value={commentText} onChange={(e) => setCommentText(e.target.value)} rows={3} placeholder="Tulis bagian yang perlu diperbaiki…" className="s3-focus w-full resize-y rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-2 text-[12px]" /><Button size="sm" onClick={addComment} disabled={!activeAnchor || !commentText.trim()}>Simpan komentar lokal</Button></div>
        <div className="mt-5 space-y-3 border-t border-[var(--s3-border)] pt-4">{comments.map((c) => <div key={c.id} className="s3-nested p-3 text-[12px]"><div className="flex items-start justify-between gap-2"><strong>{c.author}</strong><span className="text-[11px] text-[var(--s3-muted)]">{new Date(c.at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "short", timeStyle: "short" })}</span></div><button type="button" onClick={() => document.querySelector(`[data-id="${CSS.escape(c.blockId)}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" })} className="mt-2 block max-w-full truncate text-left text-[var(--s3-action-text)]">“{c.quote}”</button><p className="mt-2 whitespace-pre-wrap">{c.text}</p>{(c.replies ?? []).map((r) => <div key={r.id} className="mt-2 border-l-2 border-[var(--s3-brand)] pl-2"><strong>{r.author}</strong><p className="whitespace-pre-wrap">{r.text}</p></div>)}<div className="mt-3 flex gap-2"><input aria-label={`Balas komentar ${c.author}`} value={reply[c.id] ?? ""} onChange={(e) => setReply((p) => ({ ...p, [c.id]: e.target.value }))} placeholder="Balas…" className="s3-focus min-w-0 flex-1 rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] px-2" /><Button size="sm" variant="secondary" disabled={!reply[c.id]?.trim()} onClick={() => addReply(c.id)}>Balas</Button></div><Button size="sm" variant="ghost" className="mt-2" onClick={() => persistComments(comments.map((x) => x.id === c.id ? { ...x, resolved: !x.resolved } : x))}>{c.resolved ? "Buka kembali" : "Tandai selesai"}</Button></div>)}{!comments.length && <p className="text-[12px] text-[var(--s3-muted)]">Belum ada komentar.</p>}</div>
      </aside>
    </div>
  </AppShell>;
}
