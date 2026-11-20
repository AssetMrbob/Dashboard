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
    <div className="grid grid-cols-[120px_minmax(0,1fr)] sm:grid-cols-[150px_minmax(0,1fr)] items-center gap-2 min-h-9">
      <div className="flex items-center gap-2 text-[13px] text-muted"><Icon className="size-[15px]" strokeWidth={1.75} />{label}</div>
      <div className="min-w-0 flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

// Kontrol "hantu": terlihat seperti teks, kotak baru muncul saat disorot/fokus (gaya Notion).
const ghost = "h-8 rounded-lg px-2 -mx-0.5 bg-transparent border border-transparent text-sm outline-none hover:bg-sunken focus:bg-surface focus:border-kobalt/50 transition-colors disabled:hover:bg-transparent";
const STATUS_STYLE: Record<ProjectStatus, string> = {
  belum_mulai: "bg-sunken text-muted",
  berjalan: "bg-kobalt-soft text-kobalt",
  selesai: "bg-hijau-soft text-hijau",
};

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
      <div className="flex items-center justify-between gap-3 mb-8">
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
        {p.icon ? (
          <button className="text-[44px] leading-none mb-2 rounded-xl hover:bg-sunken p-1 -ml-1 cursor-pointer disabled:cursor-default" disabled={!canEdit} onClick={() => setIconOpen(!iconOpen)} aria-label="Ganti ikon">{p.icon}</button>
        ) : canEdit && (
          <button className="h-7 px-2 -ml-2 mb-1 rounded-lg text-xs text-muted hover:bg-sunken hover:text-main cursor-pointer" onClick={() => setIconOpen(!iconOpen)}>Tambah ikon</button>
        )}
        {iconOpen && (
          <div className="absolute z-20 top-10 card p-2 flex gap-1 shadow-lg shadow-black/10">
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
        className="w-full resize-none bg-transparent outline-none text-[34px] leading-tight font-extrabold tracking-tight placeholder:text-[var(--muted)]/50 field-sizing-content"
      />

      {/* Properti */}
      <div className="mt-4 pb-4 border-b border-line">
        <Prop icon={Circle} label="Status">
          <select value={p.status} disabled={!canEdit} onChange={(e) => save({ status: e.target.value as ProjectStatus })}
            className={clsx("appearance-none h-7 pl-2.5 pr-3 rounded-full text-[13px] font-semibold cursor-pointer outline-none disabled:cursor-default", STATUS_STYLE[p.status])}>
            {(["belum_mulai", "berjalan", "selesai"] as ProjectStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </Prop>
        <Prop icon={Gauge} label="Progress">
          <ProgressInput value={p.progress} disabled={!canEdit} done={done} onCommit={(v) => save({ progress: v })} />
        </Prop>
        <Prop icon={Tag} label="Jenis">
          <select value={p.kind} disabled={!canEdit} onChange={(e) => save({ kind: e.target.value as ProjectKind })}
            className={clsx("appearance-none h-7 px-2.5 rounded-full text-[13px] font-semibold cursor-pointer outline-none disabled:cursor-default",
              p.kind === "campaign" ? "bg-kobalt text-white dark:text-black" : p.kind === "ide" ? "bg-kobalt-soft text-kobalt" : "bg-sunken text-muted")}>
            {(Object.keys(KIND_LABEL) as ProjectKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </select>
          {(p.kind === "campaign" || p.kind === "ide") && <span className="text-xs text-muted">perlu ACC leader</span>}
        </Prop>
        <Prop icon={CalendarDays} label="Deadline">
          <input type="date" data-empty={!p.deadline} className={clsx(ghost, "w-auto cell-pick")} value={p.deadline ?? ""} disabled={!canEdit} onChange={(e) => save({ deadline: e.target.value || null })} />
          {p.deadline && <span className={clsx("text-[13px]", late ? "text-merah font-semibold" : "text-muted")}>{countdownText(p.deadline, today, done).split(", ").slice(1).join(", ")}</span>}
        </Prop>
        <Prop icon={TargetIcon} label="Target">
          <input type="number" className={clsx(ghost, "w-16 text-right font-semibold")} placeholder="0" defaultValue={p.actual_value ?? ""} disabled={!canEdit} aria-label="Realisasi"
            onBlur={(e) => save({ actual_value: e.target.value === "" ? null : Number(e.target.value) })} />
          <span className="text-muted -mx-1">/</span>
          <input type="number" className={clsx(ghost, "w-20 font-semibold")} placeholder="target" defaultValue={p.target_value ?? ""} disabled={!canEdit} aria-label="Target"
            onBlur={(e) => save({ target_value: e.target.value === "" ? null : Number(e.target.value) })} />
          <input className={clsx(ghost, "w-28")} placeholder="satuan" defaultValue={p.target_unit} disabled={!canEdit} aria-label="Satuan"
            onBlur={(e) => e.target.value !== p.target_unit && save({ target_unit: e.target.value })} />
        </Prop>
        <Prop icon={User} label="Pemilik">
          {owner && <span className="inline-flex items-center gap-2 text-sm font-semibold"><Avatar name={owner.nickname} url={owner.avatar_url} size={22} />{owner.nickname}</span>}
        </Prop>
        {p.approval !== "tidak_perlu" && (
          <Prop icon={BadgeCheck} label="Persetujuan">
            <ApprovalPill approval={p.approval} />
            {canApprove && p.approval !== "disetujui" && <button className="btn-primary h-7 px-3 text-xs" onClick={() => save({ approval: "disetujui" })}><Check className="size-3.5" />Setujui</button>}
            {canApprove && p.approval !== "ditolak" && <button className="btn-ghost h-7 px-3 text-xs" onClick={() => save({ approval: "ditolak" })}>Tolak</button>}
            {!canApprove && p.approval === "menunggu" && <span className="text-xs text-muted">Leader akan meninjau</span>}
          </Prop>
        )}
      </div>

      {/* Isi halaman */}
      <div className="mt-5 min-h-[50vh]">
        <BlockEditor initial={initial.content ?? []} onChange={onContent} editable={canEdit} userId={me.id} folder={`project-${p.id}`} />
      </div>
    </div>
  );
}

function ProgressInput({ value, disabled, done, onCommit }: { value: number; disabled: boolean; done: boolean; onCommit: (v: number) => void }) {
  const [v, setV] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) { setSeen(value); setV(value); }
  const commit = () => v !== value && onCommit(v);
  return (
    <div className="group relative flex items-center gap-3 w-56 h-8">
      <div className="absolute left-0 right-12 h-1.5 rounded-full bg-sunken overflow-hidden pointer-events-none">
        <div className={clsx("h-full rounded-full", done ? "bg-hijau" : "bg-kobalt")} style={{ width: `${v}%` }} />
      </div>
      <input type="range" min={0} max={100} step={5} value={v} disabled={disabled} aria-label="Progress"
        onChange={(e) => setV(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit}
        className="progress-range relative flex-1 mr-9 opacity-0 group-hover:opacity-100 focus:opacity-100 cursor-pointer disabled:cursor-default" />
      <span className="absolute right-0 text-[13px] font-semibold tabular-nums w-10 text-right">{v}%</span>
    </div>
  );
}
