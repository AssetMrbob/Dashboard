"use client";

import dynamic from "next/dynamic";
import { useState, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  ArrowLeft, Check, CheckCircle2, AlertTriangle, MessageSquare,
  ShieldCheck, Copy, Sparkles, Trash2, Lock,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import type { ContentItem, ScriptStatus } from "@/lib/content";
import { useVersionedSave } from "@/lib/use-autosave";
import { pesanError } from "@/lib/errors";

const BlockEditor = dynamic(() => import("@/components/block-editor"), {
  ssr: false,
  loading: () => <div className="h-64 rounded-2xl bg-sunken animate-pulse" />,
});

interface NaskahComment {
  id: string;
  author: string;
  role: string;
  text: string;
  time: string;
  resolved: boolean;
}

const INITIAL_COMMENTS: NaskahComment[] = [
  {
    id: "nc-1",
    author: "Dewi",
    role: "Leader Sosmed",
    text: "Hook kalimat pertama sudah bagus. Coba tambahkan kalimat tanya di detik ke-2 biar penonton langsung mikir.",
    time: "24 Nov 10:30",
    resolved: true,
  },
  {
    id: "nc-2",
    author: "Dewi",
    role: "Leader Sosmed",
    text: "Di bagian CTA, pastikan arahkan audiens untuk komen kata kunci tertentu, bukan cuma 'like & share'.",
    time: "24 Nov 10:35",
    resolved: false,
  },
];

const ITEM_FIELDS = "id,team_id,created_by,title,platform,format,pic_id,pillar,script_status,production_status,thumbnail_status,content_status,revision_count,is_idea,publish_at,post_url,talent,reference,assets,thumbnail_url,template,source,created_at,updated_at";

export function NaskahEditor({
  me,
  initial,
  initialContent,
}: {
  me: Profile;
  initial: ContentItem;
  initialContent: unknown[];
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [c, setC] = useState(initial);
  const [title, setTitle] = useState(initial.title);
  const [comments, setComments] = useState<NaskahComment[]>(INITIAL_COMMENTS);
  const [newComment, setNewComment] = useState("");
  const [copied, setCopied] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<unknown[] | null>(null);

  const isLeaderOrAdmin = me.role === "leader" || me.role === "super_admin";
  const canEdit = isLeaderOrAdmin || c.created_by === me.id || c.pic_id === me.id;

  const { save, state: savingState, setState: setSavingState } = useVersionedSave<ContentItem>({
    supabase,
    table: "content_items",
    id: initial.id,
    version: initial.updated_at,
    select: ITEM_FIELDS,
    onSaved: (row) => setC((cur) => ({ ...cur, ...row })),
  });

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (pending.current) {
      const b = pending.current;
      pending.current = null;
      void save({ content: b }).then((ok) => {
        if (!ok && !pending.current) pending.current = b;
      });
    }
  }, [save]);

  const handleTitleBlur = () => {
    const val = title.trim() || "Tanpa judul";
    if (val !== c.title) {
      void save({ title: val });
    }
  };

  const handleStatusChange = (status: ScriptStatus) => {
    void save({ script_status: status });
    router.refresh();
  };

  const handleAddComment = () => {
    if (!newComment.trim()) return;
    const nc: NaskahComment = {
      id: `nc-${Date.now()}`,
      author: me.nickname,
      role: me.job_title || me.role,
      text: newComment.trim(),
      time: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
      resolved: false,
    };
    setComments([nc, ...comments]);
    setNewComment("");
  };

  const handleToggleResolve = (id: string) => {
    setComments(comments.map((cm) => (cm.id === id ? { ...cm, resolved: !cm.resolved } : cm)));
  };

  const handleDeleteComment = (id: string) => {
    setComments(comments.filter((cm) => cm.id !== id));
  };

  const copyText = () => {
    navigator.clipboard.writeText(`${title}\n\n(Naskah Mr. Bob Creative)`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Banner Mode Baca Saja jika tidak punya akses edit */}
      {!canEdit && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400 font-semibold">
          <Lock className="size-4 shrink-0" />
          <span>
            Mode Baca Saja: Naskah ini dapat dibaca oleh seluruh anggota tim, namun pengeditan hanya dapat dilakukan oleh pembuat, PIC yang ditugaskan, dan leader.
          </span>
        </div>
      )}

      {/* 1. TOP BAR ALA GOOGLE DOCS */}
      <div className="card p-3 sm:p-4 rounded-3xl bg-[var(--surface)] border border-line shadow-xs flex flex-wrap items-center justify-between gap-3">
        {/* Title & Breadcrumbs */}
        <div className="flex items-center gap-3 min-w-[280px] flex-1">
          <Link
            href="/naskah"
            className="btn-ghost size-9 p-0 rounded-2xl flex items-center justify-center text-muted hover:text-main"
            title="Kembali ke Daftar Naskah"
          >
            <ArrowLeft className="size-5" />
          </Link>

          <div className="space-y-0.5 flex-1 max-w-xl">
            <div className="flex items-center gap-2">
              <input
                type="text"
                disabled={!canEdit}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={handleTitleBlur}
                className={clsx(
                  "font-black text-base sm:text-lg text-main bg-transparent border-b border-transparent outline-none transition-colors w-full px-1",
                  canEdit ? "hover:border-line focus:border-kobalt" : "cursor-default opacity-90"
                )}
                placeholder="Judul Dokumen..."
              />
            </div>
            <div className="flex items-center gap-2 text-[11px] text-muted px-1">
              <span>{canEdit ? (savingState === "saving" ? "Menyimpan ke Cloud..." : "Tersimpan otomatis") : "Mode Baca Saja"}</span>
              <span>·</span>
              <span className="capitalize">{c.platform}</span>
              <span>·</span>
              <span className="capitalize">{c.format ?? "Script"}</span>
            </div>
          </div>
        </div>

        {/* Action Buttons Header */}
        <div className="flex items-center gap-2">
          {/* Status Naskah Pill */}
          <span
            className={clsx(
              "px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border",
              c.script_status === "naskah_acc"
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                : c.script_status === "revisi"
                ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30"
                : "bg-sunken text-muted border-line"
            )}
          >
            {c.script_status === "naskah_acc" ? "Naskah ACC" : c.script_status === "revisi" ? "Perlu Revisi" : "Draft"}
          </span>

          {/* Leader Quick Actions */}
          {isLeaderOrAdmin && (
            <div className="flex items-center gap-1.5">
              {c.script_status !== "naskah_acc" ? (
                <button
                  type="button"
                  onClick={() => handleStatusChange("naskah_acc")}
                  className="btn bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold h-8 px-3 text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1"
                >
                  <CheckCircle2 className="size-3.5" />
                  <span>ACC Naskah</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleStatusChange("revisi")}
                  className="btn bg-rose-500 hover:bg-rose-600 text-white font-extrabold h-8 px-3 text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1"
                >
                  <AlertTriangle className="size-3.5" />
                  <span>Minta Revisi</span>
                </button>
              )}
            </div>
          )}

          {/* Shortcut Ajukan ke QC */}
          <Link
            href="/qc"
            className="btn-outline h-8 px-3 text-xs font-bold inline-flex items-center gap-1.5 text-kobalt hover:bg-kobalt-soft"
          >
            <ShieldCheck className="size-3.5" />
            <span>Kirim ke QC</span>
          </Link>

          {/* Salin Naskah */}
          <button
            type="button"
            onClick={copyText}
            className="btn-outline h-8 px-2.5 text-xs font-bold inline-flex items-center gap-1"
            title="Salin judul naskah"
          >
            {copied ? <Check className="size-3.5 text-emerald-700 dark:text-emerald-400" /> : <Copy className="size-3.5" />}
            <span className="hidden sm:inline">{copied ? "Disalin" : "Salin"}</span>
          </button>

          {/* Toggle Sidebar Komentar */}
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className={clsx(
              "btn-outline h-8 px-3 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer",
              sidebarOpen && "bg-kobalt text-white border-kobalt"
            )}
            title="Buka/Tutup Komentar Naskah"
          >
            <MessageSquare className="size-3.5" />
            <span className="hidden sm:inline">Komentar</span>
            <span className="text-[10px] font-black px-1.5 py-0.2 rounded-full bg-white/20">
              {comments.filter((cm) => !cm.resolved).length}
            </span>
          </button>
        </div>
      </div>

      {/* 2. MAIN WORKSPACE: GOOGLE DOCS PAPER + NOTION COMMENTS SIDEBAR */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Paper Canvas (Google Docs Sheet View) */}
        <div className="flex-1 w-full bg-[var(--surface)] border border-line rounded-3xl p-6 sm:p-12 shadow-md min-h-[75vh]">
          {/* Notion Block Editor */}
          <BlockEditor
            initial={initialContent}
            userId={me.id}
            editable={canEdit}
            onChange={(blocks) => {
              pending.current = blocks;
              setSavingState("saving");
              if (timer.current) clearTimeout(timer.current);
              timer.current = setTimeout(flush, 900);
            }}
          />
        </div>

        {/* 3. SIDEBAR KOMENTAR & REVIEW ALA GOOGLE DOCS / NOTION */}
        {sidebarOpen && (
          <div className="w-full lg:w-84 bg-[var(--surface)] border border-line rounded-3xl p-4 shadow-xs space-y-4 animate-in fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div className="flex items-center gap-1.5">
                <MessageSquare className="size-4 text-kobalt" />
                <h3 className="text-sm font-black text-main">Komentar & Revisi Naskah</h3>
              </div>
              <span className="text-[11px] text-muted font-bold">
                {comments.filter((c) => c.resolved).length}/{comments.length} Selesai
              </span>
            </div>

            {/* Form Tambah Komentar / Catatan Leader */}
            <div className="space-y-2">
              <textarea
                rows={3}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Ketik evaluasi kalimat, hook, atau perbaikan naskah..."
                className="input text-xs w-full bg-sunken leading-relaxed resize-none p-2.5 rounded-xl"
              />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-[10px] text-muted">
                  <Sparkles className="size-3 text-amber-500" />
                  <span>Komentar langsung terkirim ke tim</span>
                </div>
                <button
                  type="button"
                  onClick={handleAddComment}
                  disabled={!newComment.trim()}
                  className="btn-primary h-7 px-3 text-xs font-bold"
                >
                  Kirim
                </button>
              </div>
            </div>

            {/* List Komentar Thread */}
            <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
              {comments.map((cm) => (
                <div
                  key={cm.id}
                  className={clsx(
                    "p-3 rounded-2xl border text-xs space-y-2 transition-all",
                    cm.resolved
                      ? "bg-sunken/30 border-[color-mix(in_srgb,var(--border)_50%,transparent)] opacity-60"
                      : "bg-sunken/60 border-line hover:border-kobalt/40"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-extrabold text-main block">{cm.author}</span>
                      <span className="text-[10px] text-muted">{cm.role}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleResolve(cm.id)}
                        className={clsx(
                          "px-2 py-0.5 rounded text-[10px] font-bold border transition-colors flex items-center gap-1",
                          cm.resolved
                            ? "bg-emerald-500 text-white border-emerald-500"
                            : "border-line text-muted hover:text-emerald-700 dark:text-emerald-400"
                        )}
                        title="Tandai selesai direvisi"
                      >
                        <Check className="size-3" />
                        {cm.resolved ? "Resolved" : "Resolve"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteComment(cm.id)}
                        className="p-1 text-muted hover:text-rose-500 transition-colors"
                        title="Hapus"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
                  </div>

                  <p className={clsx("text-main leading-relaxed font-medium", cm.resolved && "line-through text-muted")}>
                    {cm.text}
                  </p>

                  <div className="text-[10px] text-muted text-right pt-1 border-t border-[color-mix(in_srgb,var(--border)_30%,transparent)]">
                    {cm.time}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
