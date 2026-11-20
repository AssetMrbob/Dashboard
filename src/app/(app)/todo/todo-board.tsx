"use client";
import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Plus, Trash2, Sparkles, Check, X, CornerDownLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { OutputType, Profile, Todo } from "@/lib/types";
import { addDays, diffDays, formatDate, formatLongDate } from "@/lib/date";
import { Avatar } from "@/components/sidebar";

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
};

export function TodoBoard({ me, target, members, date, today, initial, outputTypes, categories, pending: initialPending }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [todos, setTodos] = useState(initial);
  const [pending, setPending] = useState(initialPending);
  const [openId, setOpenId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const isOwn = target.id === me.id;
  const canEdit = isOwn || me.role !== "member";
  const doneCount = todos.filter((t) => t.done).length;
  const sorted = [...todos].sort((a, b) => Number(a.done) - Number(b.done) || a.sort_order - b.sort_order);

  function go(params: { u?: string; d?: string }) {
    const q = new URLSearchParams();
    const u = params.u ?? target.id;
    const d = params.d ?? date;
    if (u !== me.id) q.set("u", u);
    if (d !== today) q.set("d", d);
    startTransition(() => router.push(`/todo${q.size ? `?${q}` : ""}`));
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    setTitle("");
    const { data, error } = await supabase.from("todos")
      .insert({ user_id: target.id, title: t, date }).select().single<Todo>();
    if (error) return setError("Gagal menambah to-do. Coba lagi.");
    setTodos((xs) => [...xs, data]);
    inputRef.current?.focus();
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
    if (error) {
      setPending((xs) => [t, ...xs]);
      setError(error.message);
    }
    if (t.user_id === target.id) setTodos((xs) => xs.map((x) => (x.id === t.id ? { ...x, approval } : x)));
  }

  const nameOf = (id: string) => members.find((m) => m.id === id)?.nickname ?? "";

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">To-do{!isOwn && <span className="text-muted font-normal"> · {target.nickname}</span>}</h1>
          <p className="text-sm text-muted mt-0.5">{formatLongDate(date)}</p>
        </div>
        <div className="flex items-center gap-1">
          <button className="btn-outline h-8 px-2" onClick={() => go({ d: addDays(date, -1) })} aria-label="Hari sebelumnya"><ChevronLeft className="size-4" /></button>
          <button className={clsx("btn-outline h-8 px-3 text-[13px]", date === today && "font-semibold")} onClick={() => go({ d: today })}>Hari ini</button>
          <button className="btn-outline h-8 px-2" onClick={() => go({ d: addDays(date, 1) })} aria-label="Hari berikutnya"><ChevronRight className="size-4" /></button>
        </div>
      </div>

      {/* Pilih anggota (leader & Bayu) */}
      {members.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 mb-5 -mx-1 px-1">
          {members.map((m) => (
            <button
              key={m.id}
              onClick={() => go({ u: m.id })}
              className={clsx(
                "flex items-center gap-1.5 h-8 pl-1 pr-3 rounded-full border text-[13px] whitespace-nowrap cursor-pointer",
                m.id === target.id ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900" : "border-line bg-surface text-muted hover:text-main",
              )}
            >
              <Avatar name={m.nickname} url={m.avatar_url} size={22} />
              {m.id === me.id ? "Saya" : m.nickname}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="mb-4 text-sm text-red-600 flex items-center justify-between">
          {error}
          <button className="btn-ghost h-7 px-2" onClick={() => setError("")}><X className="size-3.5" /></button>
        </div>
      )}

      {/* Menunggu persetujuan */}
      {pending.length > 0 && (
        <section className="card mb-5">
          <div className="px-4 pt-3 pb-2 text-[13px] font-medium flex items-center gap-2">
            Menunggu persetujuan <span className="chip">{pending.length}</span>
          </div>
          <ul className="divide-y divide-[var(--border)]">
            {pending.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] truncate">{t.title}</div>
                  <div className="text-xs text-muted">{nameOf(t.user_id)} · {t.output_type} · {formatDate(t.date)}</div>
                </div>
                <button className="btn-outline h-8 px-2.5 text-[13px]" onClick={() => decide(t, "ditolak")}>Tolak</button>
                <button className="btn-primary h-8 px-2.5 text-[13px]" onClick={() => decide(t, "disetujui")}><Check className="size-3.5" />Setujui</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Progress hari ini */}
      <div className="flex items-center gap-3 mb-3">
        <div className="flex-1 h-1.5 rounded-full bg-black/[.06] dark:bg-white/10 overflow-hidden">
          <div className="h-full bg-emerald-500 transition-all" style={{ width: `${todos.length ? (doneCount / todos.length) * 100 : 0}%` }} />
        </div>
        <span className="text-xs text-muted tabular-nums">{doneCount}/{todos.length} selesai</span>
      </div>

      <div className="card overflow-hidden">
        {canEdit && (
          <form onSubmit={add} className="flex items-center gap-2 px-4 h-12 border-b border-line">
            <Plus className="size-4 text-muted shrink-0" />
            <input
              ref={inputRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Tambah to-do, tekan Enter"
              className="flex-1 bg-transparent outline-none text-sm placeholder:text-zinc-400"
            />
            {title && <CornerDownLeft className="size-3.5 text-muted" />}
          </form>
        )}

        {sorted.length === 0 && <div className="text-sm text-muted text-center py-12">Belum ada to-do untuk hari ini.</div>}

        <ul className="divide-y divide-[var(--border)]">
          {sorted.map((t) => (
            <TodoRow
              key={t.id}
              t={t}
              today={today}
              open={openId === t.id}
              canEdit={canEdit}
              onToggleOpen={() => setOpenId(openId === t.id ? null : t.id)}
              onPatch={(c) => patch(t.id, c)}
              onRemove={() => remove(t.id)}
              outputTypes={outputTypes}
              categories={categories}
            />
          ))}
        </ul>
      </div>
      <p className="text-xs text-muted mt-3">To-do yang belum selesai otomatis pindah ke hari berikutnya. Hanya yang dicentang dihitung ke KPI.</p>
    </div>
  );
}

function TodoRow({
  t, today, open, canEdit, onToggleOpen, onPatch, onRemove, outputTypes, categories,
}: {
  t: Todo; today: string; open: boolean; canEdit: boolean;
  onToggleOpen: () => void; onPatch: (c: Partial<Todo>) => void; onRemove: () => void;
  outputTypes: OutputType[]; categories: string[];
}) {
  const [draft, setDraft] = useState(t.title);
  const [notes, setNotes] = useState(t.notes);
  const [progress, setProgress] = useState(t.progress);
  const [seen, setSeen] = useState(t.progress);
  if (t.progress !== seen) { setSeen(t.progress); setProgress(t.progress); }
  const commitProgress = () => progress !== t.progress && onPatch({ progress });

  return (
    <li className={clsx(open && "bg-black/[.015] dark:bg-white/[.02]")}>
      <div className="flex items-start gap-3 px-4 py-3">
        <button
          disabled={!canEdit}
          onClick={() => onPatch({ done: !t.done })}
          aria-label={t.done ? "Tandai belum selesai" : "Tandai selesai"}
          className={clsx(
            "mt-0.5 size-[18px] shrink-0 rounded-md border grid place-items-center transition-colors cursor-pointer",
            t.done ? "bg-emerald-500 border-emerald-500 text-white" : "border-zinc-300 dark:border-zinc-600 hover:border-zinc-500",
          )}
        >
          {t.done && <Check className="size-3" strokeWidth={3} />}
        </button>
        <button onClick={onToggleOpen} className="flex-1 min-w-0 text-left cursor-pointer">
          <div className={clsx("text-sm leading-snug", t.done && "text-muted line-through decoration-zinc-300 dark:decoration-zinc-600")}>{t.title}</div>
          <Chips t={t} today={today} />
        </button>
      </div>

      {open && (
        <div className="px-4 pb-4 pl-11 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">Judul</label>
            <input className="input" value={draft} disabled={!canEdit}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => draft.trim() && draft !== t.title && onPatch({ title: draft.trim() })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Progress · {progress}%</label>
            <input type="range" min={0} max={100} step={10} value={progress} disabled={!canEdit}
              onChange={(e) => setProgress(Number(e.target.value))}
              onPointerUp={commitProgress} onKeyUp={commitProgress} onBlur={commitProgress}
              className="w-full accent-zinc-900 dark:accent-white" />
          </div>
          <div>
            <label className="label">Jenis output (dipakai KPI)</label>
            <select className="input" value={t.output_type ?? ""} disabled={!canEdit}
              onChange={(e) => onPatch({ output_type: e.target.value || null })}>
              <option value="">— Bukan output KPI —</option>
              {outputTypes.map((o) => <option key={o.id} value={o.name}>{o.name}{o.needs_approval ? " · perlu ACC" : ""}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Kategori</label>
            <input className="input" list={`cat-${t.id}`} defaultValue={t.category ?? ""} disabled={!canEdit}
              placeholder="mis. Request"
              onBlur={(e) => (e.target.value.trim() || null) !== t.category && onPatch({ category: e.target.value.trim() || null })} />
            <datalist id={`cat-${t.id}`}>{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div>
            <label className="label">Deadline</label>
            <input type="date" className="input" value={t.deadline ?? ""} disabled={!canEdit}
              onChange={(e) => onPatch({ deadline: e.target.value || null })} />
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 h-9 text-sm cursor-pointer select-none">
              <input type="checkbox" checked={t.is_idea} disabled={!canEdit}
                onChange={(e) => onPatch({ is_idea: e.target.checked })}
                className="size-4 accent-zinc-900 dark:accent-white" />
              Ide baru / Trend
            </label>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Catatan</label>
            <textarea className="textarea" rows={2} value={notes} disabled={!canEdit}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => notes !== t.notes && onPatch({ notes })} />
          </div>
          {canEdit && (
            <div className="sm:col-span-2 flex justify-between items-center">
              <span className="text-xs text-muted">{t.done_at ? `Selesai ${new Date(t.done_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })}` : ""}</span>
              <button className="btn-ghost h-8 px-2 text-red-600 hover:text-red-700" onClick={onRemove}><Trash2 className="size-4" />Hapus</button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function Chips({ t, today }: { t: Todo; today: string }) {
  const chips: React.ReactNode[] = [];
  if (t.output_type) chips.push(<span key="o" className="chip !bg-accent-soft !text-accent">{t.output_type}</span>);
  if (t.category) chips.push(<span key="c" className="chip">{t.category}</span>);
  if (t.is_idea) chips.push(<span key="i" className="chip"><Sparkles className="size-3" />Ide</span>);
  if (!t.done && t.progress > 0) chips.push(<span key="p" className="chip tabular-nums">{t.progress}%</span>);
  if (t.deadline) {
    const d = diffDays(today, t.deadline);
    const late = !t.done && d < 0;
    const soon = !t.done && d >= 0 && d <= 1;
    chips.push(
      <span key="d" className={clsx("chip", late && "!bg-red-50 !text-red-700 dark:!bg-red-950/50 dark:!text-red-300", soon && "!bg-amber-50 !text-amber-800 dark:!bg-amber-950/50 dark:!text-amber-300")}>
        {t.done ? `Deadline ${formatDate(t.deadline)}` : d < 0 ? `Lewat ${-d} hari` : d === 0 ? "Deadline hari ini" : d === 1 ? "Deadline besok" : `Deadline ${formatDate(t.deadline)}`}
      </span>,
    );
  }
  if (t.carried_from) chips.push(<span key="cf" className="chip">dari {formatDate(t.carried_from)}</span>);
  if (t.approval === "menunggu" && t.done) chips.push(<span key="a" className="chip !bg-amber-50 !text-amber-800 dark:!bg-amber-950/50 dark:!text-amber-300">Menunggu ACC</span>);
  if (t.approval === "disetujui") chips.push(<span key="a" className="chip !bg-emerald-50 !text-emerald-700 dark:!bg-emerald-950/50 dark:!text-emerald-300">ACC</span>);
  if (t.approval === "ditolak") chips.push(<span key="a" className="chip !bg-red-50 !text-red-700 dark:!bg-red-950/50 dark:!text-red-300">Ditolak</span>);
  if (!chips.length) return null;
  return <div className="flex flex-wrap gap-1 mt-1.5">{chips}</div>;
}
