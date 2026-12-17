"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import {useProjectMentionPeople} from "@/lib/use-project-mention-people";
import type { SupabaseClient } from "@supabase/supabase-js";
import { pesanError } from "@/lib/errors";
import { useLeaveGuard } from "@/lib/use-autosave";
import { isNewerVersion } from "@/lib/dashboard-sync";
import { useDashboardSync } from "@/lib/use-dashboard-sync";
import { PROJECT_FIELDS, type Project } from "@/lib/types";

const BlockEditor = dynamic(() => import("@/components/block-editor"), {
  ssr: false,
  loading: () => <div className="h-40 animate-pulse rounded-xl bg-[var(--s3-nested)]" />,
});

type Props = {
  supabase: SupabaseClient;
  project: Project;
  meId: string;
  canEdit: boolean;
  /** Dipanggil setelah tersimpan, agar versi (updated_at) di daftar project ikut baru. */
  onSaved: (row: Project) => void;
  /** "page": menyatu dengan halaman seperti naskah/Notion (tanpa kotak); default: dalam kotak. */
  variant?: "box" | "page";
};

/**
 * Dokumen bebas di dalam project (konsep sama dengan naskah): tulis apa pun, gambar, video, dan link.
 * Ketik "/" untuk memilih blok. Isi disimpan otomatis ke kolom projects.content, dengan pengecekan versi
 * supaya tidak menimpa perubahan orang lain.
 */
export function ProjectDocument({ supabase, project, meId, canEdit, onSaved, variant = "box" }: Props) {
  const mentions=useProjectMentionPeople(supabase,project.id,canEdit);
  const [initial, setInitial] = useState<unknown[] | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const version = useRef<string>(project.updated_at);
  const pending = useRef<unknown[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef(false);
  const loaded = useRef(false);
  const lastContent = useRef<unknown[]>([]);
  const readSeq = useRef(0);
  const [editorKey,setEditorKey] = useState(0);

  const refresh = useCallback(async () => {
    if (pending.current || saving.current) return;
    const seq = ++readSeq.current;
    try {
      const { data, error: e } = await supabase.from("projects").select("content,updated_at").eq("id",project.id).single<{content:unknown[]|null;updated_at:string}>();
      if (seq!==readSeq.current||pending.current||saving.current) return;
      if (e||!data) { setError(`Dokumen belum bisa dimuat. ${pesanError(e)}`);setLoadFailed(true);if(!loaded.current)setInitial([]);return; }
      if (loaded.current&&!isNewerVersion(data.updated_at,version.current)) return;
      const content=Array.isArray(data.content)?data.content:[];
      if (!loaded.current||JSON.stringify(content)!==JSON.stringify(lastContent.current)) {
        setInitial(content);setEditorKey(k=>k+1);
      }
      version.current=data.updated_at;lastContent.current=content;loaded.current=true;setLoadFailed(false);setError("");
    } catch { if(seq===readSeq.current){setError("Dokumen belum bisa dimuat. Periksa koneksi.");if(!loaded.current){setLoadFailed(true);setInitial([]);}} }
  },[supabase,project.id]);
  useEffect(()=>{void refresh();return()=>{readSeq.current++;};},[refresh,project.updated_at]);
  useDashboardSync(["work"],()=>{void refresh();});

  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (saving.current) return;
    // Simpan berulang sampai tidak ada perubahan tertunda (perubahan bisa masuk saat sedang menyimpan).
    while (pending.current) {
      const blocks = pending.current;
      pending.current = null;
      saving.current = true;
      setState("saving");
      const r = await supabase.from("projects").update({ content: blocks }).eq("id", project.id).eq("updated_at", version.current)
        .select(PROJECT_FIELDS).maybeSingle<Project>();
      saving.current = false;
      if (r.error || !r.data) {
        pending.current = pending.current ?? blocks;
        setState("error");
        setError(r.error ? `Belum tersimpan. ${pesanError(r.error)}` : "Project diubah di tempat lain. Tutup lalu buka lagi agar tidak menimpa perubahan itu.");
        return;
      }
      version.current = r.data.updated_at;
      lastContent.current = blocks;
      readSeq.current++;
      setError("");
      setState("saved");
      onSaved(r.data);
    }
  }, [supabase, project.id, onSaved]);

  useLeaveGuard(() => Boolean(pending.current) || saving.current, () => { void flush(); });
  useEffect(() => () => { void flush(); }, [flush]);

  function onChange(blocks: unknown[]) {
    pending.current = blocks;
    setState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, 900);
  }

  if (variant === "page") {
    // Sama dengan halaman naskah: baris status kecil lalu editor langsung, tanpa judul/kotak.
    return (
      <section aria-label="Dokumen project">
        <p role="status" aria-live="polite" className="mt-3 inline-flex items-center gap-1 text-[11px] text-[var(--s3-muted)]">
          {state === "saving" ? <><Loader2 className="size-3 animate-spin" aria-hidden />Menyimpan…</> : state === "saved" ? <><Check className="size-3" aria-hidden />Tersimpan</> : initial === null ? "Memuat dokumen…" : canEdit ? "Tulis brief dan spesifikasi output di sini · ketik \"/\" untuk menambah blok" : "Akses baca saja"}
        </p>
        {canEdit&&<p className="text-[11px] text-[var(--s3-muted)]">{mentions.error?"Daftar mention belum dapat dimuat. Buka ulang project.":"Ketik @ untuk tag anggota project yang punya akses."}</p>}
        {error && <p role="alert" className="text-[12px] text-[var(--s3-bad)]">{error}</p>}
        <div className="mt-7 min-h-64">
          {initial === null ? <div className="h-40 animate-pulse rounded-xl bg-[var(--s3-nested)]" />
            : <BlockEditor key={editorKey} initial={initial} editable={canEdit && !loadFailed} onChange={canEdit && !loadFailed ? onChange : undefined} userId={meId} mentionPeople={mentions.people} useSpvTheme />}
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Dokumen project" className="space-y-2">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-bold">Catatan, gambar, video & link</h3>
        <span role="status" aria-live="polite" className="ml-auto inline-flex items-center gap-1 text-[12px] text-[var(--s3-muted)]">
          {state === "saving" && <><Loader2 className="size-3.5 animate-spin" aria-hidden />Menyimpan</>}
          {state === "saved" && <><Check className="size-3.5" aria-hidden />Tersimpan</>}
        </span>
      </div>
      {canEdit && <p className="text-[12px] text-[var(--s3-muted)]">{mentions.error?"Daftar mention gagal dimuat. ":"Ketik @ untuk tag anggota. "}Ketik &quot;/&quot; untuk menambah tugas, judul, daftar, gambar, video, atau tautan. Tersimpan otomatis.</p>}
      {error && <p role="alert" className="text-[12px] text-[var(--s3-bad)]">{error}</p>}
      <div className="min-h-40 rounded-xl border border-[var(--s3-border)] px-1 py-3">
        {initial === null ? <div className="h-40 animate-pulse rounded-xl bg-[var(--s3-nested)]" />
          : <BlockEditor key={editorKey} initial={initial} editable={canEdit && !loadFailed} onChange={canEdit && !loadFailed ? onChange : undefined} userId={meId} mentionPeople={mentions.people} useSpvTheme />}
      </div>
    </section>
  );
}
