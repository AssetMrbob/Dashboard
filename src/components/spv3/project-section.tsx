"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, CalendarDays, CircleDot, Hourglass, LayoutGrid, List, ListChecks, Maximize2, Plus, SlidersHorizontal, Trash2, TrendingUp, UserRound, Users, X } from "lucide-react";
import { NotionDate, NotionSelect, NTag } from "@/components/spv3/notion-fields";
import type { Tone } from "@/components/spv3/content-chips";
import { ProjectDocument } from "@/components/spv3/project-doc";
import { ProjectTaskContext, type TaskControls } from "@/components/spv3/editor-task-list";
import { clampProgress, fromProjectTasks, MAX_TASK_DEPTH, totalTaskProgress, taskValue, type TaskNode } from "@/lib/editor-tasks";
import { DetailSummary, DetailSummaryField, DetailProperties, DetailPropertyRow as PropRow } from "@/components/spv3/detail-header";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { DateField } from "@/components/spv3/date-field";
import { useConfirm } from "@/components/spv3/confirm-dialog";
import { formatDate, diffDays } from "@/lib/date";
import { DEADLINE_FILTER_LABEL, matchesDeadline, sortProjects, type DeadlineFilter, type ProjectSort } from "@/lib/project-filters";
import { PROJECT_FIELDS, PROJECT_TASK_FIELDS, STATUS_LABEL, type Profile, type Project, type ProjectRosterRow, type ProjectStatus, type ProjectTask, type Team } from "@/lib/types";

/** Status tugas (3 tahap). */
const COLUMNS: ProjectStatus[] = ["belum_mulai", "berjalan", "selesai"];
/** Kolom board & status project: ada tahap Revisi di antara Berjalan dan Selesai. */
const BOARD: ProjectStatus[] = ["belum_mulai", "berjalan", "revisi", "selesai"];
const STATUS_TONE: Record<ProjectStatus, Tone> = { belum_mulai: "gray", berjalan: "blue", revisi: "orange", selesai: "green" };
const muted = "text-[var(--s3-muted)]";
type View = "board" | "table" | "archive";
type Props = { me: Profile; members: Profile[]; teams: Team[]; initial: Project[]; initialTasks: ProjectTask[]; initialRoster: ProjectRosterRow[]; today: string; operational: boolean;
  /** Project yang langsung dibuka (dari tautan notifikasi ?p=). */
  initialOpen?: string | null;
  fullProjectPage?:boolean;
  /** Supplied only by canonical Request route. Regular project rendering is unchanged. */
  requestDetail?: { id: string; closeHref: string; fullHref: string; fullPage: boolean; hideBoard: boolean; info: React.ReactNode; document: React.ReactNode; qc: React.ReactNode; canDelete: boolean; canEditMetadata: boolean; updatedAt: string | null; statusLabel?: string };
};

function Bar({ value }: { value: number }) {
  return <div className="flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--s3-track)]"><div className="h-full rounded-full bg-[var(--s3-brand)] transition-[width] duration-300" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div><span className="s3-tnum w-10 text-right text-[12px] font-medium">{value}%</span></div>;
}

/** Leaf progress is edited locally first, then persisted on blur or Enter.
 * Parent progress remains derived from its subtasks. */
function TaskCardProgress({ task, model }: { task: TaskNode; model: TaskControls }) {
  const value = Math.round(taskValue(task));
  const editable = task.children.length === 0 && model.canEdit(task.id);
  const [draft, setDraft] = useState(String(value));
  const shown = editable && draft !== "" ? clampProgress(Number(draft)) : value;
  function commit() {
    if (model.busy || !editable) return;
    if (draft === "") { setDraft(String(value)); return; }
    const next = clampProgress(Number(draft));
    setDraft(String(next));
    if (next !== value) model.patch(task.id, { progress: next });
  }
  return <div className="flex min-w-0 items-center gap-3">
    <div role="progressbar" aria-label={`Progress ${task.title}`} aria-valuenow={shown} aria-valuemin={0} aria-valuemax={100} className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--s3-track)]">
      <div className="h-full rounded-full bg-[var(--s3-brand)] transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${shown}%` }} />
    </div>
    {editable ? <div className="flex w-[72px] shrink-0 items-center gap-1 rounded-md border border-[var(--s3-border)] px-2 py-1 focus-within:border-[var(--s3-action)]">
      <input aria-label={`Progress ${task.title}`} inputMode="numeric" type="text" maxLength={3} value={draft} disabled={model.busy} onChange={(e) => { if (/^\d{0,3}$/.test(e.target.value)) setDraft(e.target.value); }} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} className="w-full min-w-0 !border-0 !bg-transparent text-right text-[13px] tabular-nums outline-none" />
      <span className="text-[13px]">%</span>
    </div> : <span className="w-[72px] shrink-0 text-right text-[13px] tabular-nums">{value}%</span>}
  </div>;
}

function ProjectTaskCards({ model }: { model: TaskControls }) {
  const [adding, setAdding] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const openAdd = (parent: string) => { setAdding(parent); setDraft(""); };
  const submit = () => {
    if (!draft.trim() || model.busy) return;
    model.add(adding === "root" ? null : adding, draft.trim());
    setAdding(null); setDraft("");
  };
  const addForm = <div className="flex flex-wrap items-center gap-2">
    <Input autoFocus aria-label="Judul tugas baru" placeholder="Nama tugas" maxLength={300} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } if (e.key === "Escape") setAdding(null); }} className="min-w-0 flex-1" />
    <Button type="button" size="sm" disabled={model.busy || !draft.trim()} onClick={submit}>Tambah</Button>
    <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(null)}>Batal</Button>
  </div>;
  const render = (nodes: TaskNode[], depth = 1): React.ReactNode => nodes.map((task) => <div key={task.id} className="space-y-2">
    <div className="space-y-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-3">
      <div className="flex min-w-0 items-center gap-1">
        {model.canRename(task.id) ? <input key={task.title} aria-label={`Nama tugas ${task.title}`} defaultValue={task.title} maxLength={300} readOnly={model.busy} onBlur={(e) => { const title = e.target.value.trim(); if (title && title !== task.title) model.patch(task.id, { title }); else if (!title) e.target.value = task.title; }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} className="w-full min-w-0 flex-1 !border-0 !bg-transparent text-[13px] font-semibold outline-none" /> : <strong className="min-w-0 flex-1 break-words text-[13px]">{task.title}</strong>}
        {depth < MAX_TASK_DEPTH && model.canAdd(task.id) && <Button type="button" variant="ghost" size="sm" className="size-7 shrink-0 px-0 text-[var(--s3-muted)]" aria-label={`Tambah subtugas ${task.title}`} title="Tambah subtugas" disabled={model.busy} onClick={() => openAdd(task.id)}><Plus className="size-3.5" /></Button>}
        {model.canDelete(task.id) && <Button type="button" variant="ghost" size="sm" className="size-7 shrink-0 px-0 text-[var(--s3-muted)]" aria-label={`Hapus ${task.title}`} title="Hapus tugas" disabled={model.busy} onClick={() => model.remove(task.id)}><Trash2 className="size-3.5" /></Button>}
      </div>
      <TaskCardProgress key={`${task.id}-${Math.round(taskValue(task))}-${task.children.length}`} task={task} model={model} />
    </div>
    {(task.children.length > 0 || adding === task.id) && <div className="space-y-2 border-l border-[var(--s3-border)] pl-2">
      {render(task.children, depth + 1)}
      {adding === task.id && addForm}
    </div>}
  </div>);
  return <div className="space-y-2">
    <h3 className="text-[13px] font-semibold">Tugas</h3>
    {render(model.nodes)}
    {model.nodes.length === 0 && !model.canAdd(null) && <p className="text-xs text-[var(--s3-muted)]">Belum ada tugas.</p>}
    {adding === "root" ? addForm : model.canAdd(null) && <button type="button" disabled={model.busy} onClick={() => openAdd("root")} className="flex items-center gap-1 rounded px-1 py-2 text-xs text-[var(--s3-muted)] hover:text-[var(--s3-action-text)]"><Plus className="size-3.5" /> Tambah tugas</button>}
  </div>;
}

/** Project & tugas mingguan lintas divisi, tampil di bawah To-do (REV-005/006). Hak akses ditegakkan RLS/RPC; UI hanya menyembunyikan aksi. */
export function ProjectSection({ me, members, teams, initial, initialTasks, initialRoster, today, operational, initialOpen = null, requestDetail, fullProjectPage=false }: Props) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const busy = useRef(false);
  const [confirm, confirmDialog] = useConfirm();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [projects, setProjects] = useState(initial);
  const [tasks, setTasks] = useState(initialTasks);
  const [roster, setRoster] = useState(initialRoster);
  const [view, setView] = useState<View>("board");
  const [team, setTeam] = useState("all");
  const [member, setMember] = useState("all");
  const [deadline, setDeadline] = useState<DeadlineFilter>("semua");
  const [range, setRange] = useState({ from: "", to: "" });
  const [sort, setSort] = useState<ProjectSort>("deadline");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [detail, setDetail] = useState<string | null>(initialOpen && initial.some((p) => p.id === initialOpen) ? initialOpen : null);
  const [newOpen, setNewOpen] = useState(false);
  const [form, setForm] = useState({ title: "", owner: me.id, status: "belum_mulai" as ProjectStatus, deadline: "", extra: [] as string[] });
  const [memberPick, setMemberPick] = useState("");
  const [formError, setFormError] = useState("");

  const names = useMemo(() => { const m = new Map<string, Profile | { nickname: string; avatar_url: null }>(); members.forEach((x) => m.set(x.id, x)); roster.forEach((r) => { if (!m.has(r.user_id)) m.set(r.user_id, { nickname: r.nickname, avatar_url: null }); }); return m; }, [members, roster]);
  const nick = (id: string | null) => (id ? names.get(id)?.nickname ?? "—" : "—");
  const photo = (id: string | null) => (id ? names.get(id)?.avatar_url ?? null : null);
  const rosterOf = (pid: string) => roster.filter((r) => r.project_id === pid);
  const lintas = (pid: string) => new Set(rosterOf(pid).map((r) => r.team_id).filter(Boolean)).size > 1;
  const canManage = (p: Project) => me.role === "super_admin" || (me.role === "leader" && (p.team_id === me.team_id || rosterOf(p.id).some((r) => r.user_id === me.id && r.member_role === "pengelola")));
  const canArchive = (p: Project) => !p.request_id && (canManage(p) || p.user_id === me.id);
  // Request parent is deleted through its single transactional RPC, never directly through the child.
  const canDelete = (p: Project) => p.request_id ? !!requestDetail?.canDelete && requestDetail.id === p.request_id : (me.role === "super_admin" || p.user_id === me.id || (me.role === "leader" && !!me.team_id && p.team_id === me.team_id));
  const canEditDoc = (p: Project) => me.role === "super_admin" || p.user_id === me.id || (me.role === "leader" && !!me.team_id && p.team_id === me.team_id);
  const owners = members.filter((m) => m.active && (me.role === "super_admin" || m.id === me.id || (me.role === "leader" && m.team_id === me.team_id)));
  const writable = operational;

  const visible = useMemo(() => projects.filter((p) => (team === "all" || p.team_id === team || rosterOf(p.id).some((r) => r.team_id === team)) && (member === "all" || p.user_id === member || rosterOf(p.id).some((r) => r.user_id === member)) && matchesDeadline(p, deadline, today, range)), // eslint-disable-line react-hooks/exhaustive-deps
    [projects, team, member, deadline, range, today, roster]);
  const live = sortProjects(visible.filter((p) => !p.archived), sort);
  const archived = sortProjects(visible.filter((p) => p.archived), sort);
  const display = view === "archive" ? archived : view === "table" ? sortProjects(visible, sort) : live;
  const selected = projects.find((p) => p.id === detail);
  const linkedHref = (id: string) => { const q=new URLSearchParams(window.location.search); q.delete("p"); q.set("asal","project"); return `/preview-dashboard/request-v3/${id}?${q}`; };
  function openProject(p: Project) { if(p.request_id && !requestDetail) router.push(linkedHref(p.request_id)); else setDetail(p.id); }
  function closeProject() { if(requestDetail) router.push(requestDetail.closeHref); else if(fullProjectPage)router.push("/preview-dashboard/project-v3"+window.location.search);else setDetail(null); }
  const doneUnarchived = live.filter((p) => p.status === "selesai" && canArchive(p));

  async function run<T>(fn: () => Promise<T>, okMsg: string, failMsg: string) {
    if (busy.current) return undefined;
    busy.current = true; setSaving(true); setMessage("");
    try { const r = await fn(); if (okMsg) setMessage(okMsg); return r; }
    catch (err) { setMessage(`${failMsg} ${pesanError(err)}`); return undefined; }
    finally { busy.current = false; setSaving(false); }
  }
  const onDocSaved = useCallback((row: Project) => setProjects((old) => old.map((x) => (x.id === row.id ? { ...x, ...row } : x))), []);
  const refreshRoster = async () => { const { data } = await supabase.rpc("project_rosters"); if (data) setRoster(data as ProjectRosterRow[]); };

  async function createProject() {
    setFormError("");
    const title = form.title.trim();
    if (!title) return setFormError("Nama project wajib diisi.");
    if (title.length > 300) return setFormError("Nama project maksimal 300 karakter.");
    if (!owners.some((o) => o.id === form.owner)) return setFormError("Pilih PIC utama.");
    if (!writable) return setFormError("Mode ini hanya baca; project tidak disimpan.");
    if (!(await confirm({ title: "Buat project baru?", message: `Project "${title}" akan dibuat${form.extra.length ? ` dengan ${form.extra.length} anggota tambahan` : ""}.`, confirmLabel: "Buat project" }))) return;
    await run(async () => {
      const r = await supabase.from("projects").insert({ user_id: form.owner, title, status: form.status, deadline: form.deadline || null }).select(PROJECT_FIELDS).single<Project>();
      if (r.error || !r.data) throw r.error ?? new Error("Project tidak dikembalikan.");
      const saved = r.data;
      for (const uid of form.extra) { if (uid === form.owner) continue; const a = await supabase.rpc("project_add_member", { p_project: saved.id, p_user: uid, p_role: "anggota" }); if (a.error) throw a.error; }
      setProjects((old) => [...old, saved]); await refreshRoster();
      setNewOpen(false); setView("board"); setTeam("all"); setMember("all"); setDeadline("semua");
    }, "Project baru tersimpan.", "Project belum dibuat.");
  }
  async function patchProject(p: Project, patch: Partial<Pick<Project, "status" | "progress" | "archived" | "title" | "deadline">>, label: string) {
    if (!writable || !canArchive(p) && !(p.user_id === me.id || canManage(p))) return;
    await run(async () => {
      const r = await supabase.from("projects").update(patch).eq("id", p.id).eq("updated_at", p.updated_at).is("request_id", null).select(PROJECT_FIELDS).single<Project>();
      if (r.error || !r.data) throw r.error ?? new Error("Project berubah atau tidak dapat diakses.");
      const saved = r.data; setProjects((old) => old.map((x) => (x.id === p.id ? saved : x)));
    }, label, "Project belum tersimpan.");
  }
  async function patchRequestMetadata(p: Project, patch: {title?:string; requested_deadline?:string|null}) {
    if(!writable||!requestDetail?.canEditMetadata||p.request_id!==requestDetail.id)return;
    if(patch.title && patch.title.length>200){setMessage("Judul request maksimal 200 karakter.");return;}
    await run(async()=>{
      const r=await supabase.from("marketing_requests").update(patch).eq("id",requestDetail.id).eq("updated_at",requestDetail.updatedAt!).select("id").single();
      if(r.error||!r.data)throw r.error??Error("Request berubah. Muat ulang.");
      router.refresh();
    },"Request diperbarui.","Request belum tersimpan.");
  }
  async function archiveOne(p: Project, value: boolean) {
    if (!(await confirm({ title: value ? "Arsipkan project?" : "Keluarkan dari arsip?", message: `"${p.title}" ${value ? "akan dipindah ke tab Arsip." : "akan kembali ke daftar aktif."}`, confirmLabel: value ? "Arsipkan" : "Keluarkan" }))) return;
    await patchProject(p, { archived: value }, value ? "Project diarsipkan." : "Project dikembalikan.");
  }
  async function archiveDone() {
    const ids = doneUnarchived.map((p) => p.id);
    if (!ids.length || !writable) return;
    if (!(await confirm({ title: "Arsipkan semua project selesai?", message: `${ids.length} project selesai pada daftar saat ini akan dipindah ke Arsip. Data tidak dihapus.`, confirmLabel: "Arsipkan semua" }))) return;
    await run(async () => {
      const r = await supabase.from("projects").update({ archived: true }).in("id", ids).is("request_id", null).select(PROJECT_FIELDS);
      if (r.error) throw r.error;
      const saved = (r.data ?? []) as unknown as Project[]; const map = new Map(saved.map((x) => [x.id, x]));
      setProjects((old) => old.map((x) => map.get(x.id) ?? x));
    }, `${ids.length} project diarsipkan.`, "Pengarsipan belum berhasil.");
  }
  async function deleteProject(p: Project) {
    if (!writable || !canDelete(p)) return;
    if (!(await confirm({ title: p.request_id ? "Hapus request & project?" : "Hapus project?", message: p.request_id ? `"${p.title}" beserta request, project, tugas, anggota, dokumen, diskusi, dan QC terkait akan dihapus permanen dari kedua menu dan tracking.` : `"${p.title}" beserta tugas, anggota, dan dokumennya akan dihapus permanen. Pilih Arsipkan bila hanya ingin menyembunyikannya.`, confirmLabel: "Hapus permanen", danger: true }))) return;
    await run(async () => {
      if(p.request_id){ const r=await supabase.rpc("delete_marketing_request",{p_request:p.request_id}); if(r.error||r.data!==true)throw r.error??Error("Request belum terhapus."); }
      else { const r = await supabase.from("projects").delete().eq("id", p.id).select("id"); if (r.error) throw r.error; if (!r.data?.length) throw new Error("Project tidak terhapus. Mungkin kamu tidak punya izin."); }
      closeProject();
      setProjects((old) => old.filter((x) => x.id !== p.id));
      setTasks((old) => old.filter((t) => t.project_id !== p.id));
      setRoster((old) => old.filter((x) => x.project_id !== p.id));
    }, "Project dihapus.", "Project belum terhapus.");
  }
  async function addMember(p: Project) {
    if (!memberPick) return;
    await run(async () => { const r = await supabase.rpc("project_add_member", { p_project: p.id, p_user: memberPick, p_role: "anggota" }); if (r.error) throw r.error; await refreshRoster(); setMemberPick(""); }, "Anggota ditambahkan.", "Anggota belum ditambahkan.");
  }
  async function removeMember(p: Project, r: ProjectRosterRow) {
    if (!(await confirm({ title: "Lepas anggota dari project?", message: `${r.nickname} dilepas dari "${p.title}". Tugas yang ia pegang menjadi tanpa PIC.`, confirmLabel: "Lepas", danger: true }))) return;
    await run(async () => {
      const x = await supabase.rpc("project_remove_member", { p_project: p.id, p_user: r.user_id }); if (x.error) throw x.error;
      setTasks((old) => old.map((t) => (t.project_id === p.id && t.pic_id === r.user_id ? { ...t, pic_id: null } : t))); await refreshRoster();
    }, "Anggota dilepas.", "Anggota belum dilepas.");
  }
  async function refreshTaskProject(id:string){
    const [a,b]=await Promise.all([supabase.from("project_tasks").select(PROJECT_TASK_FIELDS).eq("project_id",id).returns<ProjectTask[]>(),supabase.from("projects").select(PROJECT_FIELDS).eq("id",id).single<Project>()]);
    if(a.error||b.error||!b.data)throw a.error??b.error??Error("Data project belum dimuat ulang.");
    setTasks(old=>[...old.filter(t=>t.project_id!==id),...(a.data??[])]);onDocSaved(b.data);
  }
  async function addTask(p: Project, parent: ProjectTask | null, title: string, pic: string, due: string) {
    const t = title.trim();
    if (!t) return setMessage("Judul tugas wajib diisi.");
    await run(async () => {
      const r = await supabase.from("project_tasks").insert({ project_id: p.id, parent_id: parent?.id ?? null, title: t, pic_id: pic || null, deadline: due || null, sort_order: tasks.filter((x) => x.project_id === p.id).length }).select(PROJECT_TASK_FIELDS).single<ProjectTask>();
      if (r.error || !r.data) throw r.error ?? new Error("Tugas tidak dikembalikan.");
      await refreshTaskProject(p.id);
    }, parent ? "Subtugas ditambahkan." : "Tugas ditambahkan.", "Tugas belum tersimpan.");
  }
  async function patchTask(t: ProjectTask, patch: Partial<Pick<ProjectTask, "status" | "progress" | "pic_id" | "deadline" | "title" | "sort_order">>) {
    await run(async () => {
      const r = await supabase.from("project_tasks").update(patch).eq("id", t.id).eq("updated_at", t.updated_at).select(PROJECT_TASK_FIELDS).single<ProjectTask>();
      if (r.error || !r.data) throw r.error ?? new Error("Tugas berubah atau tidak dapat diakses.");
      await refreshTaskProject(t.project_id);
    }, "Tugas diperbarui.", "Tugas belum tersimpan.");
  }
  async function deleteTask(t: ProjectTask) {
    if (!(await confirm({ title: "Hapus tugas?", message: `"${t.title}" dan subtugasnya akan dihapus.`, confirmLabel: "Hapus", danger: true }))) return;
    await run(async () => { const r = await supabase.from("project_tasks").delete().eq("id", t.id); if (r.error) throw r.error; await refreshTaskProject(t.project_id); }, "Tugas dihapus.", "Tugas belum terhapus.");
  }
  const dueNote = (p: Project) => { if (!p.deadline || p.status === "selesai") return null; const n = diffDays(today, p.deadline); return n < 0 ? <span className="text-[11px] text-[var(--s3-bad)]">Terlambat {-n} hari</span> : n <= 2 ? <span className="text-[11px] text-[var(--s3-warn)]">{n === 0 ? "Hari ini" : `${n} hari lagi`}</span> : null; };

  function openNew(status: ProjectStatus = "belum_mulai") {
    setForm({ title: "", owner: owners.find((o) => o.id === member)?.id ?? owners.find((o) => o.id === me.id)?.id ?? owners[0]?.id ?? "", status, deadline: "", extra: [] }); setFormError(""); setNewOpen(true);
  }
  const candidates = (p: Project) => members.filter((m) => m.active && !rosterOf(p.id).some((r) => r.user_id === m.id));

  const pill = (active: boolean) => `inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${active ? "bg-[var(--s3-card)] text-[var(--s3-text)] shadow-sm ring-1 ring-[var(--s3-border)]" : "text-[var(--s3-muted)] hover:bg-[var(--s3-nested)] hover:text-[var(--s3-text)]"}`;
  const filtered = member !== "all" || deadline !== "semua" || sort !== "deadline";
  const detailBody = selected && (() => {
      const p = selected; const manage = canManage(p); const ts = tasks.filter((t) => t.project_id === p.id); const top = ts.filter((t) => !t.parent_id);
      const editProps = (manage || p.user_id === me.id) && writable && !p.request_id;
      const nodes=fromProjectTasks(ts);const doneTop=nodes.filter(t=>taskValue(t)===100).length;
      const taskById=(id:string)=>ts.find(t=>t.id===id);
      const canStructure=manage||p.user_id===me.id;
      const model:TaskControls={nodes,busy:saving,error:message,canAdd:()=>writable&&canStructure,canEdit:id=>writable&&(manage||taskById(id)?.pic_id===me.id),canRename:id=>writable&&(manage||(p.user_id===me.id&&taskById(id)?.pic_id===me.id)),canDelete:id=>writable&&(manage||(p.user_id===me.id&&taskById(id)?.pic_id===me.id)),add:(parent,title)=>{const par=parent?taskById(parent)??null:null;void addTask(p,par,title,manage?(p.team_id===me.team_id||me.role==="super_admin"?p.user_id:""):me.id,"");},patch:(id,patch)=>{const t=taskById(id);if(t)void patchTask(t,patch);},remove:id=>{const t=taskById(id);if(t)void deleteTask(t);}};
      const computedProgress=totalTaskProgress(nodes)??p.progress;
      const sisa = p.deadline ? diffDays(today, p.deadline) : null;
      const countdown = p.status === "selesai" ? <span className="text-[var(--s3-ok)]">Selesai</span>
        : sisa === null ? <span className={muted}>Empty</span>
        : sisa < 0 ? <span className="font-semibold text-[var(--s3-bad)]">{-sisa} hari melebihi deadline</span>
        : sisa === 0 ? <span className="font-semibold text-[var(--s3-warn)]">Deadline hari ini</span>
        : <span className={sisa <= 2 ? "font-semibold text-[var(--s3-warn)]" : ""}>{sisa} hari lagi</span>;
      return <div className="mx-auto w-full max-w-[740px]">
        <ProjectTitle key={p.request_id?`${p.id}-${p.title}`:p.id} value={p.title} disabled={!(editProps||requestDetail?.canEditMetadata) || saving} onSave={(title) => p.request_id ? void patchRequestMetadata(p,{title}) : void patchProject(p, { title }, "Nama project tersimpan.")} />
        {requestDetail?.qc}

        {/* Dua status utama di atas, sama dengan Status Naskah / Status Konten */}
        <DetailSummary>
          <DetailSummaryField icon={CircleDot} label="Status">{editProps
            ? <NotionSelect label="Status project" value={p.status} options={BOARD.map((c) => ({ value: c, label: STATUS_LABEL[c], tone: STATUS_TONE[c] }))} onChange={(v) => { if (v && v !== p.status) void patchProject(p, { status: v as ProjectStatus }, "Status project tersimpan."); }} />
            : <span className="inline-block px-1.5 py-1"><NTag tone={STATUS_TONE[p.status]}>{requestDetail?.statusLabel??STATUS_LABEL[p.status]}</NTag></span>}</DetailSummaryField>
          <DetailSummaryField icon={CalendarDays} label="Deadline">{(editProps||requestDetail?.canEditMetadata)
            ? <NotionDate label="Deadline project" value={p.deadline ?? ""} onChange={(v) => { const d = v ? v.slice(0, 10) : null; if (d !== p.deadline) { if(p.request_id)void patchRequestMetadata(p,{requested_deadline:d}); else void patchProject(p, { deadline: d }, "Deadline tersimpan."); } }} />
            : <span className="block px-1.5 py-1">{p.deadline ? formatDate(p.deadline) : <span className={muted}>Empty</span>}</span>}</DetailSummaryField>
        </DetailSummary>

        {/* Properties */}
        <DetailProperties>
          <PropRow icon={UserRound} label="PIC utama"><span className="flex items-center gap-2 px-1.5"><Avatar name={nick(p.user_id)} src={photo(p.user_id)} size={22} />{nick(p.user_id)}</span></PropRow>
          <PropRow icon={Users} label="Anggota"><div className="space-y-1 px-1.5 py-1">
            <ul className="flex flex-wrap gap-x-3 gap-y-1.5">{rosterOf(p.id).map((r) => <li key={r.user_id} className="group flex items-center gap-1.5"><Avatar name={r.nickname} src={photo(r.user_id)} size={22} /><span>{r.nickname}</span><span className={`text-[11px] ${muted}`}>{r.team_name ?? "Tanpa tim"}{r.member_role === "pemilik" ? " · PIC" : r.member_role === "pengelola" ? " · Pengelola" : ""}</span>{manage && writable && r.member_role !== "pemilik" && (me.role === "super_admin" || members.some((m) => m.id === r.user_id && m.team_id === me.team_id)) && <button type="button" aria-label={`Lepas ${r.nickname}`} title="Lepas dari project" onClick={() => removeMember(p, r)} className="grid size-6 place-items-center rounded text-[var(--s3-muted)] hover:bg-[var(--s3-nested)] hover:text-[var(--s3-bad)]"><X className="size-3.5" /></button>}</li>)}</ul>
            {lintas(p.id) && <span className="inline-block rounded-full bg-[var(--s3-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--s3-action-text)]">Lintas divisi</span>}
            {manage && writable && candidates(p).length > 0 && <div className="flex flex-wrap items-center gap-2 pt-1"><Select value={memberPick || undefined} onValueChange={setMemberPick}><SelectTrigger aria-label="Tambah anggota project" className="h-8 min-w-[180px] text-[13px]"><SelectValue placeholder="+ Tambah anggota" /></SelectTrigger><SelectContent>{candidates(p).map((m) => <SelectItem key={m.id} value={m.id}>{m.nickname}{teams.find((t) => t.id === m.team_id) ? ` · ${teams.find((t) => t.id === m.team_id)!.name}` : ""}</SelectItem>)}</SelectContent></Select>{memberPick && <Button size="sm" variant="secondary" disabled={saving} onClick={() => addMember(p)}>Tambah</Button>}</div>}
            {me.role === "leader" && manage && <p className={`text-[11px] ${muted}`}>Leader hanya dapat menambah anggota timnya sendiri; lintas divisi diatur SPV.</p>}
          </div></PropRow>
          <PropRow icon={Hourglass} label="Countdown"><span className="px-1.5">{countdown}</span></PropRow>
          <PropRow icon={TrendingUp} label="Progress"><div className="w-full max-w-[280px] px-1.5"><Bar value={computedProgress} /></div></PropRow>
          <PropRow icon={ListChecks} label="Tugas selesai"><span className="s3-tnum px-1.5">{doneTop}/{top.length}</span></PropRow>
          <PropRow icon={Archive} label="Arsip"><label className="flex h-8 items-center px-1.5"><input type="checkbox" aria-label="Arsipkan project" className="size-4 cursor-pointer accent-[var(--s3-action)] disabled:cursor-default" checked={p.archived} disabled={!canArchive(p) || !writable || saving} onChange={() => archiveOne(p, !p.archived)} /></label></PropRow>
        </DetailProperties>
        {requestDetail?.info}
        {canDelete(p) && writable && <div className="mt-4 flex flex-wrap items-center gap-3"><Button type="button" size="sm" variant="danger" disabled={saving} onClick={() => deleteProject(p)}><Trash2 className="size-4" />{p.request_id?"Hapus request & project":"Hapus project"}</Button></div>}

        <section className="mt-8" aria-label="Tugas project">
          <ProjectTaskCards key={p.id} model={model} />
        </section>

        {message && <p role="status" className={`mt-3 text-[11px] ${muted}`}>{message}</p>}

        {/* Isi bebas ala naskah/Notion: tulis apa pun, gambar, video, link */}
        <ProjectTaskContext.Provider value={model}>{p.request_id ? (requestDetail?.document ?? <Link href={`/preview-dashboard/request-v3/${p.request_id}`}>Buka detail request & project</Link>) : <ProjectDocument key={p.id} supabase={supabase} project={p} meId={me.id} canEdit={writable && canEditDoc(p)} onSaved={onDocSaved} variant="page" />}</ProjectTaskContext.Provider>

      </div>; })();
  return <section id="project" aria-label="Project" className="space-y-3 scroll-mt-20">
    {!fullProjectPage&&(!requestDetail || !requestDetail.hideBoard) && <>
    {/* Satu bar ala To-do: tampilan + tim di kiri, filter + Baru di kanan */}
    <div className="flex flex-wrap items-center gap-2 min-h-10">
      <div className="flex items-center gap-1">{([{ id: "board", label: "Board", icon: LayoutGrid }, { id: "table", label: "Tabel", icon: List }, { id: "archive", label: `Arsip (${archived.length})`, icon: Archive }] as const).map((t) => <button key={t.id} type="button" aria-pressed={view === t.id} className={pill(view === t.id)} onClick={() => setView(t.id)}><t.icon className="size-4" aria-hidden />{t.label}</button>)}</div>
      {me.role === "super_admin" && teams.length > 1 && <><span className="mx-1 h-5 w-px bg-[var(--s3-border)]" aria-hidden /><div className="flex items-center gap-1">{[{ id: "all", name: "Semua tim" }, ...teams].map((t) => <button key={t.id} type="button" aria-pressed={team === t.id} className={pill(team === t.id)} onClick={() => { setTeam(t.id); setMember("all"); }}>{t.name}</button>)}</div></>}
      <div className="ml-auto flex items-center gap-1.5">
        <span role="status" className={`mr-1 text-[12px] ${muted}`}>{display.length} project{message ? ` · ${message}` : ""}</span>
        <button type="button" aria-label="Filter & urutan" title="Filter & urutan" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((v) => !v)} className={`relative size-8 grid place-items-center rounded-md transition-colors cursor-pointer hover:bg-[var(--s3-nested)] ${filtersOpen || filtered ? "text-[var(--s3-action-text)]" : "text-[var(--s3-muted)] hover:text-[var(--s3-text)]"}`}><SlidersHorizontal className="size-4" />{filtered && <span className="absolute right-1 top-1 size-1.5 rounded-full bg-[var(--s3-action)]" aria-hidden />}</button>
        {doneUnarchived.length > 0 && writable && <Button variant="ghost" size="sm" disabled={saving} onClick={archiveDone} title="Arsipkan semua project selesai"><Archive className="size-4" />Arsipkan selesai ({doneUnarchived.length})</Button>}
        {owners.length > 0 && writable && <button type="button" onClick={() => openNew()} className="ml-1 inline-flex items-center gap-1 h-8 pl-2.5 pr-3 rounded-lg bg-[var(--s3-action)] hover:bg-[var(--s3-action-hover)] text-[var(--s3-on-action)] text-sm font-bold transition-colors cursor-pointer"><Plus className="size-4" strokeWidth={2.5} aria-hidden />Baru</button>}
      </div>
    </div>
    {filtersOpen && <div className="flex flex-wrap items-center gap-2">
      {members.length > 1 && <Select value={member} onValueChange={setMember}><SelectTrigger aria-label="Filter anggota project"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Semua anggota</SelectItem>{members.filter((m) => team === "all" || m.team_id === team).map((p) => <SelectItem key={p.id} value={p.id}>{p.nickname}</SelectItem>)}</SelectContent></Select>}
      <Select value={deadline} onValueChange={(v) => setDeadline(v as DeadlineFilter)}><SelectTrigger aria-label="Filter deadline"><SelectValue /></SelectTrigger><SelectContent>{(Object.keys(DEADLINE_FILTER_LABEL) as DeadlineFilter[]).map((k) => <SelectItem key={k} value={k}>{DEADLINE_FILTER_LABEL[k]}</SelectItem>)}</SelectContent></Select>
      {deadline === "rentang" && <><DateField ariaLabel="Deadline dari" placeholder="Dari" value={range.from} onChange={(v) => setRange((r) => ({ ...r, from: v }))} className="w-40" /><DateField ariaLabel="Deadline sampai" placeholder="Sampai" value={range.to} onChange={(v) => setRange((r) => ({ ...r, to: v }))} className="w-40" /></>}
      <Select value={sort} onValueChange={(v) => setSort(v as ProjectSort)}><SelectTrigger aria-label="Urutkan project"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="deadline">Deadline terdekat</SelectItem><SelectItem value="manual">Urutan manual</SelectItem></SelectContent></Select>
      {filtered && <Button variant="ghost" size="sm" onClick={() => { setMember("all"); setDeadline("semua"); setSort("deadline"); }}>Reset</Button>}
    </div>}
    {view === "table" ? <Card className="min-w-0 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-[13px]"><thead className="bg-[var(--s3-nested)] text-[var(--s3-muted)]"><tr>{["Project", "PIC", "Anggota", "Progress", "Deadline", "Status"].map((n) => <th key={n} className="px-3 py-3 text-left font-medium">{n}</th>)}</tr></thead><tbody>{display.map((p) => <tr key={p.id} className="border-t border-[var(--s3-border)]"><td className="p-3"><Button variant="link" className="h-auto whitespace-normal px-0 text-left" data-open-href={`/preview-dashboard/weekly-target-v3/${p.id}`} onClick={() => openProject(p)}>{p.title || "Tanpa judul"}</Button></td><td>{nick(p.user_id)}</td><td>{rosterOf(p.id).length}{lintas(p.id) ? " · lintas divisi" : ""}</td><td className="min-w-[105px] pr-3"><Bar value={p.progress} /></td><td>{p.deadline ? formatDate(p.deadline) : "—"}</td><td>{STATUS_LABEL[p.status]}{p.archived && <span className={`ml-1 text-[11px] ${muted}`}>· Arsip</span>}</td></tr>)}</tbody></table>{!display.length && <p className={`p-6 text-center text-sm ${muted}`}>Belum ada project.</p>}</div></Card> :
      <div className="grid min-w-0 items-start gap-3 md:grid-cols-2 xl:grid-cols-4">{BOARD.map((c) => <section key={c} aria-label={STATUS_LABEL[c]} className="s3-nested min-w-0 space-y-3 p-3"><header className="flex items-center gap-2 px-1"><h3 className="text-[13px] font-semibold">{STATUS_LABEL[c]}</h3><span className={`ml-auto text-[12px] ${muted}`}>{display.filter((p) => p.status === c).length}</span></header>
        {display.filter((p) => p.status === c).map((p) => { const ts = tasks.filter((t) => t.project_id === p.id && !t.parent_id); return <Card key={p.id} className="space-y-3 rounded-[14px] p-3.5">
          <button type="button" className="s3-focus block w-full cursor-pointer text-left text-[14px] font-semibold" data-open-href={`/preview-dashboard/weekly-target-v3/${p.id}`} onClick={() => openProject(p)}>{p.title || "Tanpa judul"}</button>
          <Bar value={p.progress} />
          <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] ${muted}`}>{ts.length > 0 && <span>Tugas {ts.filter((t) => t.status === "selesai").length}/{ts.length}</span>}{lintas(p.id) && <span className="rounded-full bg-[var(--s3-soft)] px-2 py-0.5 text-[var(--s3-action-text)]">Lintas divisi</span>}<span className="flex items-center gap-1"><Users className="size-3" />{rosterOf(p.id).length}</span></div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--s3-border)] pt-3"><div className="flex min-w-0 items-center gap-1.5"><Avatar name={nick(p.user_id)} src={photo(p.user_id)} size={23} /><span className="truncate text-[12px]">{nick(p.user_id)}</span></div><span className={`text-[12px] ${muted}`}>{p.deadline ? formatDate(p.deadline) : "—"}</span>{dueNote(p)}</div>
          {canArchive(p) && writable && p.archived && <div className="flex flex-wrap gap-2"><Button variant="secondary" size="sm" disabled={saving} onClick={() => archiveOne(p, false)}><ArchiveRestore className="size-4" />Keluarkan dari arsip</Button>{canDelete(p) && <Button variant="ghost" size="sm" disabled={saving} onClick={() => deleteProject(p)} className="text-[var(--s3-bad)]"><Trash2 className="size-4" />Hapus</Button>}</div>}
        </Card>; })}
        {!display.some((p) => p.status === c) && <p className={`p-3 text-center text-xs ${muted}`}>Kosong</p>}
      </section>)}</div>}

    </>}
    {(fullProjectPage||requestDetail?.fullPage) ? <div className="mx-auto max-w-[960px] px-5 py-6"><Link href={requestDetail?.closeHref??"/preview-dashboard/project-v3"} className="mb-4 inline-flex text-sm text-[var(--s3-action-text)]">Kembali</Link>{detailBody}</div> : <Dialog open={!!selected} onOpenChange={(o) => { if (!o && !busy.current) closeProject(); }}><DialogContent open={!!selected} bare title={selected?.title || "Detail project"} description="Detail, progres, tugas, dan dokumen project" size="lg" className="lg:w-[960px] lg:max-w-[960px]"
      actions={selected && (requestDetail || canManage(selected) || selected.user_id === me.id) ? <Link href={requestDetail?.fullHref??`/preview-dashboard/weekly-target-v3/${selected.id}`} aria-label="Buka sebagai halaman penuh" title="Buka sebagai halaman penuh" className="s3-focus grid size-10 place-items-center rounded-xl text-[var(--s3-muted)] hover:bg-[var(--s3-soft)] hover:text-[var(--s3-text)]"><Maximize2 className="size-4" aria-hidden /></Link> : null}>{detailBody}</DialogContent></Dialog>}

    <Dialog open={!requestDetail && newOpen} onOpenChange={(o) => { if (!busy.current) setNewOpen(o); }}><DialogContent open={!requestDetail && newOpen} title="Project baru" size="lg" className="lg:w-[560px]"><form noValidate className="space-y-3" onSubmit={(e) => { e.preventDefault(); createProject(); }}>
      <label className="block space-y-1 text-sm">Nama project<Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></label>
      <Select value={form.owner} onValueChange={(v) => setForm((f) => ({ ...f, owner: v, extra: f.extra.filter((x) => x !== v) }))}><SelectTrigger aria-label="PIC utama"><SelectValue placeholder="PIC utama" /></SelectTrigger><SelectContent>{owners.map((m) => <SelectItem key={m.id} value={m.id}>{m.nickname}</SelectItem>)}</SelectContent></Select>
      <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v as ProjectStatus }))}><SelectTrigger aria-label="Status awal"><SelectValue /></SelectTrigger><SelectContent>{COLUMNS.map((c) => <SelectItem key={c} value={c}>{STATUS_LABEL[c]}</SelectItem>)}</SelectContent></Select>
      <DateField ariaLabel="Deadline project" placeholder="Deadline (opsional)" value={form.deadline} onChange={(v) => setForm((f) => ({ ...f, deadline: v }))} />
      {me.role !== "member" && <fieldset className="space-y-1"><legend className="text-sm">Anggota tambahan (PIC lain){me.role === "leader" ? " — timmu" : " — boleh lintas divisi"}</legend><div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-[var(--s3-border)] p-2">{members.filter((m) => m.active && m.id !== form.owner).map((m) => <label key={m.id} className="flex cursor-pointer items-center gap-2 text-[13px]"><input type="checkbox" className="size-4 accent-[var(--s3-action)]" checked={form.extra.includes(m.id)} onChange={(e) => setForm((f) => ({ ...f, extra: e.target.checked ? [...f.extra, m.id] : f.extra.filter((x) => x !== m.id) }))} />{m.nickname}<span className={`text-[11px] ${muted}`}>{teams.find((t) => t.id === m.team_id)?.name ?? ""}</span></label>)}</div></fieldset>}
      {formError && <p role="alert" className="text-[12px] text-[var(--s3-bad)]">{formError}</p>}{message && <p role="status" className={`text-[12px] ${muted}`}>{message}</p>}
      <Button type="submit" disabled={saving}>{saving ? "Menyimpan…" : "Buat project"}</Button></form></DialogContent></Dialog>
    {confirmDialog}
  </section>;
}

/** Baris properti ala Notion: ikon + nama di kiri, nilai di kanan (sama dengan halaman naskah). */
/** Judul besar yang bisa diketik langsung; disimpan saat keluar dari kolom atau Enter. */
function ProjectTitle({ value, disabled, onSave }: { value: string; disabled: boolean; onSave: (title: string) => void }) {
  const [draft, setDraft] = useState(value);
  const commit = () => { const t = draft.replace(/\s+/g, " ").trim(); if (!t || t.length > 300) { setDraft(value); return; } if (t !== value) onSave(t); };
  return <textarea rows={1} aria-label="Nama project" value={draft} readOnly={disabled} placeholder="Tanpa judul"
    ref={(el) => { if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } }}
    onChange={(e) => setDraft(e.target.value.replace(/\n/g, " "))} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } if (e.key === "Escape") { setDraft(value); } }}
    className="block w-full resize-none overflow-hidden break-words rounded-none border-0 !bg-transparent p-0 text-[30px] font-bold leading-tight tracking-tight text-[var(--s3-text)] !shadow-none placeholder:text-[var(--s3-muted)] focus-visible:outline-none sm:text-[40px]" />;
}
