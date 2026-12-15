"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import { ChevronLeft, Trash2, Check, X, Circle, Loader2, CalendarDays, Target as TargetIcon, Tag, User, BadgeCheck, Gauge } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile, Project, ProjectKind, ProjectStatus } from "@/lib/types";
import { KIND_LABEL, STATUS_LABEL, PROJECT_FIELDS } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { ApprovalPill, countdownText } from "@/lib/project-ui";
import { diffDays } from "@/lib/date";
import { pesanError } from "@/lib/errors";
import { useLeaveGuard, useVersionedSave } from "@/lib/use-autosave";
import { isNewerVersion } from "@/lib/dashboard-sync";
import {useProjectMentionPeople} from "@/lib/use-project-mention-people";
import { Prop } from "@/components/prop-row";
import { StatusMessage } from "@/components/status-message";
import { ConflictBanner } from "@/components/conflict-banner";
import { CustomDropdown } from "@/components/custom-dropdown";

const BlockEditor = dynamic(() => import("@/components/block-editor"), {
  ssr: false,
  loading: () => <div className="h-40 rounded-xl bg-sunken animate-pulse" />,
});

const ICONS = ["", "🚀", "📣", "💡", "🎯", "🎬", "🎨", "📅", "📈", "✅"];
const ICON_NAME: Record<string, string> = {
  "": "Tanpa ikon", "🚀": "Roket", "📣": "Pengeras suara", "💡": "Lampu ide", "🎯": "Target", "🎬": "Film",
  "🎨": "Palet", "📅": "Kalender", "📈": "Grafik naik", "✅": "Centang",
};

// Kontrol "hantu": terlihat seperti teks, kotak baru muncul saat disorot/fokus (gaya Notion).
const ghost = "h-8 rounded-lg px-2 -mx-0.5 bg-transparent border border-transparent text-sm outline-none hover:bg-sunken focus:bg-surface focus:border-kobalt/50 transition-colors disabled:hover:bg-transparent tap";
const STATUS_STYLE: Record<ProjectStatus, string> = {
  belum_mulai: "bg-sunken text-muted",
  berjalan: "bg-kobalt-soft text-kobalt",
  revisi: "bg-[var(--s3-warn-soft)] text-[var(--s3-warn)]",
  selesai: "bg-hijau-soft text-hijau",
};

export function ProjectPage({ me, owner, initial, today, canApprove, isNew, backHref="/target-mingguan", requestHref, v3=false, readOnly=false, teamSlug }: {
  me: Profile; owner: Profile | null; initial: Project; today: string; canApprove: boolean; isNew: boolean; backHref?:string; requestHref?:string; v3?:boolean; readOnly?:boolean; teamSlug?:string;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [p, setP] = useState(initial);
  const [editorKey,setEditorKey]=useState(0);
  const [title, setTitle] = useState(initial.title === "Tanpa judul" && isNew ? "" : initial.title);
  const [iconOpen, setIconOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [msg, setMsg] = useState("");
  const contentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingContent = useRef<unknown[] | null>(null);
  const titleRef = useRef(title);
  titleRef.current = title;
  const pRef = useRef(p);
  pRef.current = p;
  const canEdit = !readOnly && (p.user_id === me.id || me.role === "super_admin" || (me.role === "leader" && !!me.team_id && p.team_id === me.team_id));

  const mentions=useProjectMentionPeople(supabase,initial.id,canEdit&&!initial.request_id);
  const { save, state: saving, setState: setSaving, conflict, error, setError, busy, adoptVersion } = useVersionedSave<Project>({
    supabase, table: "projects", id: initial.id, version: initial.updated_at, select: PROJECT_FIELDS,
    onSaved: (row) => setP((cur) => ({ ...cur, ...row })),
  });

  const flushContent = useCallback(() => {
    if (contentTimer.current) clearTimeout(contentTimer.current);
    contentTimer.current = null;
    if (pendingContent.current) {
      const c = pendingContent.current;
      pendingContent.current = null;
      void save({ content: c }).then((ok) => {
        if (ok) setP((cur) => ({ ...cur, content: c }));
        else if (!pendingContent.current) pendingContent.current = c; // simpan ulang di kesempatan berikut
      });
    }
  }, [save]);

  useEffect(()=>{
    if(!isNewerVersion(initial.updated_at,p.updated_at)||pendingContent.current||busy()||conflict)return;
    const localTitle=titleRef.current.trim()||"Tanpa judul";
    if(canEdit&&localTitle!==p.title)return;
    if(!adoptVersion(initial.updated_at))return;
    if(JSON.stringify(initial.content)!==JSON.stringify(p.content))setEditorKey(k=>k+1);
    setP(initial);setTitle(initial.title==="Tanpa judul"&&isNew?"":initial.title);
  },[initial,p,busy,conflict,canEdit,adoptVersion,isNew,saving]);
  const titleValue = () => titleRef.current.trim() || "Tanpa judul";
  const flushAll = useCallback(() => {
    flushContent();
    if (canEdit && titleValue() !== pRef.current.title) void save({ title: titleValue() });
  }, [flushContent, save, canEdit]);

  const reload = useLeaveGuard(
    () => Boolean(pendingContent.current) || busy() || (canEdit && titleValue() !== pRef.current.title),
    flushAll,
  );

  function onContent(blocks: unknown[]) {
    pendingContent.current = blocks;
    if (conflict) return;
    setSaving("saving");
    if (contentTimer.current) clearTimeout(contentTimer.current);
    contentTimer.current = setTimeout(flushContent, 900);
  }

  const canDelete = canEdit && (!p.request_id || (p.status === "selesai" && (me.role === "super_admin" || (me.role === "leader" && teamSlug === "marketing" && !!me.team_id && p.team_id === me.team_id))));
  async function remove() {
    if (!canDelete || deleting) return;
    if (!confirm(p.request_id ? "Hapus permanen project beserta tugas, anggota, dan dokumennya? Request Marketing asal dan riwayat tracking tetap tersimpan." : "Hapus project ini beserta isinya?")) return;
    setDeleting(true);
    setMsg("");
    const { data, error } = await supabase.from("projects").delete().eq("id", p.id).select("id");
    if (error || !data?.length) {
      setDeleting(false);
      setMsg(error ? `Gagal menghapus. ${pesanError(error)}` : "Project tidak terhapus. Mungkin Anda tidak punya izin.");
      return;
    }
    pendingContent.current = null;
    router.push(backHref);
  }

  const done = p.status === "selesai";
  const late = p.deadline && !done && diffDays(today, p.deadline) < 0;
  const locked = !canEdit || conflict;

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-3 mb-8">
        <Link href={backHref} className="btn-ghost -ml-2 px-2"><ChevronLeft className="size-4" />Project</Link>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted inline-flex items-center gap-1.5" role="status" aria-live="polite">
            {saving === "saving" && <><Loader2 className="size-3.5 animate-spin" aria-hidden />Menyimpan</>}
            {saving === "saved" && <><Check className="size-3.5 text-hijau" aria-hidden />Tersimpan</>}
          </span>
          {canDelete && <button className="btn-ghost px-2 hover:text-merah" onClick={remove} disabled={deleting} title="Hapus project" aria-label="Hapus project"><Trash2 className="size-4" /></button>}
        </div>
      </div>

      {conflict && <ConflictBanner onReload={reload} />}
      <StatusMessage message={error || msg} onClose={() => { setError(""); setMsg(""); }} className="mb-4" />
      {p.request_id && <Link href={requestHref??`/request?r=${p.request_id}`} className="mb-4 inline-flex items-center rounded-lg bg-kobalt-soft px-3 py-2 text-xs font-bold text-kobalt">Lihat brief request lengkap</Link>}

      {/* Ikon + judul */}
      <div className="relative">
        {p.icon ? (
          <button className="text-[44px] leading-none mb-2 rounded-xl hover:bg-sunken p-1 -ml-1 cursor-pointer disabled:cursor-default" disabled={locked}
            onClick={() => setIconOpen(!iconOpen)} aria-expanded={iconOpen} aria-label={`Ikon: ${ICON_NAME[p.icon] ?? p.icon}. Ganti ikon`}>{p.icon}</button>
        ) : canEdit && (
          <button className="h-7 px-2 -ml-2 mb-1 rounded-lg text-xs text-muted hover:bg-sunken hover:text-main cursor-pointer tap" disabled={locked}
            onClick={() => setIconOpen(!iconOpen)} aria-expanded={iconOpen}>Tambah ikon</button>
        )}
        {iconOpen && (
          <div className="absolute z-20 top-12 card p-2 flex flex-wrap gap-1 shadow-lg shadow-black/10 max-w-[calc(100vw-2rem)]" role="group" aria-label="Pilih ikon"
            onKeyDown={(e) => e.key === "Escape" && setIconOpen(false)}>
            {ICONS.map((i) => (
              <button key={i || "none"} className="size-11 md:size-9 rounded-lg hover:bg-sunken text-xl cursor-pointer" aria-label={ICON_NAME[i]} aria-pressed={p.icon === i}
                onClick={() => { setIconOpen(false); void save({ icon: i }); }}>
                {i || <X className="size-4 mx-auto text-muted" aria-hidden />}
              </button>
            ))}
          </div>
        )}
      </div>
      <textarea
        value={title}
        onChange={(e) => setTitle(e.target.value.replace(/\n/g, ""))}
        onBlur={() => titleValue() !== p.title && save({ title: titleValue() })}
        placeholder="Judul project"
        aria-label="Judul project"
        readOnly={locked}
        autoFocus={isNew}
        rows={1}
        className="w-full resize-none bg-transparent outline-none text-[34px] leading-tight font-extrabold tracking-tight placeholder:text-muted field-sizing-content"
      />

      {/* Properti */}
      <div className="mt-4 pb-4 border-b border-line">
        <Prop icon={Circle} label="Status">
          {() => (
            <div className="w-40">
              <CustomDropdown
                value={p.status}
                disabled={locked}
                onChange={(val) => val && save({ status: val as ProjectStatus })}
                options={(["belum_mulai", "berjalan", "revisi", "selesai"] as ProjectStatus[]).map((s) => ({
                  value: s,
                  label: STATUS_LABEL[s],
                }))}
                clearable={false}
                size="sm"
                triggerClassName={clsx("h-7 rounded-full text-xs font-semibold", STATUS_STYLE[p.status])}
              />
            </div>
          )}
        </Prop>
        <Prop icon={Gauge} label="Progress">
          {(id) => <ProgressInput id={id} value={p.progress} disabled={locked} done={done} onCommit={(v) => save({ progress: v })} />}
        </Prop>
        <Prop icon={Tag} label="Jenis">
          {() => (
            <div className="flex items-center gap-2">
              <div className="w-44">
                <CustomDropdown
                  value={p.kind}
                  disabled={locked}
                  onChange={(val) => val && save({ kind: val as ProjectKind })}
                  options={(Object.keys(KIND_LABEL) as ProjectKind[]).map((k) => ({
                    value: k,
                    label: KIND_LABEL[k],
                  }))}
                  clearable={false}
                  size="sm"
                  triggerClassName={clsx(
                    "h-7 rounded-full text-xs font-semibold px-2.5",
                    p.kind === "campaign"
                      ? "bg-kobalt text-white dark:text-black"
                      : p.kind === "ide"
                      ? "bg-kobalt-soft text-kobalt"
                      : "bg-sunken text-muted"
                  )}
                />
              </div>
              {(p.kind === "campaign" || p.kind === "ide") && <span className="text-xs text-muted">perlu ACC leader</span>}
            </div>
          )}
        </Prop>
        <Prop icon={CalendarDays} label="Deadline">
          {(id) => (
            <>
              <input id={id} type="date" data-empty={!p.deadline} className={clsx(ghost, "w-auto cell-pick")} value={p.deadline ?? ""} disabled={locked} onChange={(e) => save({ deadline: e.target.value || null })} />
              {p.deadline && <span className={clsx("text-[13px]", late ? "text-merah font-semibold" : "text-muted")}>{countdownText(p.deadline, today, done).split(", ").slice(1).join(", ")}</span>}
            </>
          )}
        </Prop>
        <Prop icon={TargetIcon} label="Target">
          <input type="number" className={clsx(ghost, "w-16 text-right font-semibold")} placeholder="0" defaultValue={p.actual_value ?? ""} disabled={locked} aria-label="Realisasi"
            onBlur={(e) => { const v = e.target.value === "" ? null : Number(e.target.value); if (v !== p.actual_value) void save({ actual_value: v }); }} />
          <span className="text-muted -mx-1" aria-hidden>/</span>
          <input type="number" className={clsx(ghost, "w-20 font-semibold")} placeholder="target" defaultValue={p.target_value ?? ""} disabled={locked} aria-label="Target"
            onBlur={(e) => { const v = e.target.value === "" ? null : Number(e.target.value); if (v !== p.target_value) void save({ target_value: v }); }} />
          <input className={clsx(ghost, "w-28")} placeholder="satuan" defaultValue={p.target_unit} disabled={locked} aria-label="Satuan"
            onBlur={(e) => e.target.value !== p.target_unit && save({ target_unit: e.target.value })} />
        </Prop>
        <Prop icon={User} label="Pemilik">
          {owner && <span className="inline-flex items-center gap-2 text-sm font-semibold"><Avatar name={owner.nickname} url={owner.avatar_url} size={22} />{owner.nickname}</span>}
        </Prop>
        {p.approval !== "tidak_perlu" && (
          <Prop icon={BadgeCheck} label="Persetujuan">
            <ApprovalPill approval={p.approval} />
            <div className="flex items-center gap-3">
              {canApprove && p.approval !== "disetujui" && <button className="btn-primary h-7 px-3 text-xs" disabled={conflict || saving === "saving"} onClick={() => save({ approval: "disetujui" })}><Check className="size-3.5" />Setujui</button>}
              {canApprove && p.approval !== "ditolak" && <button className="btn-outline h-7 px-3 text-xs" disabled={conflict || saving === "saving"} onClick={() => save({ approval: "ditolak" })}>Tolak</button>}
            </div>
            {!canApprove && p.approval === "menunggu" && <span className="text-xs text-muted">Leader akan meninjau</span>}
          </Prop>
        )}
      </div>

      {/* Isi halaman */}
      <div className="mt-5 min-h-[50vh]">
        {canEdit&&!initial.request_id&&<p className="mb-2 text-xs text-[var(--s3-muted)]">{mentions.error?"Daftar mention belum dapat dimuat. Buka ulang project.":"Ketik @ untuk tag anggota project yang punya akses."}</p>}
        <BlockEditor key={editorKey} initial={p.content ?? []} onChange={onContent} editable={canEdit && !conflict} userId={me.id} mentionPeople={mentions.people} useSpvTheme={v3} />
      </div>
    </div>
  );
}

function ProgressInput({ id, value, disabled, done, onCommit }: { id: string; value: number; disabled: boolean; done: boolean; onCommit: (v: number) => void }) {
  const [v, setV] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) { setSeen(value); setV(value); }
  const commit = () => v !== value && onCommit(v);
  return (
    <div className="group relative flex items-center gap-3 w-56 h-8 max-md:h-11">
      <div className="absolute left-0 right-12 h-1.5 rounded-full bg-sunken overflow-hidden pointer-events-none">
        <div className={clsx("h-full rounded-full", done ? "bg-hijau" : "bg-kobalt")} style={{ width: `${v}%` }} />
      </div>
      <input id={id} type="range" min={0} max={100} step={5} value={v} disabled={disabled}
        onChange={(e) => setV(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit}
        className="progress-range relative flex-1 mr-9 opacity-0 group-hover:opacity-100 focus:opacity-100 focus-visible:opacity-100 touch:opacity-100 cursor-pointer disabled:cursor-default max-md:h-11" />
      <span className="absolute right-0 text-[13px] font-semibold tabular-nums w-10 text-right" aria-hidden>{v}%</span>
    </div>
  );
}
