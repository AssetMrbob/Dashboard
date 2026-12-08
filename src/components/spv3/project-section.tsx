"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Archive, ArchiveRestore, ExternalLink, LayoutGrid, List, Plus, SlidersHorizontal, Trash2, Users } from "lucide-react";
import { ProjectDocument } from "@/components/spv3/project-doc";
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

const COLUMNS: ProjectStatus[] = ["belum_mulai", "berjalan", "selesai"];
const muted = "text-[var(--s3-muted)]";
type View = "board" | "table" | "archive";
type Props = { me: Profile; members: Profile[]; teams: Team[]; initial: Project[]; initialTasks: ProjectTask[]; initialRoster: ProjectRosterRow[]; today: string; operational: boolean;
  /** Project yang langsung dibuka (dari tautan notifikasi ?p=). */
  initialOpen?: string | null };

function Bar({ value }: { value: number }) {
  return <div className="flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--s3-track)]"><div className="h-full rounded-full bg-[var(--s3-brand)] transition-[width] duration-300" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div><span className="s3-tnum w-10 text-right text-[12px] font-medium">{value}%</span></div>;
}

/** Project & tugas mingguan lintas divisi, tampil di bawah To-do (REV-005/006). Hak akses ditegakkan RLS/RPC; UI hanya menyembunyikan aksi. */
export function ProjectSection({ me, members, teams, initial, initialTasks, initialRoster, today, operational, initialOpen = null }: Props) {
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
  const [taskForm, setTaskForm] = useState({ title: "", pic: "", deadline: "" });
  const [memberPick, setMemberPick] = useState("");
  const [formError, setFormError] = useState("");

  const names = useMemo(() => { const m = new Map<string, Profile | { nickname: string; avatar_url: null }>(); members.forEach((x) => m.set(x.id, x)); roster.forEach((r) => { if (!m.has(r.user_id)) m.set(r.user_id, { nickname: r.nickname, avatar_url: null }); }); return m; }, [members, roster]);
  const nick = (id: string | null) => (id ? names.get(id)?.nickname ?? "—" : "—");
  const photo = (id: string | null) => (id ? names.get(id)?.avatar_url ?? null : null);
  const rosterOf = (pid: string) => roster.filter((r) => r.project_id === pid);
  const lintas = (pid: string) => new Set(rosterOf(pid).map((r) => r.team_id).filter(Boolean)).size > 1;
  const canManage = (p: Project) => me.role === "super_admin" || (me.role === "leader" && (p.team_id === me.team_id || rosterOf(p.id).some((r) => r.user_id === me.id && r.member_role === "pengelola")));
  const canArchive = (p: Project) => !p.request_id && (canManage(p) || p.user_id === me.id);
  // Sama dengan RLS projects_delete/update (can_access): SPV, PIC utama, Leader tim project. Project dari request tidak bisa dihapus.
  const canDelete = (p: Project) => !p.request_id && (me.role === "super_admin" || p.user_id === me.id || (me.role === "leader" && !!me.team_id && p.team_id === me.team_id));
  const canEditDoc = (p: Project) => me.role === "super_admin" || p.user_id === me.id || (me.role === "leader" && !!me.team_id && p.team_id === me.team_id);
  const owners = members.filter((m) => m.active && (me.role === "super_admin" || m.id === me.id || (me.role === "leader" && m.team_id === me.team_id)));
  const writable = operational;

  const visible = useMemo(() => projects.filter((p) => (team === "all" || p.team_id === team || rosterOf(p.id).some((r) => r.team_id === team)) && (member === "all" || p.user_id === member || rosterOf(p.id).some((r) => r.user_id === member)) && matchesDeadline(p, deadline, today, range)), // eslint-disable-line react-hooks/exhaustive-deps
    [projects, team, member, deadline, range, today, roster]);
  const live = sortProjects(visible.filter((p) => !p.archived), sort);
  const archived = sortProjects(visible.filter((p) => p.archived), sort);
  const display = view === "archive" ? archived : view === "table" ? sortProjects(visible, sort) : live;
  const selected = projects.find((p) => p.id === detail);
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
  async function patchProject(p: Project, patch: Partial<Pick<Project, "status" | "progress" | "archived">>, label: string) {
    if (!writable || !canArchive(p) && !(p.user_id === me.id || canManage(p))) return;
    await run(async () => {
      const r = await supabase.from("projects").update(patch).eq("id", p.id).eq("updated_at", p.updated_at).is("request_id", null).select(PROJECT_FIELDS).single<Project>();
      if (r.error || !r.data) throw r.error ?? new Error("Project berubah atau tidak dapat diakses.");
      const saved = r.data; setProjects((old) => old.map((x) => (x.id === p.id ? saved : x)));
    }, label, "Project belum tersimpan.");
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
    if (!(await confirm({ title: "Hapus project?", message: `"${p.title}" beserta tugas, anggota, dan dokumennya akan dihapus permanen. Pilih Arsipkan bila hanya ingin menyembunyikannya.`, confirmLabel: "Hapus permanen", danger: true }))) return;
    await run(async () => {
      const r = await supabase.from("projects").delete().eq("id", p.id).select("id");
      if (r.error) throw r.error;
      if (!r.data?.length) throw new Error("Project tidak terhapus. Mungkin kamu tidak punya izin.");
      setDetail(null);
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
  async function addTask(p: Project, parent: ProjectTask | null, title: string, pic: string, due: string) {
    const t = title.trim();
    if (!t) return setMessage("Judul tugas wajib diisi.");
    await run(async () => {
      const r = await supabase.from("project_tasks").insert({ project_id: p.id, parent_id: parent?.id ?? null, title: t, pic_id: pic || null, deadline: due || null, sort_order: tasks.filter((x) => x.project_id === p.id).length }).select(PROJECT_TASK_FIELDS).single<ProjectTask>();
      if (r.error || !r.data) throw r.error ?? new Error("Tugas tidak dikembalikan.");
      const saved = r.data; setTasks((old) => [...old, saved]); if (!parent) setTaskForm({ title: "", pic: taskForm.pic, deadline: "" });
    }, parent ? "Subtugas ditambahkan." : "Tugas ditambahkan.", "Tugas belum tersimpan.");
  }
  async function patchTask(t: ProjectTask, patch: Partial<Pick<ProjectTask, "status" | "progress" | "pic_id" | "deadline">>) {
    await run(async () => {
      const r = await supabase.from("project_tasks").update(patch).eq("id", t.id).eq("updated_at", t.updated_at).select(PROJECT_TASK_FIELDS).single<ProjectTask>();
      if (r.error || !r.data) throw r.error ?? new Error("Tugas berubah atau tidak dapat diakses.");
      const saved = r.data; setTasks((old) => old.map((x) => (x.id === t.id ? saved : x)));
    }, "Tugas diperbarui.", "Tugas belum tersimpan.");
  }
  async function deleteTask(t: ProjectTask) {
    if (!(await confirm({ title: "Hapus tugas?", message: `"${t.title}" dan subtugasnya akan dihapus.`, confirmLabel: "Hapus", danger: true }))) return;
    await run(async () => { const r = await supabase.from("project_tasks").delete().eq("id", t.id); if (r.error) throw r.error; setTasks((old) => old.filter((x) => x.id !== t.id && x.parent_id !== t.id)); }, "Tugas dihapus.", "Tugas belum terhapus.");
  }
  const dueNote = (p: Project) => { if (!p.deadline || p.status === "selesai") return null; const n = diffDays(today, p.deadline); return n < 0 ? <span className="text-[11px] text-[var(--s3-bad)]">Terlambat {-n} hari</span> : n <= 2 ? <span className="text-[11px] text-[var(--s3-warn)]">{n === 0 ? "Hari ini" : `${n} hari lagi`}</span> : null; };

  function openNew(status: ProjectStatus = "belum_mulai") {
    setForm({ title: "", owner: owners.find((o) => o.id === member)?.id ?? owners.find((o) => o.id === me.id)?.id ?? owners[0]?.id ?? "", status, deadline: "", extra: [] }); setFormError(""); setNewOpen(true);
  }
  const picOptions = (p: Project) => rosterOf(p.id).filter((r) => me.role === "super_admin" || r.user_id === me.id || members.some((m) => m.id === r.user_id && m.team_id === me.team_id));
  const candidates = (p: Project) => members.filter((m) => m.active && !rosterOf(p.id).some((r) => r.user_id === m.id));

  const renderTask = (p: Project, t: ProjectTask, sub = false) => {
    const mine = t.pic_id === me.id; const manage = canManage(p); const editable = manage || mine; const full = manage || (p.user_id === me.id && mine);
    return <div key={t.id} className={`space-y-2 rounded-xl border border-[var(--s3-border)] p-3 ${sub ? "ml-5 bg-[var(--s3-nested)]" : "bg-[var(--s3-card)]"}`}>
      <div className="flex flex-wrap items-center gap-2"><strong className="min-w-0 flex-1 text-[13px]">{t.title}</strong>
        {full && writable && <Button variant="ghost" size="sm" className="size-8 px-0" aria-label={`Hapus ${t.title}`} onClick={() => deleteTask(t)}><Trash2 className="size-4" /></Button>}</div>
      <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] ${muted}`}><span>PIC: {nick(t.pic_id)}</span><span>Deadline: {t.deadline ? formatDate(t.deadline) : "—"}</span>{t.week_start && <span>Minggu {formatDate(t.week_start)}</span>}</div>
      <Bar value={t.progress} />
      {editable && writable && <div className="grid gap-2 sm:grid-cols-3">
        <Select value={t.status} disabled={saving} onValueChange={(v) => patchTask(t, { status: v as ProjectStatus })}><SelectTrigger aria-label={`Status ${t.title}`}><SelectValue /></SelectTrigger><SelectContent>{COLUMNS.map((c) => <SelectItem key={c} value={c}>{STATUS_LABEL[c]}</SelectItem>)}</SelectContent></Select>
        <Select value={String(Math.round(t.progress / 25) * 25)} disabled={saving} onValueChange={(v) => patchTask(t, { progress: Number(v) })}><SelectTrigger aria-label={`Progres ${t.title}`}><SelectValue /></SelectTrigger><SelectContent>{[0, 25, 50, 75, 100].map((n) => <SelectItem key={n} value={String(n)}>{n}%</SelectItem>)}</SelectContent></Select>
        {full && <DateField ariaLabel={`Deadline ${t.title}`} value={t.deadline ?? ""} disabled={saving} onChange={(v) => patchTask(t, { deadline: v || null })} />}
      </div>}
    </div>;
  };

  const pill = (active: boolean) => `inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${active ? "bg-[var(--s3-card)] text-[var(--s3-text)] shadow-sm ring-1 ring-[var(--s3-border)]" : "text-[var(--s3-muted)] hover:bg-[var(--s3-nested)] hover:text-[var(--s3-text)]"}`;
  const filtered = member !== "all" || deadline !== "semua" || sort !== "deadline";
  return <section id="project" aria-label="Project" className="space-y-3 scroll-mt-20">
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
    {view === "table" ? <Card className="min-w-0 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-[13px]"><thead className="bg-[var(--s3-nested)] text-[var(--s3-muted)]"><tr>{["Project", "PIC", "Anggota", "Progress", "Deadline", "Status"].map((n) => <th key={n} className="px-3 py-3 text-left font-medium">{n}</th>)}</tr></thead><tbody>{display.map((p) => <tr key={p.id} className="border-t border-[var(--s3-border)]"><td className="p-3"><Button variant="link" className="h-auto whitespace-normal px-0 text-left" onClick={() => setDetail(p.id)}>{p.title || "Tanpa judul"}</Button></td><td>{nick(p.user_id)}</td><td>{rosterOf(p.id).length}{lintas(p.id) ? " · lintas divisi" : ""}</td><td className="min-w-[105px] pr-3"><Bar value={p.progress} /></td><td>{p.deadline ? formatDate(p.deadline) : "—"}</td><td>{STATUS_LABEL[p.status]}{p.archived && <span className={`ml-1 text-[11px] ${muted}`}>· Arsip</span>}</td></tr>)}</tbody></table>{!display.length && <p className={`p-6 text-center text-sm ${muted}`}>Belum ada project.</p>}</div></Card> :
      <div className="grid min-w-0 items-start gap-3 lg:grid-cols-3">{COLUMNS.map((c) => <section key={c} aria-label={STATUS_LABEL[c]} className="s3-nested min-w-0 space-y-3 p-3"><header className="flex items-center gap-2 px-1"><h3 className="text-[13px] font-semibold">{STATUS_LABEL[c]}</h3><span className={`ml-auto text-[12px] ${muted}`}>{display.filter((p) => p.status === c).length}</span></header>
        {display.filter((p) => p.status === c).map((p) => { const ts = tasks.filter((t) => t.project_id === p.id && !t.parent_id); return <Card key={p.id} className="space-y-3 rounded-[14px] p-3.5">
          <button type="button" className="s3-focus block w-full cursor-pointer text-left text-[14px] font-semibold" onClick={() => setDetail(p.id)}>{p.title || "Tanpa judul"}</button>
          <Bar value={p.progress} />
          <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] ${muted}`}>{ts.length > 0 && <span>Tugas {ts.filter((t) => t.status === "selesai").length}/{ts.length}</span>}{lintas(p.id) && <span className="rounded-full bg-[var(--s3-soft)] px-2 py-0.5 text-[var(--s3-action-text)]">Lintas divisi</span>}<span className="flex items-center gap-1"><Users className="size-3" />{rosterOf(p.id).length}</span></div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--s3-border)] pt-3"><div className="flex min-w-0 items-center gap-1.5"><Avatar name={nick(p.user_id)} src={photo(p.user_id)} size={23} /><span className="truncate text-[12px]">{nick(p.user_id)}</span></div><span className={`text-[12px] ${muted}`}>{p.deadline ? formatDate(p.deadline) : "—"}</span>{dueNote(p)}</div>
          {canArchive(p) && writable && p.archived && <div className="flex flex-wrap gap-2"><Button variant="secondary" size="sm" disabled={saving} onClick={() => archiveOne(p, false)}><ArchiveRestore className="size-4" />Keluarkan dari arsip</Button>{canDelete(p) && <Button variant="ghost" size="sm" disabled={saving} onClick={() => deleteProject(p)} className="text-[var(--s3-bad)]"><Trash2 className="size-4" />Hapus</Button>}</div>}
        </Card>; })}
        {!display.some((p) => p.status === c) && <p className={`p-3 text-center text-xs ${muted}`}>Kosong</p>}
      </section>)}</div>}

    <Dialog open={!!selected} onOpenChange={(o) => { if (!o && !busy.current) setDetail(null); }}><DialogContent open={!!selected} title={selected?.title || "Detail project"} description="Detail, progres, tugas, dan dokumen project" size="lg" className="md:h-[calc(100dvh-2rem)] md:max-h-none md:justify-self-end lg:w-[880px] lg:max-w-[880px]">{selected && (() => {
      const p = selected; const manage = canManage(p); const ts = tasks.filter((t) => t.project_id === p.id); const top = ts.filter((t) => !t.parent_id);
      return <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[{ n: "PIC utama", v: nick(p.user_id) }, { n: "Deadline", v: p.deadline ? formatDate(p.deadline) : "—" }, { n: "Status", v: STATUS_LABEL[p.status] }, { n: "Tugas selesai", v: `${top.filter((t) => t.status === "selesai").length}/${top.length}` }].map((x) => <div key={x.n} className="s3-nested p-3"><p className={`text-xs ${muted}`}>{x.n}</p><p className="mt-1 text-sm font-semibold">{x.v}</p></div>)}</div>
        <Bar value={p.progress} />
        {(manage || p.user_id === me.id) && writable && !p.request_id && <div className="flex flex-wrap gap-2">
          <Select value={p.status} disabled={saving} onValueChange={(v) => patchProject(p, { status: v as ProjectStatus }, "Status project tersimpan.")}><SelectTrigger aria-label="Status project"><SelectValue /></SelectTrigger><SelectContent>{COLUMNS.map((c) => <SelectItem key={c} value={c}>{STATUS_LABEL[c]}</SelectItem>)}</SelectContent></Select>
          <Button variant="secondary" size="sm" disabled={saving} onClick={() => archiveOne(p, !p.archived)}>{p.archived ? <><ArchiveRestore className="size-4" />Keluarkan dari arsip</> : <><Archive className="size-4" />Arsipkan</>}</Button>
          {canDelete(p) && <Button variant="ghost" size="sm" disabled={saving} onClick={() => deleteProject(p)} className="text-[var(--s3-bad)]"><Trash2 className="size-4" />Hapus</Button>}</div>}
        {(manage || p.user_id === me.id) && <Button asChild variant="ghost" size="sm"><Link href={`/preview-dashboard/weekly-target-v3/${p.id}`}><ExternalLink className="size-4" />Buka sebagai halaman penuh</Link></Button>}
        <div className="space-y-2"><h3 className="flex items-center gap-2 text-sm font-bold"><Users className="size-4" />Anggota project{lintas(p.id) && <span className="rounded-full bg-[var(--s3-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--s3-action-text)]">Lintas divisi</span>}</h3>
          <ul className="space-y-1">{rosterOf(p.id).map((r) => <li key={r.user_id} className="flex items-center gap-2 text-[13px]"><Avatar name={r.nickname} src={photo(r.user_id)} size={22} /><span className="flex-1">{r.nickname}<span className={`ml-2 text-[11px] ${muted}`}>{r.team_name ?? "Tanpa tim"} · {r.member_role === "pemilik" ? "PIC utama" : r.member_role === "pengelola" ? "Pengelola" : "Anggota"}</span></span>{manage && writable && r.member_role !== "pemilik" && (me.role === "super_admin" || members.some((m) => m.id === r.user_id && m.team_id === me.team_id)) && <Button variant="ghost" size="sm" className="size-8 px-0" aria-label={`Lepas ${r.nickname}`} onClick={() => removeMember(p, r)}><Trash2 className="size-4" /></Button>}</li>)}</ul>
          {manage && writable && candidates(p).length > 0 && <div className="flex flex-wrap gap-2"><Select value={memberPick || undefined} onValueChange={setMemberPick}><SelectTrigger aria-label="Tambah anggota project"><SelectValue placeholder="Tambah anggota" /></SelectTrigger><SelectContent>{candidates(p).map((m) => <SelectItem key={m.id} value={m.id}>{m.nickname}{teams.find((t) => t.id === m.team_id) ? ` · ${teams.find((t) => t.id === m.team_id)!.name}` : ""}</SelectItem>)}</SelectContent></Select><Button size="sm" variant="secondary" disabled={saving || !memberPick} onClick={() => addMember(p)}>Tambah</Button></div>}
          {me.role === "leader" && <p className={`text-[11px] ${muted}`}>Leader hanya dapat menambah anggota timnya sendiri; lintas divisi diatur SPV.</p>}</div>
        <div className="space-y-2"><h3 className="text-sm font-bold">Tugas mingguan</h3>
          {top.length === 0 && <p className={`text-[12px] ${muted}`}>Belum ada tugas.</p>}
          {top.map((t) => <div key={t.id} className="space-y-2">{renderTask(p, t)}{ts.filter((s) => s.parent_id === t.id).map((s) => renderTask(p, s, true))}
            {(manage || p.user_id === me.id) && writable && <SubtaskAdd disabled={saving} onAdd={(title) => addTask(p, t, title, t.pic_id ?? "", "")} />}</div>)}
          {(manage || p.user_id === me.id) && writable && <div className="s3-nested grid gap-2 p-3 sm:grid-cols-[1fr_170px_150px_auto]">
            <Input aria-label="Judul tugas" placeholder="Tugas baru" value={taskForm.title} onChange={(e) => setTaskForm((f) => ({ ...f, title: e.target.value }))} />
            <Select value={taskForm.pic || undefined} onValueChange={(v) => setTaskForm((f) => ({ ...f, pic: v }))}><SelectTrigger aria-label="PIC tugas"><SelectValue placeholder="PIC" /></SelectTrigger><SelectContent>{(manage ? picOptions(p) : rosterOf(p.id).filter((r) => r.user_id === me.id)).map((r) => <SelectItem key={r.user_id} value={r.user_id}>{r.nickname}</SelectItem>)}</SelectContent></Select>
            <DateField ariaLabel="Deadline tugas" value={taskForm.deadline} onChange={(v) => setTaskForm((f) => ({ ...f, deadline: v }))} />
            <Button size="sm" disabled={saving || !taskForm.title.trim()} onClick={() => addTask(p, null, taskForm.title, taskForm.pic, taskForm.deadline)}>Tambah</Button></div>}
        </div>
        <ProjectDocument key={p.id} supabase={supabase} project={p} meId={me.id} canEdit={writable && canEditDoc(p)} onSaved={onDocSaved} />
        {message && <p role="status" className={`text-[12px] ${muted}`}>{message}</p>}
      </div>; })()}</DialogContent></Dialog>

    <Dialog open={newOpen} onOpenChange={(o) => { if (!busy.current) setNewOpen(o); }}><DialogContent open={newOpen} title="Project baru" size="lg" className="lg:w-[560px]"><form noValidate className="space-y-3" onSubmit={(e) => { e.preventDefault(); createProject(); }}>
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

function SubtaskAdd({ onAdd, disabled }: { onAdd: (title: string) => void; disabled: boolean }) {
  const [v, setV] = useState("");
  return <div className="ml-5 flex gap-2"><Input aria-label="Subtugas baru" placeholder="Tambah subtugas" value={v} onChange={(e) => setV(e.target.value)} /><Button size="sm" variant="secondary" disabled={disabled || !v.trim()} onClick={() => { onAdd(v); setV(""); }}>Tambah</Button></div>;
}
