"use client";
import { Fragment, useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  ChevronLeft, ChevronRight, Plus, Trash2, Sparkles, Check, Clock, Tag, Type, Layers, Gauge, CalendarDays,
  BadgeCheck, ArrowRightCircle, Maximize2, CalendarRange, Calendar, ChevronDown,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { OutputType, Profile, Project, Todo } from "@/lib/types";
import { addDays, diffDays, formatDate, formatLongDate, todayWib } from "@/lib/date";
import { pesanError } from "@/lib/errors";
import { Avatar } from "@/components/avatar";
import { ProjectBoard } from "@/components/project-board";
import { PageHeader } from "@/components/page-header";
import { StatusMessage } from "@/components/status-message";
import { CustomDropdown } from "@/components/custom-dropdown";
import { TodoCalendarArchive } from "@/components/todo-calendar-archive";
import { registerOutputTypeAction } from "./actions";
import Link from "next/link";
import { useSort } from "@/lib/use-sort";
import { SortTh } from "@/components/sort-th";

type Props = {
  me: Profile;
  target: Profile;
  members: Profile[];
  date: string;
  today: string;
  initial: Todo[];
  outputTypes: OutputType[];
  categories: string[];
  pending: Todo[];
  projects: Project[];
  focusApproval: boolean;
};

type RowProps = {
  t: Todo; today: string; canEdit: boolean; open: boolean; onToggleOpen: () => void;
  onPatch: (c: Partial<Todo>) => void; onRemove: () => void; outputTypes: OutputType[]; categories: string[];
  onRegisterCategory?: (cat: string) => void;
  onRegisterOutputType?: (out: string) => Promise<void> | void;
};

// Sel "hantu": terlihat seperti teks biasa, jadi kotak input saat disorot/fokus (gaya tabel Notion).
const cell = "w-full h-9 px-2 bg-transparent rounded-md border border-transparent outline-none text-sm hover:bg-sunken focus:bg-surface focus:border-kobalt/60 disabled:hover:bg-transparent";

// Warna tag kategori tetap per nama.
const TAGS = ["bg-kobalt-soft text-kobalt", "bg-sosmed-soft text-sosmed", "bg-marketing-soft text-marketing", "bg-sunken text-main border border-line"];
const tagColor = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return TAGS[h % TAGS.length]; };

const sortTodos = (a: Todo, b: Todo) =>
  Number(a.done) - Number(b.done) ||
  (a.start_time ?? "99").localeCompare(b.start_time ?? "99") ||
  a.sort_order - b.sort_order;

/** Sisipkan kembali item di posisi semula (rollback optimistik per item). */
function insertAt<T extends { id: string }>(xs: T[], index: number, item: T) {
  if (xs.some((x) => x.id === item.id)) return xs;
  const out = [...xs];
  out.splice(Math.min(Math.max(index, 0), out.length), 0, item);
  return out;
}

const deadlineTone = (t: Todo, today: string) => {
  if (t.done || !t.deadline) return "";
  const d = diffDays(today, t.deadline);
  return d < 0 ? "text-merah font-semibold" : d <= 1 ? "text-kunyit-text font-semibold" : "";
};

export function TodoBoard({ me, target, members, date, today, initial, outputTypes, categories, pending: initialPending, projects, focusApproval }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [todos, setTodos] = useState(initial);
  const [pending, setPending] = useState(initialPending);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [showNew, setShowNew] = useState(initial.length === 0);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  // State untuk Output Types & Kategori yang dapat bertambah secara dinamis
  const [registeredOutputs, setRegisteredOutputs] = useState<OutputType[]>(outputTypes);
  const [registeredCategories, setRegisteredCategories] = useState<string[]>(categories);
  const [archiveOpen, setArchiveOpen] = useState(false);

  useEffect(() => {
    setRegisteredOutputs(outputTypes);
  }, [outputTypes]);

  useEffect(() => {
    setRegisteredCategories(categories);
  }, [categories]);

  const handleRegisterCategory = (newCat: string) => {
    const trimmed = newCat.trim();
    if (!trimmed) return;
    setRegisteredCategories((prev) => {
      if (prev.some((c) => c.toLowerCase() === trimmed.toLowerCase())) return prev;
      return [trimmed, ...prev];
    });
  };

  const handleRegisterOutputType = async (newOutput: string) => {
    const trimmed = newOutput.trim();
    if (!trimmed) return;
    const tempId = crypto.randomUUID();
    const tempItem: OutputType = {
      id: tempId,
      team_id: target.team_id || me.team_id || "",
      name: trimmed,
      needs_approval: false,
      sort_order: registeredOutputs.length + 1,
    };
    setRegisteredOutputs((prev) => {
      if (prev.some((o) => o.name.toLowerCase() === trimmed.toLowerCase())) return prev;
      return [...prev, tempItem];
    });

    const res = await registerOutputTypeAction(trimmed, target.team_id || me.team_id);
    if (res.ok && res.data) {
      setRegisteredOutputs((prev) => prev.map((o) => (o.id === tempId ? res.data : o)));
    }
  };

  const newRef = useRef<HTMLInputElement>(null);
  const newMobileRef = useRef<HTMLInputElement>(null);
  const approvalRef = useRef<HTMLElement>(null);
  const todosRef = useRef(todos);
  todosRef.current = todos;
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  const newId = useId();

  const isOwn = target.id === me.id;
  const canEdit = isOwn || me.role !== "member";
  const tomorrow = addDays(today, 1);
  const doneCount = todos.filter((t) => t.done).length;
  const bawaan = useMemo(() => [...todos].sort(sortTodos), [todos]);
  // Urutkan tabel lewat klik judul kolom.
  const tabel = useSort<Todo>(bawaan, {
    selesai: (t) => t.done,
    tugas: (t) => t.title,
    jam: (t) => t.start_time,
    kategori: (t) => t.category,
    output: (t) => t.output_type,
    progress: (t) => t.progress,
    deadline: (t) => t.deadline,
  });
  const sorted = tabel.sorted;

  // Dari notifikasi `/todo?approval=1`: langsung ke bagian "Menunggu persetujuan".
  useEffect(() => {
    if (!focusApproval || !approvalRef.current) return;
    approvalRef.current.scrollIntoView({ block: "start" });
    approvalRef.current.focus({ preventScroll: true });
  }, [focusApproval]);

  function go(params: { u?: string; d?: string }) {
    const now = todayWib(); // dihitung saat aksi: tab bisa terbuka melewati 00.00
    const q = new URLSearchParams();
    const u = params.u ?? target.id;
    const d = params.d ?? date;
    if (u !== me.id) q.set("u", u);
    if (d !== now) q.set("d", d);
    startTransition(() => router.push(`/todo${q.size ? `?${q}` : ""}`));
  }

  /** Halaman "hari ini" dibuka sejak kemarin? Pindahkan ke hari ini dulu. */
  function rolledOver() {
    const now = todayWib();
    if (date === today && now !== today) {
      setError("Tanggal sudah berganti. Halaman dipindah ke hari ini, silakan ulangi.");
      go({ d: now });
      return true;
    }
    return false;
  }

  async function add(title: string, focusAfter: React.RefObject<HTMLInputElement | null>) {
    const t = title.trim();
    if (!t || adding) return;
    if (rolledOver()) return;
    setAdding(true);
    setError("");
    const { data, error } = await supabase.from("todos").insert({ user_id: target.id, title: t, date }).select().single<Todo>();
    setAdding(false);
    if (error || !data) return setError(`Gagal menambah to-do. ${pesanError(error)}`);
    setDraft(""); // dikosongkan hanya setelah berhasil
    setTodos((xs) => [...xs, data]);
    focusAfter.current?.focus();
  }

  async function patch(id: string, changes: Partial<Todo>) {
    const before = todosRef.current.find((t) => t.id === id);
    if (!before) return;
    const revert = Object.fromEntries(Object.keys(changes).map((k) => [k, before[k as keyof Todo]])) as Partial<Todo>;
    setError("");
    setTodos((xs) => xs.map((t) => (t.id === id ? { ...t, ...changes } : t)));
    const { data, error } = await supabase.from("todos").update(changes).eq("id", id).select().single<Todo>();
    if (error || !data) {
      // Kembalikan hanya kolom yang diubah pada item ini, bukan seluruh daftar.
      setTodos((xs) => xs.map((t) => (t.id === id ? { ...t, ...revert } : t)));
      setError(`Perubahan belum tersimpan. ${pesanError(error)}`);
      return;
    }
    setTodos((xs) => xs.map((t) => (t.id === id ? data : t)));
  }

  async function remove(id: string) {
    if (!confirm("Hapus to-do ini?")) return;
    const index = todosRef.current.findIndex((t) => t.id === id);
    const item = todosRef.current[index];
    if (!item) return;
    setError("");
    setTodos((xs) => xs.filter((t) => t.id !== id));
    setOpenId(null);
    const { data, error } = await supabase.from("todos").delete().eq("id", id).select("id");
    if (error || !data?.length) {
      setTodos((xs) => insertAt(xs, index, item));
      setError(error ? `Gagal menghapus. ${pesanError(error)}` : "To-do tidak terhapus. Mungkin Anda tidak punya izin.");
    }
  }

  async function decide(t: Todo, approval: "disetujui" | "ditolak") {
    const index = pendingRef.current.findIndex((x) => x.id === t.id);
    if (index < 0) return; // sudah diproses (cegah dobel klik)
    setError("");
    setPending((xs) => xs.filter((x) => x.id !== t.id));
    const { data, error } = await supabase.from("todos").update({ approval }).eq("id", t.id).select("id");
    if (error || !data?.length) {
      setPending((xs) => insertAt(xs, index, t));
      setError(`Gagal ${approval === "disetujui" ? "menyetujui" : "menolak"} "${t.title}". ${pesanError(error)}`);
      return; // label di daftar to-do tidak boleh berubah bila gagal
    }
    if (t.user_id === target.id) setTodos((xs) => xs.map((x) => (x.id === t.id ? { ...x, approval } : x)));
  }

  function focusNew() {
    const wide = window.matchMedia("(min-width: 768px)").matches;
    setShowNew(true);
    // Baris input baru muncul setelah render; fokus pada giliran berikutnya.
    setTimeout(() => (wide ? newRef : newMobileRef).current?.focus(), 0);
  }

  const nameOf = (id: string) => members.find((m) => m.id === id)?.nickname ?? "";
  const tab = date === today ? "today" : date === tomorrow ? "tomorrow" : "other";
  const tabCls = (on: boolean) =>
    clsx(
      "inline-flex items-center gap-2 h-8 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer tap",
      on ? "bg-[var(--surface)] text-kobalt shadow-xs font-black" : "text-muted hover:text-main hover:bg-black/5 dark:hover:bg-white/5"
    );
  const rowProps = (t: Todo): RowProps => ({
    t, today, canEdit, open: openId === t.id,
    onToggleOpen: () => setOpenId(openId === t.id ? null : t.id),
    onPatch: (c) => patch(t.id, c), onRemove: () => remove(t.id),
    outputTypes: registeredOutputs,
    categories: registeredCategories,
    onRegisterCategory: handleRegisterCategory,
    onRegisterOutputType: handleRegisterOutputType,
  });

  const completionPct = todos.length ? Math.round((doneCount / todos.length) * 100) : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title={isOwn ? "To-do Saya" : `To-do ${target.nickname}`}
        subtitle={`${formatLongDate(date)} • Manajemen daftar tugas dan progres target kerja harian`}
        eyebrow="Kerja Harian"
        action={
          <div className="flex items-center gap-2.5 p-2 rounded-xl bg-sunken border border-line text-xs font-bold tabular-nums">
            <span className="text-muted">Progres Hari Ini:</span>
            <span className="text-main font-black">{doneCount}/{todos.length}</span>
            <span className={clsx("px-2 py-0.5 rounded-full text-[11px] font-black", completionPct === 100 ? "bg-hijau-soft text-hijau" : "bg-kobalt-soft text-kobalt")}>
              {completionPct}%
            </span>
          </div>
        }
      />

      {members.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" role="group" aria-label="Pilih anggota">
          {members.map((m) => (
            <button key={m.id} onClick={() => go({ u: m.id })} aria-pressed={m.id === target.id}
              className={clsx("flex items-center gap-2 h-9 pl-1.5 pr-3.5 rounded-full border text-xs font-semibold whitespace-nowrap cursor-pointer transition-all tap",
                m.id === target.id ? "border-kobalt bg-kobalt-soft text-kobalt font-bold shadow-xs" : "border-line bg-surface text-muted hover:text-main hover:bg-sunken")}>
              <Avatar name={m.nickname} url={m.avatar_url} size={24} />
              {m.id === me.id ? "Saya" : m.nickname}
            </button>
          ))}
        </div>
      )}

      {(pending.length > 0 || focusApproval) && (
        <section ref={approvalRef} tabIndex={-1} aria-labelledby="judul-acc" className="card p-4 border-kunyit/30 bg-kunyit-soft/20 shadow-xs mb-5 scroll-mt-20 outline-none focus-visible:ring-2 focus-visible:ring-kobalt">
          <div className="flex items-center justify-between pb-3 border-b border-kunyit/20 mb-3">
            <h2 id="judul-acc" className="text-sm font-extrabold text-kunyit-text flex items-center gap-2">
              <Sparkles className="size-4 text-kunyit" /> Menunggu Persetujuan (ACC)
            </h2>
            <span className="text-xs font-black px-2 py-0.5 rounded-full bg-kunyit-soft text-kunyit-text border border-kunyit/30 tabular-nums">
              {pending.length} to-do
            </span>
          </div>
          {pending.length === 0 && <p className="text-xs text-muted">Tidak ada to-do yang menunggu ACC.</p>}
          <ul className="divide-y divide-kunyit/20">
            {pending.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-main">{t.title}</div>
                  <div className="text-xs text-muted mt-0.5">{nameOf(t.user_id)} • <span className="font-semibold text-main">{t.output_type}</span> • {formatDate(t.date)}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button className="btn border border-merah/40 text-merah hover:bg-merah-soft h-8 px-3 text-xs font-bold" onClick={() => decide(t, "ditolak")} aria-label={`Tolak ${t.title}`}>Tolak</button>
                  <button className="btn bg-hijau text-white hover:brightness-110 h-8 px-3 text-xs font-bold" onClick={() => decide(t, "disetujui")} aria-label={`Setujui ${t.title}`}><Check className="size-3.5" strokeWidth={3} />Setujui</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Kontrol Navigasi Tanggal + Tombol Tambah */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-sunken border border-line items-center gap-1">
            <button onClick={() => go({ d: todayWib() })} className={tabCls(tab === "today")} aria-pressed={tab === "today"}>
              <BadgeCheck className={clsx("size-4", tab === "today" ? "text-kobalt" : "text-muted")} /> Hari Ini
            </button>
            <button onClick={() => go({ d: addDays(todayWib(), 1) })} className={tabCls(tab === "tomorrow")} aria-pressed={tab === "tomorrow"}>
              <ArrowRightCircle className={clsx("size-4", tab === "tomorrow" ? "text-kobalt" : "text-muted")} /> Besok
            </button>
            <label className={clsx(tabCls(tab === "other"), "relative cursor-pointer")}>
              <CalendarRange className={clsx("size-4", tab === "other" ? "text-kobalt" : "text-muted")} />
              {tab === "other" ? formatDate(date, { weekday: "short", day: "numeric", month: "short" }) : "Tanggal Lain"}
              <input type="date" value={date} onChange={(e) => e.target.value && go({ d: e.target.value })} className="absolute inset-0 opacity-0 cursor-pointer" aria-label="Pilih tanggal" />
            </label>
          </div>

          <button
            type="button"
            onClick={() => setArchiveOpen(true)}
            className="btn-outline h-9 px-3 text-xs font-bold flex items-center gap-1.5 shadow-xs"
            title="Buka Kalender Arsip To-Do"
          >
            <Calendar className="size-4 text-kobalt" />
            <span>Arsip Kalender</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          <div className="flex items-center rounded-lg bg-sunken border border-line p-0.5">
            <button className="btn-ghost size-8 p-0" onClick={() => go({ d: addDays(date, -1) })} aria-label="Hari sebelumnya" title="Hari sebelumnya"><ChevronLeft className="size-4" /></button>
            <button className="btn-ghost size-8 p-0" onClick={() => go({ d: addDays(date, 1) })} aria-label="Hari berikutnya" title="Hari berikutnya"><ChevronRight className="size-4" /></button>
          </div>
          {canEdit && (
            <button className="btn-primary h-9 px-3.5 text-xs font-bold" onClick={focusNew}>
              <Plus className="size-4" /> Tambah To-do
            </button>
          )}
        </div>
      </div>

      <StatusMessage message={error} onClose={() => setError("")} className="my-2" />

      <div className={clsx("transition-opacity", isPending && "opacity-60")} aria-busy={isPending}>
        {/* HP: daftar kartu */}
        <div className="md:hidden mt-2">
          <ul className="space-y-2">
            {sorted.map((t) => <TodoCard key={t.id} {...rowProps(t)} />)}
          </ul>
          {sorted.length === 0 && <p className="text-sm text-muted text-center py-6">Belum ada to-do di tanggal ini.</p>}
          {canEdit && (
            <form className="flex gap-2 mt-3" onSubmit={(e) => { e.preventDefault(); void add(draft, newMobileRef); }}>
              <label htmlFor={`${newId}-hp`} className="sr-only">To-do baru</label>
              <input id={`${newId}-hp`} ref={newMobileRef} value={draft} onChange={(e) => setDraft(e.target.value)}
                placeholder={sorted.length ? "Tugas baru" : "Ketik tugas pertama"} className="input flex-1" enterKeyHint="done" />
              <button className="btn-primary shrink-0" disabled={adding || !draft.trim()}>{adding ? "Menambah…" : "Tambah"}</button>
            </form>
          )}
        </div>

        {/* Laptop: tabel */}
        <div className="hidden md:block overflow-x-auto -mx-1 px-1">
          <table className="w-full text-sm min-w-[760px] border-collapse">
            <thead>
              <tr className="border-b border-line text-muted text-[13px]">
                <SortTh className="w-10 py-2 pl-2 text-left" label={<><span className="sr-only">Selesai</span><Check className="size-4" strokeWidth={2.5} aria-hidden /></>} k="selesai" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="py-2 px-2 font-medium text-left" label={<span className="inline-flex items-center gap-1.5"><Type className="size-4" aria-hidden />Tugas</span>} k="tugas" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="w-28 py-2 px-2 font-medium text-left" label={<span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden />Jam</span>} k="jam" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="w-40 py-2 px-2 font-medium text-left" label={<span className="inline-flex items-center gap-1.5"><Tag className="size-4" aria-hidden />Kategori</span>} k="kategori" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="w-40 py-2 px-2 font-medium text-left" label={<span className="inline-flex items-center gap-1.5"><Layers className="size-4" aria-hidden />Jenis output</span>} k="output" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="w-32 py-2 px-2 font-medium text-left" label={<span className="inline-flex items-center gap-1.5"><Gauge className="size-4" aria-hidden />Progress</span>} k="progress" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="w-36 py-2 px-2 font-medium text-left" label={<span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden />Deadline</span>} k="deadline" sort={tabel.sort} onSort={tabel.toggle} />
                <th className="w-20 pr-2 text-right font-medium"><span className="sr-only">Aksi</span>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((t) => <Row key={t.id} {...rowProps(t)} />)}
              {canEdit && showNew && (
                <tr className="border-b border-line">
                  <td className="pl-2.5"><Plus className="size-4 text-muted" aria-hidden /></td>
                  <td colSpan={7} className="py-1">
                    <form onSubmit={(e) => { e.preventDefault(); void add(draft, newRef); }}>
                      <input ref={newRef} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="To-do baru" aria-busy={adding}
                        placeholder="Ketik tugas lalu tekan Enter"
                        onKeyDown={(e) => { if (e.key === "Escape" && !draft && todos.length > 0) setShowNew(false); }}
                        className={clsx(cell, "placeholder:text-muted", adding && "opacity-60")} />
                    </form>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {canEdit && (
          <div className="hidden md:flex justify-center mt-4">
            <button type="button" onClick={focusNew} className="btn-outline h-10 px-4 text-sm"><Plus className="size-4" aria-hidden />Tambah tugas</button>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 mt-3 text-xs text-muted">
          <span className="tabular-nums">{doneCount} dari {todos.length} selesai</span>
          <span>Yang belum selesai otomatis pindah ke hari berikutnya. Hanya yang dicentang dihitung ke KPI.</span>
        </div>
      </div>

      {/* Target Mingguan: papan dan angka yang sama persis dengan halaman Target Mingguan */}
      <section className="mt-12" aria-labelledby="judul-project">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h2 id="judul-project" className="text-xl font-extrabold tracking-tight">Target Mingguan{isOwn ? "" : ` ${target.nickname}`}</h2>
          <Link href={`/target-mingguan?u=${target.id}`} className="text-sm font-semibold text-kobalt hover:underline">Buka halaman lengkap</Link>
        </div>
        <ProjectBoard initial={projects} today={today} owner={target} canEdit={canEdit} summary="tidak" />
      </section>

      {/* Modal Arsip Kalender To-Do */}
      <TodoCalendarArchive
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        userId={target.id}
        userName={target.nickname}
        currentDate={date}
        onSelectDate={(newDate) => go({ d: newDate })}
      />
    </div>
  );
}

/** Kotak centang selesai. Area sentuh 44px di HP. */
function DoneBox({ t, canEdit, onPatch }: Pick<RowProps, "t" | "canEdit" | "onPatch">) {
  return (
    <button type="button" role="checkbox" aria-checked={t.done} disabled={!canEdit} onClick={() => onPatch({ done: !t.done })}
      aria-label={`Selesai: ${t.title}`}
      className="group/c size-11 md:size-8 shrink-0 grid place-items-center rounded-lg cursor-pointer disabled:cursor-default">
      <span className={clsx("size-5 md:size-[18px] rounded-[5px] border grid place-items-center transition-colors",
        t.done ? "bg-kobalt border-kobalt text-white dark:text-black" : "border-[var(--muted)] group-hover/c:border-kobalt")}>
        {t.done && <Check className="size-3" strokeWidth={3.5} aria-hidden />}
      </span>
    </button>
  );
}

function StatusChips({ t }: { t: Todo }) {
  return (
    <>
      {t.is_idea && <span className="chip" title="Ide baru / Trend"><Sparkles className="size-3" aria-hidden /><span className="sr-only">Ide baru</span></span>}
      {t.carried_from && <span className="chip" title="Dipindah otomatis dari hari sebelumnya">dari {formatDate(t.carried_from)}</span>}
      {t.approval === "menunggu" && t.done && <span className="chip !bg-kunyit-soft !text-kunyit-text !border-transparent">Menunggu ACC</span>}
      {t.approval === "disetujui" && <span className="chip !bg-hijau-soft !text-hijau !border-transparent">ACC</span>}
      {t.approval === "ditolak" && <span className="chip !bg-merah-soft !text-merah !border-transparent">Ditolak</span>}
    </>
  );
}

/** Nilai lokal yang ikut berubah bila data dari server berubah. */
function useSynced<T>(value: T) {
  const [v, setV] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) { setSeen(value); setV(value); }
  return [v, setV] as const;
}

function Row({ t, today, canEdit, open, onToggleOpen, onPatch, onRemove, outputTypes, categories, onRegisterCategory, onRegisterOutputType }: RowProps) {
  const [title, setTitle] = useSynced(t.title);
  const [cat, setCat] = useSynced(t.category ?? "");
  const [notes, setNotes] = useSynced(t.notes);
  const [progress, setProgress] = useSynced(t.progress);
  const detailId = useId();
  const commitProgress = () => progress !== t.progress && onPatch({ progress });

  return (
    <Fragment>
      <tr className={clsx("group border-b border-line hover:bg-sunken/50", open && "bg-sunken/50")}>
        <td className="pl-1 py-0.5"><DoneBox t={t} canEdit={canEdit} onPatch={onPatch} /></td>
        <td className="px-0.5">
          <div className="flex items-center gap-1.5">
            <input disabled={!canEdit} value={title} aria-label="Tugas"
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => (title.trim() && title !== t.title ? onPatch({ title: title.trim() }) : setTitle(t.title))}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              className={clsx(cell, "font-medium min-w-0", t.done && "text-muted line-through decoration-[var(--muted)]/50")} />
            <span className="flex items-center gap-1 shrink-0"><StatusChips t={t} /></span>
          </div>
        </td>
        <td className="px-0.5">
          <input type="time" disabled={!canEdit} value={t.start_time?.slice(0, 5) ?? ""} aria-label={`Jam: ${t.title}`}
            onChange={(e) => onPatch({ start_time: e.target.value || null })}
            data-empty={!t.start_time} className={clsx(cell, "cell-pick tabular-nums")} />
        </td>
        <td className="px-0.5">
          <CustomDropdown
            value={cat || null}
            onChange={(newVal) => {
              setCat(newVal ?? "");
              onPatch({ category: newVal });
            }}
            options={categories.map((c) => ({ value: c, label: c }))}
            placeholder="Pilih"
            allowCustom={canEdit}
            customLabelPrefix="+ Daftarkan kategori"
            onRegisterCustom={(newCat) => {
              if (onRegisterCategory) onRegisterCategory(newCat);
            }}
            disabled={!canEdit}
            clearLabel="Tanpa kategori"
            size="sm"
            renderTrigger={() => (
              <button
                type="button"
                disabled={!canEdit}
                aria-label={`Kategori ${cat || "kosong"}, ubah`}
                className="h-9 px-2 w-full text-left rounded-md hover:bg-sunken cursor-pointer disabled:cursor-default flex items-center justify-between gap-1 group/cat"
              >
                {cat ? (
                  <span className={clsx("inline-flex items-center h-6 px-2 rounded-md text-xs font-semibold max-w-[120px] truncate", tagColor(cat))}>
                    {cat}
                  </span>
                ) : (
                  <span className="text-muted/40 text-xs group-hover/cat:text-muted">Pilih</span>
                )}
                <ChevronDown className="size-3 text-muted/30 group-hover/cat:text-muted shrink-0" />
              </button>
            )}
          />
        </td>
        <td className="px-0.5">
          <CustomDropdown
            value={t.output_type}
            onChange={(newVal) => onPatch({ output_type: newVal })}
            options={outputTypes.map((o) => ({
              value: o.name,
              label: o.name,
              badge: o.needs_approval ? "perlu ACC" : undefined,
              badgeTone: o.needs_approval ? "kunyit" : undefined,
            }))}
            placeholder="Bukan output"
            allowCustom={canEdit}
            customLabelPrefix="+ Daftarkan output"
            onRegisterCustom={(newOut) => {
              if (onRegisterOutputType) onRegisterOutputType(newOut);
            }}
            disabled={!canEdit}
            clearLabel="Bukan output"
            size="sm"
            renderTrigger={() => (
              <button
                type="button"
                disabled={!canEdit}
                aria-label={`Jenis output ${t.output_type || "kosong"}, ubah`}
                className="h-9 px-2 w-full text-left rounded-md hover:bg-sunken cursor-pointer disabled:cursor-default flex items-center justify-between gap-1 group/out"
              >
                {t.output_type ? (
                  <span className="font-semibold text-main text-xs truncate max-w-[130px]">
                    {t.output_type}
                  </span>
                ) : (
                  <span className="text-muted/40 text-xs group-hover/out:text-muted">Pilih</span>
                )}
                <ChevronDown className="size-3 text-muted/30 group-hover/out:text-muted shrink-0" />
              </button>
            )}
          />
        </td>
        <td className="px-2">
          <div className="group/p relative flex items-center gap-2 h-9">
            <div className="flex-1 h-1.5 rounded-full bg-sunken overflow-hidden">
              <div className={clsx("h-full rounded-full", t.done ? "bg-hijau" : "bg-kobalt")} style={{ width: `${progress}%` }} />
            </div>
            <span className="text-xs tabular-nums w-8 text-right text-muted">{progress}%</span>
            {canEdit && (
              <input type="range" min={0} max={100} step={10} value={progress} aria-label={`Progress: ${t.title}`}
                onChange={(e) => setProgress(Number(e.target.value))} onPointerUp={commitProgress} onKeyUp={commitProgress} onBlur={commitProgress}
                className="progress-range absolute inset-y-0 left-0 right-10 opacity-0 group-hover/p:opacity-100 focus:opacity-100 focus-visible:opacity-100 touch:opacity-100 cursor-pointer" />
            )}
          </div>
        </td>
        <td className="px-0.5">
          <input type="date" disabled={!canEdit} value={t.deadline ?? ""} aria-label={`Deadline: ${t.title}`}
            onChange={(e) => onPatch({ deadline: e.target.value || null })}
            data-empty={!t.deadline} className={clsx(cell, "cell-pick", deadlineTone(t, today))} />
        </td>
        <td className="pr-1 text-right whitespace-nowrap">
          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={onToggleOpen}
              aria-expanded={open}
              aria-controls={detailId}
              className="btn-ghost size-8 p-0 opacity-40 group-hover:opacity-100 focus:opacity-100 focus-visible:opacity-100 touch:opacity-100 cursor-pointer"
              aria-label={`Detail: ${t.title}`}
              title="Buka detail"
            >
              <Maximize2 className="size-3.5" />
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={onRemove}
                className="btn-ghost size-8 p-0 opacity-40 group-hover:opacity-100 focus:opacity-100 focus-visible:opacity-100 touch:opacity-100 text-muted hover:text-merah hover:bg-merah-soft/30 transition-colors cursor-pointer"
                aria-label={`Hapus ${t.title}`}
                title="Hapus to-do"
              >
                <Trash2 className="size-3.5" />
              </button>
            )}
          </div>
        </td>
      </tr>
      {open && (
        <tr id={detailId} className="border-b border-line bg-sunken/50">
          <td />
          <td colSpan={7} className="px-2 pb-4 pt-1">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] items-start">
              <textarea className="textarea" rows={2} value={notes} disabled={!canEdit} placeholder="Catatan untuk to-do ini" aria-label={`Catatan: ${t.title}`}
                onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== t.notes && onPatch({ notes })} />
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-2 h-9 px-3 rounded-xl border border-line bg-surface text-sm cursor-pointer select-none">
                  <input type="checkbox" checked={t.is_idea} disabled={!canEdit} onChange={(e) => onPatch({ is_idea: e.target.checked })} className="size-4 accent-[var(--color-kobalt)]" />
                  Ide baru / Trend
                </label>
                {canEdit && <button className="btn-ghost h-9 px-3 hover:text-merah" onClick={onRemove}><Trash2 className="size-4" />Hapus</button>}
              </div>
            </div>
            <DoneAt t={t} />
          </td>
        </tr>
      )}
    </Fragment>
  );
}

function DoneAt({ t }: { t: Todo }) {
  if (!t.done_at) return null;
  return <p className="text-xs text-muted mt-2">Selesai {new Date(t.done_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })}</p>;
}

/** Tampilan HP: kartu ringkas, detail lengkap saat diketuk. */
function TodoCard({ t, today, canEdit, open, onToggleOpen, onPatch, onRemove, outputTypes, categories, onRegisterCategory, onRegisterOutputType }: RowProps) {
  const [title, setTitle] = useSynced(t.title);
  const [cat, setCat] = useSynced(t.category ?? "");
  const [notes, setNotes] = useSynced(t.notes);
  const [progress, setProgress] = useSynced(t.progress);
  const id = useId();
  const commitProgress = () => progress !== t.progress && onPatch({ progress });

  return (
    <li className={clsx("card overflow-hidden", open && "border-kobalt/40")}>
      <div className="flex items-start gap-0.5 pl-0.5">
        <DoneBox t={t} canEdit={canEdit} onPatch={onPatch} />
        <button type="button" onClick={onToggleOpen} aria-expanded={open} aria-controls={`${id}-detail`}
          className="flex-1 min-w-0 min-h-11 text-left py-2.5 pr-3 cursor-pointer">
          <span className={clsx("block font-medium leading-snug break-words", t.done && "text-muted line-through")}>{t.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
            {t.start_time && <span className="tabular-nums inline-flex items-center gap-1"><Clock className="size-3" aria-hidden />{t.start_time.slice(0, 5)}</span>}
            {t.output_type && <span className="inline-flex items-center gap-1"><Layers className="size-3" aria-hidden />{t.output_type}</span>}
            <span className="tabular-nums inline-flex items-center gap-1"><Gauge className="size-3" aria-hidden />{t.progress}%</span>
            {t.deadline && <span className={clsx("inline-flex items-center gap-1", deadlineTone(t, today))}><CalendarDays className="size-3" aria-hidden />{formatDate(t.deadline)}</span>}
            <StatusChips t={t} />
          </span>
        </button>
      </div>
      <div id={`${id}-detail`} hidden={!open} className="border-t border-line px-3 py-3 space-y-3">
        {open && (
          <>
            <div>
              <label className="label" htmlFor={`${id}-title`}>Tugas</label>
              <input id={`${id}-title`} className="input" value={title} disabled={!canEdit}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => (title.trim() && title !== t.title ? onPatch({ title: title.trim() }) : setTitle(t.title))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor={`${id}-time`}>Jam</label>
                <input id={`${id}-time`} type="time" className="input" disabled={!canEdit} value={t.start_time?.slice(0, 5) ?? ""}
                  onChange={(e) => onPatch({ start_time: e.target.value || null })} />
              </div>
              <div>
                <label className="label" htmlFor={`${id}-deadline`}>Deadline</label>
                <input id={`${id}-deadline`} type="date" className="input" disabled={!canEdit} value={t.deadline ?? ""}
                  onChange={(e) => onPatch({ deadline: e.target.value || null })} />
              </div>
              <div>
                <label className="label" htmlFor={`${id}-cat`}>Kategori</label>
                <CustomDropdown
                  value={cat || null}
                  onChange={(newVal) => {
                    setCat(newVal ?? "");
                    onPatch({ category: newVal });
                  }}
                  options={categories.map((c) => ({ value: c, label: c }))}
                  placeholder="Pilih kategori"
                  allowCustom={canEdit}
                  customLabelPrefix="+ Daftarkan kategori"
                  onRegisterCustom={(newCat) => {
                    if (onRegisterCategory) onRegisterCategory(newCat);
                  }}
                  disabled={!canEdit}
                  clearLabel="Tanpa kategori"
                />
              </div>
              <div>
                <label className="label" htmlFor={`${id}-out`}>Jenis output</label>
                <CustomDropdown
                  value={t.output_type}
                  onChange={(newVal) => onPatch({ output_type: newVal })}
                  options={outputTypes.map((o) => ({
                    value: o.name,
                    label: o.name,
                    badge: o.needs_approval ? "perlu ACC" : undefined,
                    badgeTone: o.needs_approval ? "kunyit" : undefined,
                  }))}
                  placeholder="Bukan output"
                  allowCustom={canEdit}
                  customLabelPrefix="+ Daftarkan output"
                  onRegisterCustom={(newOut) => {
                    if (onRegisterOutputType) onRegisterOutputType(newOut);
                  }}
                  disabled={!canEdit}
                  clearLabel="Bukan output"
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor={`${id}-progress`}>Progress <span className="tabular-nums text-main">{progress}%</span></label>
              <input id={`${id}-progress`} type="range" min={0} max={100} step={10} value={progress} disabled={!canEdit}
                onChange={(e) => setProgress(Number(e.target.value))} onPointerUp={commitProgress} onKeyUp={commitProgress} onBlur={commitProgress}
                className="w-full h-11 accent-[var(--color-kobalt)] cursor-pointer" />
            </div>
            <div>
              <label className="label" htmlFor={`${id}-notes`}>Catatan</label>
              <textarea id={`${id}-notes`} className="textarea" rows={2} value={notes} disabled={!canEdit} placeholder="Catatan untuk to-do ini"
                onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== t.notes && onPatch({ notes })} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 min-h-11 text-sm cursor-pointer select-none">
                <input type="checkbox" checked={t.is_idea} disabled={!canEdit} onChange={(e) => onPatch({ is_idea: e.target.checked })} className="size-5 accent-[var(--color-kobalt)]" />
                Ide baru / Trend
              </label>
              {canEdit && <button className="btn-ghost hover:text-merah" onClick={onRemove}><Trash2 className="size-4" />Hapus</button>}
            </div>
            <DoneAt t={t} />
          </>
        )}
      </div>
    </li>
  );
}
