"use client";
import { Fragment, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  ChevronLeft, ChevronRight, Plus, Trash2, Sparkles, Check, X, Clock, Tag, Type, Layers, Gauge, CalendarDays,
  BadgeCheck, ArrowRightCircle, Maximize2, CalendarRange,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { OutputType, Profile, Project, Todo } from "@/lib/types";
import { addDays, diffDays, formatDate, formatLongDate } from "@/lib/date";
import { Avatar } from "@/components/avatar";
import { ProjectBoard } from "@/components/project-board";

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

export function TodoBoard({ me, target, members, date, today, initial, outputTypes, categories, pending: initialPending, projects }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [todos, setTodos] = useState(initial);
  const [pending, setPending] = useState(initialPending);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [, startTransition] = useTransition();
  const newRef = useRef<HTMLInputElement>(null);

  const isOwn = target.id === me.id;
  const canEdit = isOwn || me.role !== "member";
  const tomorrow = addDays(today, 1);
  const doneCount = todos.filter((t) => t.done).length;
  const sorted = [...todos].sort(sortTodos);

  function go(params: { u?: string; d?: string }) {
    const q = new URLSearchParams();
    const u = params.u ?? target.id;
    const d = params.d ?? date;
    if (u !== me.id) q.set("u", u);
    if (d !== today) q.set("d", d);
    startTransition(() => router.push(`/todo${q.size ? `?${q}` : ""}`));
  }

  async function add(title: string) {
    const t = title.trim();
    if (!t) return;
    setDraft("");
    const { data, error } = await supabase.from("todos").insert({ user_id: target.id, title: t, date }).select().single<Todo>();
    if (error) return setError("Gagal menambah to-do. Coba lagi.");
    setTodos((xs) => [...xs, data]);
    newRef.current?.focus();
  }

  async function patch(id: string, changes: Partial<Todo>) {
    const prev = todos;
    setTodos((xs) => xs.map((t) => (t.id === id ? { ...t, ...changes } : t)));
    const { data, error } = await supabase.from("todos").update(changes).eq("id", id).select().single<Todo>();
    if (error) {
      setTodos(prev);
      setError(error.message.includes("leader") ? error.message : "Gagal menyimpan perubahan.");
      return;
    }
    setTodos((xs) => xs.map((t) => (t.id === id ? data : t)));
  }

  async function remove(id: string) {
    if (!confirm("Hapus to-do ini?")) return;
    setTodos((xs) => xs.filter((t) => t.id !== id));
    setOpenId(null);
    await supabase.from("todos").delete().eq("id", id);
  }

  async function decide(t: Todo, approval: "disetujui" | "ditolak") {
    setPending((xs) => xs.filter((x) => x.id !== t.id));
    const { error } = await supabase.from("todos").update({ approval }).eq("id", t.id);
    if (error) { setPending((xs) => [t, ...xs]); setError(error.message); }
    if (t.user_id === target.id) setTodos((xs) => xs.map((x) => (x.id === t.id ? { ...x, approval } : x)));
  }

  const nameOf = (id: string) => members.find((m) => m.id === id)?.nickname ?? "";
  const tab = date === today ? "today" : date === tomorrow ? "tomorrow" : "other";
  const tabCls = (on: boolean) => clsx("inline-flex items-center gap-2 h-9 px-3 rounded-xl text-sm cursor-pointer", on ? "bg-sunken font-bold" : "text-muted hover:text-main hover:bg-sunken/60");

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-[26px] font-extrabold tracking-tight">{isOwn ? "To-do saya" : `To-do ${target.nickname}`}</h1>
        <p className="text-sm text-muted mt-0.5">{formatLongDate(date)}</p>
      </div>

      {members.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 mb-4 -mx-1 px-1">
          {members.map((m) => (
            <button key={m.id} onClick={() => go({ u: m.id })}
              className={clsx("flex items-center gap-1.5 h-8 pl-1 pr-3 rounded-full border text-[13px] whitespace-nowrap cursor-pointer",
                m.id === target.id ? "border-kobalt bg-kobalt-soft text-kobalt font-semibold" : "border-line bg-surface text-muted hover:text-main")}>
              <Avatar name={m.nickname} url={m.avatar_url} size={22} />
              {m.id === me.id ? "Saya" : m.nickname}
            </button>
          ))}
        </div>
      )}

      {pending.length > 0 && (
        <section className="card mb-5">
          <div className="px-4 pt-3 pb-2 text-[13px] font-bold flex items-center gap-2">Menunggu persetujuan <span className="chip">{pending.length}</span></div>
          <ul className="divide-y divide-[var(--border)]">
            {pending.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] truncate">{t.title}</div>
                  <div className="text-xs text-muted">{nameOf(t.user_id)}, {t.output_type}, {formatDate(t.date)}</div>
                </div>
                <button className="btn-outline h-8 px-2.5 text-[13px]" onClick={() => decide(t, "ditolak")}>Tolak</button>
                <button className="btn-primary h-8 px-2.5 text-[13px]" onClick={() => decide(t, "disetujui")}><Check className="size-3.5" />Setujui</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Tab tampilan + tombol Baru */}
      <div className="flex flex-wrap items-center gap-2 mb-1">
        <div className="flex items-center gap-1">
          <button onClick={() => go({ d: today })} className={tabCls(tab === "today")}>
            <BadgeCheck className={clsx("size-[18px]", tab === "today" && "text-kobalt")} />Hari ini
          </button>
          <button onClick={() => go({ d: tomorrow })} className={tabCls(tab === "tomorrow")}>
            <ArrowRightCircle className={clsx("size-[18px]", tab === "tomorrow" && "text-kobalt")} />Besok
          </button>
          <label className={clsx(tabCls(tab === "other"), "relative")}>
            <CalendarRange className={clsx("size-[18px]", tab === "other" && "text-kobalt")} />
            {tab === "other" ? formatDate(date, { weekday: "short", day: "numeric", month: "short" }) : "Tanggal lain"}
            <input type="date" value={date} onChange={(e) => e.target.value && go({ d: e.target.value })} className="absolute inset-0 opacity-0 cursor-pointer" aria-label="Pilih tanggal" />
          </label>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <button className="btn-ghost h-9 px-2" onClick={() => go({ d: addDays(date, -1) })} aria-label="Hari sebelumnya"><ChevronLeft className="size-4" /></button>
          <button className="btn-ghost h-9 px-2" onClick={() => go({ d: addDays(date, 1) })} aria-label="Hari berikutnya"><ChevronRight className="size-4" /></button>
          {canEdit && <button className="btn-primary h-9 ml-1" onClick={() => newRef.current?.focus()}><Plus className="size-4" />Baru</button>}
        </div>
      </div>

      {error && (
        <div className="my-2 text-sm text-merah flex items-center justify-between">
          {error}<button className="btn-ghost h-7 px-2" onClick={() => setError("")}><X className="size-3.5" /></button>
        </div>
      )}

      {/* Tabel to-do */}
      <div className="overflow-x-auto -mx-1 px-1">
        <table className="w-full text-sm min-w-[760px] border-collapse">
          <thead>
            <tr className="border-b border-line text-muted text-[13px]">
              <th className="w-10 py-2 pl-2 text-left"><span className="sr-only">Selesai</span><Check className="size-4" strokeWidth={2.5} /></th>
              <th className="w-28 py-2 px-2 font-medium text-left"><span className="inline-flex items-center gap-1.5"><Clock className="size-4" />Jam</span></th>
              <th className="w-40 py-2 px-2 font-medium text-left"><span className="inline-flex items-center gap-1.5"><Tag className="size-4" />Kategori</span></th>
              <th className="py-2 px-2 font-medium text-left"><span className="inline-flex items-center gap-1.5"><Type className="size-4" />Tugas</span></th>
              <th className="w-40 py-2 px-2 font-medium text-left"><span className="inline-flex items-center gap-1.5"><Layers className="size-4" />Jenis output</span></th>
              <th className="w-32 py-2 px-2 font-medium text-left"><span className="inline-flex items-center gap-1.5"><Gauge className="size-4" />Progress</span></th>
              <th className="w-36 py-2 px-2 font-medium text-left"><span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" />Deadline</span></th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {sorted.map((t) => (
              <Row key={t.id} t={t} today={today} canEdit={canEdit} open={openId === t.id}
                onToggleOpen={() => setOpenId(openId === t.id ? null : t.id)}
                onPatch={(c) => patch(t.id, c)} onRemove={() => remove(t.id)}
                outputTypes={outputTypes} categories={categories} />
            ))}
            {canEdit && (
              <tr className="border-b border-line">
                <td className="pl-2.5"><Plus className="size-4 text-muted" /></td>
                <td colSpan={7} className="py-1">
                  <form onSubmit={(e) => { e.preventDefault(); void add(draft); }}>
                    <input ref={newRef} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="To-do baru"
                      placeholder={sorted.length ? "Baris baru: ketik tugas lalu tekan Enter" : "Ketik tugas pertama lalu tekan Enter"}
                      className={clsx(cell, "placeholder:text-[var(--muted)]")} />
                  </form>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 text-xs text-muted">
        <span className="tabular-nums">{doneCount} dari {todos.length} selesai</span>
        <span>Yang belum selesai otomatis pindah ke hari berikutnya. Hanya yang dicentang dihitung ke KPI.</span>
      </div>

      {/* Project (Target Mingguan) */}
      <section className="mt-12">
        <h2 className="text-xl font-extrabold tracking-tight mb-3">Project</h2>
        <ProjectBoard initial={projects} today={today} owner={target} canEdit={canEdit} compact />
      </section>
    </div>
  );
}

function Row({ t, today, canEdit, open, onToggleOpen, onPatch, onRemove, outputTypes, categories }: {
  t: Todo; today: string; canEdit: boolean; open: boolean; onToggleOpen: () => void;
  onPatch: (c: Partial<Todo>) => void; onRemove: () => void; outputTypes: OutputType[]; categories: string[];
}) {
  const [title, setTitle] = useState(t.title);
  const [cat, setCat] = useState(t.category ?? "");
  const [editingCat, setEditingCat] = useState(false);
  const [notes, setNotes] = useState(t.notes);
  const [progress, setProgress] = useState(t.progress);
  const [seen, setSeen] = useState(t.progress);
  if (t.progress !== seen) { setSeen(t.progress); setProgress(t.progress); }

  const d = t.deadline ? diffDays(today, t.deadline) : null;
  const deadlineTone = t.done || d === null ? "" : d < 0 ? "text-merah font-semibold" : d <= 1 ? "text-[#9a6a00] dark:text-kunyit font-semibold" : "";
  const commitProgress = () => progress !== t.progress && onPatch({ progress });

  return (
    <Fragment>
      <tr className={clsx("group border-b border-line hover:bg-sunken/50", open && "bg-sunken/50")}>
        <td className="pl-2 py-1">
          <button disabled={!canEdit} onClick={() => onPatch({ done: !t.done })} aria-label={t.done ? "Tandai belum selesai" : "Tandai selesai"}
            className={clsx("size-[18px] rounded-[5px] border grid place-items-center transition-colors cursor-pointer disabled:cursor-default",
              t.done ? "bg-kobalt border-kobalt text-white dark:text-black" : "border-[var(--muted)]/50 hover:border-kobalt")}>
            {t.done && <Check className="size-3" strokeWidth={3.5} />}
          </button>
        </td>
        <td className="px-0.5">
          <input type="time" disabled={!canEdit} value={t.start_time?.slice(0, 5) ?? ""} aria-label="Jam"
            onChange={(e) => onPatch({ start_time: e.target.value || null })}
            data-empty={!t.start_time} className={clsx(cell, "cell-pick tabular-nums")} />
        </td>
        <td className="px-0.5">
          {editingCat || !cat ? (
            <>
              <input list={`cat-${t.id}`} disabled={!canEdit} value={cat} placeholder={canEdit ? "Pilih" : ""} aria-label="Kategori" autoFocus={editingCat}
                onChange={(e) => setCat(e.target.value)}
                onBlur={() => { setEditingCat(false); if ((cat.trim() || null) !== t.category) onPatch({ category: cat.trim() || null }); }}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                className={clsx(cell, "placeholder:text-[var(--muted)]/50")} />
              <datalist id={`cat-${t.id}`}>{categories.map((c) => <option key={c} value={c} />)}</datalist>
            </>
          ) : (
            <button disabled={!canEdit} onClick={() => setEditingCat(true)} className="h-9 px-2 w-full text-left rounded-md hover:bg-sunken cursor-pointer disabled:cursor-default">
              <span className={clsx("inline-flex items-center h-6 px-2 rounded-md text-xs font-semibold max-w-full truncate", tagColor(cat))}>{cat}</span>
            </button>
          )}
        </td>
        <td className="px-0.5">
          <div className="flex items-center gap-1.5">
            <input disabled={!canEdit} value={title} aria-label="Tugas"
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => (title.trim() && title !== t.title ? onPatch({ title: title.trim() }) : setTitle(t.title))}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              className={clsx(cell, "font-medium min-w-0", t.done && "text-muted line-through decoration-[var(--muted)]/50")} />
            <span className="flex items-center gap-1 shrink-0">
              {t.is_idea && <span className="chip" title="Ide baru / Trend"><Sparkles className="size-3" /></span>}
              {t.carried_from && <span className="chip" title="Dipindah otomatis dari hari sebelumnya">dari {formatDate(t.carried_from)}</span>}
              {t.approval === "menunggu" && t.done && <span className="chip !bg-kunyit-soft !text-[#8a5c00] dark:!text-kunyit !border-transparent">Menunggu ACC</span>}
              {t.approval === "disetujui" && <span className="chip !bg-hijau-soft !text-hijau !border-transparent">ACC</span>}
              {t.approval === "ditolak" && <span className="chip !bg-merah-soft !text-merah !border-transparent">Ditolak</span>}
            </span>
          </div>
        </td>
        <td className="px-0.5">
          <select disabled={!canEdit} value={t.output_type ?? ""} aria-label="Jenis output"
            onChange={(e) => onPatch({ output_type: e.target.value || null })}
            className={clsx(cell, "appearance-none cursor-pointer", !t.output_type && "text-transparent hover:text-[var(--muted)] focus:text-main")}>
            <option value="">Bukan output</option>
            {outputTypes.map((o) => <option key={o.id} value={o.name}>{o.name}{o.needs_approval ? " (perlu ACC)" : ""}</option>)}
          </select>
        </td>
        <td className="px-2">
          <div className="group/p relative flex items-center gap-2 h-9">
            <div className="flex-1 h-1.5 rounded-full bg-sunken overflow-hidden">
              <div className={clsx("h-full rounded-full", t.done ? "bg-hijau" : "bg-kobalt")} style={{ width: `${progress}%` }} />
            </div>
            <span className="text-xs tabular-nums w-8 text-right text-muted">{progress}%</span>
            {canEdit && (
              <input type="range" min={0} max={100} step={10} value={progress} aria-label="Progress"
                onChange={(e) => setProgress(Number(e.target.value))} onPointerUp={commitProgress} onKeyUp={commitProgress}
                className="progress-range absolute inset-y-0 left-0 right-10 opacity-0 group-hover/p:opacity-100 focus:opacity-100 cursor-pointer" />
            )}
          </div>
        </td>
        <td className="px-0.5">
          <input type="date" disabled={!canEdit} value={t.deadline ?? ""} aria-label="Deadline"
            onChange={(e) => onPatch({ deadline: e.target.value || null })}
            data-empty={!t.deadline} className={clsx(cell, "cell-pick", deadlineTone)} />
        </td>
        <td className="pr-1 text-right">
          <button onClick={onToggleOpen} className="btn-ghost h-8 px-2 opacity-40 group-hover:opacity-100 focus:opacity-100" aria-label="Buka detail" title="Buka detail">
            <Maximize2 className="size-3.5" />
          </button>
        </td>
      </tr>
      {open && (
        <tr className="border-b border-line bg-sunken/50">
          <td />
          <td colSpan={7} className="px-2 pb-4 pt-1">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] items-start">
              <textarea className="textarea" rows={2} value={notes} disabled={!canEdit} placeholder="Catatan untuk to-do ini"
                onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== t.notes && onPatch({ notes })} />
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-2 h-9 px-3 rounded-xl border border-line bg-surface text-sm cursor-pointer select-none">
                  <input type="checkbox" checked={t.is_idea} disabled={!canEdit} onChange={(e) => onPatch({ is_idea: e.target.checked })} className="size-4 accent-[var(--color-kobalt)]" />
                  Ide baru / Trend
                </label>
                {canEdit && <button className="btn-ghost h-9 px-3 hover:text-merah" onClick={onRemove}><Trash2 className="size-4" />Hapus</button>}
              </div>
            </div>
            {t.done_at && (
              <p className="text-xs text-muted mt-2">Selesai {new Date(t.done_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })}</p>
            )}
          </td>
        </tr>
      )}
    </Fragment>
  );
}
