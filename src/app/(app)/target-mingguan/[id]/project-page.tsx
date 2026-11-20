"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import { ChevronLeft, Trash2, Check, X, Circle, Loader2, CalendarDays, Target as TargetIcon, Tag, User, BadgeCheck, Gauge } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile, Project, ProjectKind, ProjectStatus } from "@/lib/types";
import { KIND_LABEL, STATUS_LABEL } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { ApprovalPill, countdownText } from "@/lib/project-ui";
import { diffDays } from "@/lib/date";

const BlockEditor = dynamic(() => import("@/components/block-editor"), {
  ssr: false,
  loading: () => <div className="h-40 rounded-xl bg-sunken animate-pulse" />,
});

const ICONS = ["", "🚀", "📣", "💡", "🎯", "🎬", "🎨", "📅", "📈", "✅"];

function Prop({ icon: Icon, label, children }: { icon: React.ElementType; label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[140px_minmax(0,1fr)] items-center gap-3 min-h-10">
      <div className="flex items-center gap-2 text-sm text-muted"><Icon className="size-4" strokeWidth={1.75} />{label}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function ProjectPage({ me, owner, initial, today, canApprove, isNew }: {
  me: Profile; owner: Profile | null; initial: Project; today: string; canApprove: boolean; isNew: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [p, setP] = useState(initial);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [title, setTitle] = useState(initial.title === "Tanpa judul" && isNew ? "" : initial.title);
  const [iconOpen, setIconOpen] = useState(false);
  const contentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingContent = useRef<unknown[] | null>(null);
  const canEdit = p.user_id === me.id || me.role !== "member";

  const save = useCallback(async (changes: Partial<Project>) => {
    setSaving("saving");
    const { data, error } = await supabase.from("projects").update(changes).eq("id", p.id).select("*").single<Project>();
    if (error) { setSaving("error"); return; }
    setP((cur) => ({ ...data, content: "content" in changes ? (changes.content as unknown[]) : cur.content }));
    setSaving("saved");
  }, [supabase, p.id]);

  const flushContent = useCallback(() => {
    if (contentTimer.current) clearTimeout(contentTimer.current);
    if (pendingContent.current) { const c = pendingContent.current; pendingContent.current = null; void save({ content: c }); }
  }, [save]);

  useEffect(() => {
    const onLeave = () => flushContent();
    window.addEventListener("beforeunload", onLeave);
    return () => { window.removeEventListener("beforeunload", onLeave); flushContent(); };
  }, [flushContent]);

  function onContent(blocks: unknown[]) {
    pendingContent.current = blocks;
    setSaving("saving");
    if (contentTimer.current) clearTimeout(contentTimer.current);
    contentTimer.current = setTimeout(flushContent, 900);
  }

  async function remove() {
    if (!confirm("Hapus project ini beserta isinya?")) return;
    await supabase.from("projects").delete().eq("id", p.id);
    router.push("/target-mingguan");
  }

  const done = p.status === "selesai";
  const late = p.deadline && !done && diffDays(today, p.deadline) < 0;

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-3 mb-6">
        <Link href="/target-mingguan" className="btn-ghost -ml-2 px-2"><ChevronLeft className="size-4" />Target Mingguan</Link>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted inline-flex items-center gap-1.5">
            {saving === "saving" && <><Loader2 className="size-3.5 animate-spin" />Menyimpan</>}
            {saving === "saved" && <><Check className="size-3.5 text-hijau" />Tersimpan</>}
            {saving === "error" && <span className="text-merah">Gagal menyimpan. Periksa koneksi.</span>}
          </span>
          {canEdit && <button className="btn-ghost px-2 hover:text-merah" onClick={remove} title="Hapus project" aria-label="Hapus project"><Trash2 className="size-4" /></button>}
        </div>
      </div>

      {/* Ikon + judul */}
      <div className="relative">
        <button className="text-4xl leading-none mb-3 rounded-lg hover:bg-sunken p-1 -ml-1 cursor-pointer disabled:cursor-default" disabled={!canEdit} onClick={() => setIconOpen(!iconOpen)} aria-label="Pilih ikon">
          {p.icon || <span className="text-sm text-muted font-medium px-1">+ Ikon</span>}
        </button>
        {iconOpen && (
          <div className="absolute z-20 top-14 card p-2 flex gap-1 shadow-lg shadow-black/5">
            {ICONS.map((i) => (
              <button key={i || "none"} className="size-9 rounded-lg hover:bg-sunken text-xl cursor-pointer" onClick={() => { setIconOpen(false); void save({ icon: i }); }}>
                {i || <X className="size-4 mx-auto text-muted" />}
              </button>
            ))}
          </div>
        )}
      </div>
      <textarea
        value={title}
        onChange={(e) => setTitle(e.target.value.replace(/\n/g, ""))}
        onBlur={() => (title.trim() || "Tanpa judul") !== p.title && save({ title: title.trim() || "Tanpa judul" })}
        placeholder="Judul project"
        readOnly={!canEdit}
        autoFocus={isNew}
        rows={1}
        className="w-full resize-none bg-transparent outline-none text-[32px] leading-tight font-extrabold tracking-tight placeholder:text-muted/40 field-sizing-content"
      />

      {/* Properti */}
      <div className="mt-5 pb-5 border-b border-line space-y-1">
        <Prop icon={Circle} label="Status">
          <div className="inline-flex rounded-xl border border-line p-0.5 bg-surface">
            {(["belum_mulai", "berjalan", "selesai"] as ProjectStatus[]).map((s) => (
              <button key={s} disabled={!canEdit} onClick={() => save({ status: s })}
                className={clsx("h-8 px-3 rounded-[10px] text-[13px] cursor-pointer disabled:cursor-default",
                  p.status === s ? (s === "selesai" ? "bg-hijau-soft text-hijau font-semibold" : "bg-kobalt-soft text-kobalt font-semibold") : "text-muted hover:text-main")}>
                {STATUS_LABEL[s]}
              </button>
            ))}
          </div>
        </Prop>
        <Prop icon={Gauge} label="Progress">
          <ProgressInput value={p.progress} disabled={!canEdit} onCommit={(v) => save({ progress: v })} />
        </Prop>
        <Prop icon={Tag} label="Jenis">
          <select className="input w-auto" value={p.kind} disabled={!canEdit} onChange={(e) => save({ kind: e.target.value as ProjectKind })}>
            {(Object.keys(KIND_LABEL) as ProjectKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}{k === "campaign" || k === "ide" ? " (perlu ACC)" : ""}</option>)}
          </select>
        </Prop>
        <Prop icon={CalendarDays} label="Deadline">
          <div className="flex flex-wrap items-center gap-3">
            <input type="date" className="input w-auto" value={p.deadline ?? ""} disabled={!canEdit} onChange={(e) => save({ deadline: e.target.value || null })} />
            <span className={clsx("text-sm", late ? "text-merah font-semibold" : "text-muted")}>{countdownText(p.deadline, today, done)}</span>
          </div>
        </Prop>
        <Prop icon={TargetIcon} label="Target">
          <div className="flex flex-wrap items-center gap-2">
            <input type="number" className="input w-24 text-right" placeholder="Realisasi" defaultValue={p.actual_value ?? ""} disabled={!canEdit}
              onBlur={(e) => save({ actual_value: e.target.value === "" ? null : Number(e.target.value) })} />
            <span className="text-muted">dari</span>
            <input type="number" className="input w-24 text-right" placeholder="Target" defaultValue={p.target_value ?? ""} disabled={!canEdit}
              onBlur={(e) => save({ target_value: e.target.value === "" ? null : Number(e.target.value) })} />
            <input className="input w-32" placeholder="satuan, mis. leads" defaultValue={p.target_unit} disabled={!canEdit}
              onBlur={(e) => e.target.value !== p.target_unit && save({ target_unit: e.target.value })} />
          </div>
        </Prop>
        <Prop icon={User} label="Pemilik">
          {owner && <span className="inline-flex items-center gap-2 text-sm font-semibold"><Avatar name={owner.nickname} url={owner.avatar_url} size={24} />{owner.nickname}</span>}
        </Prop>
        {p.approval !== "tidak_perlu" && (
          <Prop icon={BadgeCheck} label="Persetujuan">
            <div className="flex flex-wrap items-center gap-2">
              <ApprovalPill approval={p.approval} />
              {canApprove && p.approval !== "disetujui" && <button className="btn-primary h-8 text-[13px]" onClick={() => save({ approval: "disetujui" })}><Check className="size-3.5" />Setujui</button>}
              {canApprove && p.approval !== "ditolak" && <button className="btn-outline h-8 text-[13px]" onClick={() => save({ approval: "ditolak" })}>Tolak</button>}
              {!canApprove && p.approval === "menunggu" && <span className="text-xs text-muted">Leader akan meninjau project ini.</span>}
            </div>
          </Prop>
        )}
      </div>

      {/* Isi halaman */}
      <div className="mt-6 min-h-[50vh]">
        <BlockEditor initial={initial.content ?? []} onChange={onContent} editable={canEdit} userId={me.id} folder={`project-${p.id}`} />
      </div>
    </div>
  );
}

function ProgressInput({ value, disabled, onCommit }: { value: number; disabled: boolean; onCommit: (v: number) => void }) {
  const [v, setV] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) { setSeen(value); setV(value); }
  const commit = () => v !== value && onCommit(v);
  return (
    <div className="flex items-center gap-3 max-w-sm">
      <input type="range" min={0} max={100} step={5} value={v} disabled={disabled}
        onChange={(e) => setV(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit}
        className="flex-1 accent-[var(--color-kobalt)]" />
      <span className="text-sm font-bold tabular-nums w-10 text-right">{v}%</span>
    </div>
  );
}
