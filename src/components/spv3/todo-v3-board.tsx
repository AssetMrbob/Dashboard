"use client";
/**
 * TodoV3Board — Operational To-do Board menggunakan Mr.BOB SPV V3 Design System
 *
 * READ-ONLY PREVIEW: Semua mutasi (add/patch/remove/decide) diblokir saat isLive=true.
 * Tombol aksi tetap tampil tapi melempar toast "Mode pratinjau read-only".
 */
import {
  Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, useTransition,
} from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import {
  Plus, Check, Clock, Tag, Layers, Gauge, CalendarDays, ChevronLeft, ChevronRight,
  Sparkles, BadgeCheck, ArrowRightCircle, CalendarRange, Calendar, Trash2, Maximize2,
  ChevronDown, AlertCircle, Info, Lock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { OutputType, Profile, Project, Todo } from "@/lib/types";
import { addDays, diffDays, formatDate, formatLongDate, todayWib } from "@/lib/date";
import { Avatar } from "@/components/avatar";
import { CustomDropdown } from "@/components/custom-dropdown";
import { TodoCalendarArchive } from "@/components/todo-calendar-archive";
import { Pill } from "@/components/spv3/kit";
import { LoadingState, EmptyState } from "@/components/spv3/states";
import { useSort } from "@/lib/use-sort";
import { SortTh } from "@/components/sort-th";
import { Button } from "@/components/ui/button";
// Dialog imported only for future use — removed unused imports
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// ── Types ────────────────────────────────────────────────────────────────────
export type TodoV3BoardProps = {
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
  isLive?: boolean; // true = read-only preview mode
};

// ── Helpers ──────────────────────────────────────────────────────────────────
const TAGS = [
  "bg-[var(--s3-brand-4)] text-[var(--s3-action)]",
  "bg-[color-mix(in_srgb,var(--s3-ok)_12%,transparent)] text-[var(--s3-ok)]",
  "bg-[color-mix(in_srgb,var(--s3-warn)_12%,transparent)] text-[var(--s3-warn)]",
  "bg-[var(--s3-nested)] text-[var(--s3-muted)] border border-[var(--s3-border)]",
];
const tagColor = (s: string) => {
  let h = 0;
  for (const c of s) h = ((h * 31 + c.charCodeAt(0)) >>> 0);
  return TAGS[h % TAGS.length];
};

const sortTodos = (a: Todo, b: Todo) =>
  Number(a.done) - Number(b.done) ||
  (a.start_time ?? "99").localeCompare(b.start_time ?? "99") ||
  a.sort_order - b.sort_order;

const deadlineTone = (t: Todo, today: string): string => {
  if (t.done || !t.deadline) return "";
  const d = diffDays(today, t.deadline);
  return d < 0
    ? "text-[var(--s3-bad)] font-semibold"
    : d <= 1
    ? "text-[var(--s3-warn)] font-semibold"
    : "";
};

function insertAt<T extends { id: string }>(xs: T[], index: number, item: T) {
  if (xs.some((x) => x.id === item.id)) return xs;
  const out = [...xs];
  out.splice(Math.min(Math.max(index, 0), out.length), 0, item);
  return out;
}

// ── Read-only notice ─────────────────────────────────────────────────────────
function ReadOnlyBanner() {
  return (
    <div className="flex items-center gap-2 px-4 py-2.5 rounded-[var(--s3-radius-sm)] bg-[var(--s3-brand-4)] border border-[var(--s3-brand-3)] text-sm text-[var(--s3-action)]">
      <Lock className="size-4 shrink-0" />
      <span className="font-semibold">Mode Pratinjau Read-Only</span>
      <span className="text-[var(--s3-muted)] font-normal ml-1">
        — Data langsung dari sistem operasional. Aksi tulis dinonaktifkan.
      </span>
    </div>
  );
}

// ── Status Chips ─────────────────────────────────────────────────────────────
function StatusChips({ t }: { t: Todo }) {
  return (
    <>
      {t.is_idea && (
        <Pill tone="brand">
          <Sparkles className="size-3 mr-1" aria-hidden />Ide
        </Pill>
      )}
      {t.carried_from && (
        <Pill tone="neutral">dari {formatDate(t.carried_from)}</Pill>
      )}
      {t.approval === "menunggu" && t.done && (
        <Pill tone="warn">Menunggu ACC</Pill>
      )}
      {t.approval === "disetujui" && <Pill tone="ok">ACC ✓</Pill>}
      {t.approval === "ditolak" && <Pill tone="bad">Ditolak</Pill>}
    </>
  );
}

// ── Done Checkbox ─────────────────────────────────────────────────────────────
function DoneBox({ t, canEdit, onPatch, isLive }: { t: Todo; canEdit: boolean; onPatch: (c: Partial<Todo>) => void; isLive?: boolean }) {
  const disabled = !canEdit || isLive;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={t.done}
      disabled={disabled}
      onClick={() => !isLive && onPatch({ done: !t.done })}
      aria-label={`${t.done ? "Batalkan selesai" : "Tandai selesai"}: ${t.title}`}
      className="group/c size-11 md:size-8 shrink-0 grid place-items-center rounded-lg cursor-pointer disabled:cursor-default"
    >
      <span
        className={cn(
          "size-5 md:size-[18px] rounded-[5px] border grid place-items-center transition-colors",
          t.done
            ? "bg-[var(--s3-action)] border-[var(--s3-action)] text-white"
            : "border-[var(--s3-muted)] group-hover/c:border-[var(--s3-action)]",
          disabled && "opacity-60"
        )}
      >
        {t.done && <Check className="size-3" strokeWidth={3.5} aria-hidden />}
      </span>
    </button>
  );
}

// ── Approval Panel ───────────────────────────────────────────────────────────
function ApprovalPanel({
  pending, isLive, onDecide, nameOf,
}: {
  pending: Todo[];
  isLive?: boolean;
  onDecide: (t: Todo, v: "disetujui" | "ditolak") => void;
  nameOf: (id: string) => string;
}) {
  if (pending.length === 0) return null;
  return (
    <motion.section
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="s3-surface p-4 border-[var(--s3-warn)] bg-[color-mix(in_srgb,var(--s3-warn-fill)_8%,var(--s3-card))]"
      aria-labelledby="judul-acc"
    >
      <div className="flex items-center justify-between pb-3 border-b border-[var(--s3-border)] mb-3">
        <h2 id="judul-acc" className="text-sm font-extrabold text-[var(--s3-warn)] flex items-center gap-2">
          <Sparkles className="size-4" /> Menunggu Persetujuan ACC
        </h2>
        <Pill tone="warn">{pending.length} to-do</Pill>
      </div>

      <ul className="divide-y divide-[var(--s3-border)]">
        {pending.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-[var(--s3-text)]">{t.title}</div>
              <div className="text-xs text-[var(--s3-muted)] mt-0.5">
                {nameOf(t.user_id)} ·{" "}
                <span className="font-semibold text-[var(--s3-text)]">{t.output_type}</span> ·{" "}
                {formatDate(t.date)}
              </div>
            </div>
            {isLive ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--s3-muted)] bg-[var(--s3-nested)] border border-[var(--s3-border)] cursor-not-allowed">
                    <Lock className="size-3" /> ACC dinonaktifkan
                  </span>
                </TooltipTrigger>
                <TooltipContent>Mode pratinjau read-only · Persetujuan dilakukan di menu To-do resmi</TooltipContent>
              </Tooltip>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  className="h-8 px-3 text-xs font-bold border-[var(--s3-bad)] text-[var(--s3-bad)] hover:bg-[var(--s3-bad-soft)]"
                  onClick={() => onDecide(t, "ditolak")}
                >
                  Tolak
                </Button>
                <Button
                  size="sm"
                  className="h-8 px-3 text-xs font-bold bg-[var(--s3-ok)] text-white hover:brightness-110"
                  onClick={() => onDecide(t, "disetujui")}
                >
                  <Check className="size-3.5 mr-1" strokeWidth={3} /> Setujui
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </motion.section>
  );
}

// ── Date Navigation ──────────────────────────────────────────────────────────
function DateNav({
  date, today, tab, onGo, archiveOpen, onArchiveOpen,
}: {
  date: string;
  today: string;
  tab: "today" | "tomorrow" | "other";
  onGo: (d: string) => void;
  archiveOpen: boolean;
  onArchiveOpen: (v: boolean) => void;
}) {
  const tabCls = (on: boolean) =>
    cn(
      "inline-flex items-center gap-2 h-8 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer",
      on
        ? "bg-[var(--s3-card)] text-[var(--s3-action)] shadow-sm font-black"
        : "text-[var(--s3-muted)] hover:text-[var(--s3-text)] hover:bg-[color-mix(in_srgb,var(--s3-text)_5%,transparent)]"
    );
  const tomorrow = addDays(today, 1);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex p-1 rounded-xl bg-[var(--s3-nested)] border border-[var(--s3-border)] items-center gap-1">
        <button onClick={() => onGo(todayWib())} className={tabCls(tab === "today")} aria-pressed={tab === "today"}>
          <BadgeCheck className={cn("size-4", tab === "today" ? "text-[var(--s3-action)]" : "text-[var(--s3-muted)]")} />
          Hari Ini
        </button>
        <button onClick={() => onGo(addDays(todayWib(), 1))} className={tabCls(tab === "tomorrow")} aria-pressed={tab === "tomorrow"}>
          <ArrowRightCircle className={cn("size-4", tab === "tomorrow" ? "text-[var(--s3-action)]" : "text-[var(--s3-muted)]")} />
          Besok
        </button>
        <label className={cn(tabCls(tab === "other"), "relative cursor-pointer")}>
          <CalendarRange className={cn("size-4", tab === "other" ? "text-[var(--s3-action)]" : "text-[var(--s3-muted)]")} />
          {tab === "other" ? formatDate(date, { weekday: "short", day: "numeric", month: "short" }) : "Tanggal Lain"}
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && onGo(e.target.value)}
            className="absolute inset-0 opacity-0 cursor-pointer"
            aria-label="Pilih tanggal"
          />
        </label>
      </div>

      <button
        type="button"
        onClick={() => onArchiveOpen(true)}
        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-bold border border-[var(--s3-border)] bg-[var(--s3-card)] hover:bg-[var(--s3-nested)] transition-colors"
      >
        <Calendar className="size-4 text-[var(--s3-action)]" />
        <span>Arsip Kalender</span>
      </button>

      <div className="flex items-center rounded-lg bg-[var(--s3-nested)] border border-[var(--s3-border)] p-0.5 ml-auto">
        <button
          className="size-8 grid place-items-center rounded-md hover:bg-[var(--s3-card)] transition-colors text-[var(--s3-muted)] hover:text-[var(--s3-text)]"
          onClick={() => onGo(addDays(date, -1))}
          aria-label="Hari sebelumnya"
        >
          <ChevronLeft className="size-4" />
        </button>
        <button
          className="size-8 grid place-items-center rounded-md hover:bg-[var(--s3-card)] transition-colors text-[var(--s3-muted)] hover:text-[var(--s3-text)]"
          onClick={() => onGo(addDays(date, 1))}
          aria-label="Hari berikutnya"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
}

// ── Summary Bar ──────────────────────────────────────────────────────────────
function SummaryBar({ todos }: { todos: Todo[] }) {
  const done = todos.filter((t) => t.done).length;
  const total = todos.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const accPending = todos.filter((t) => t.done && t.approval === "menunggu").length;

  return (
    <div className="s3-surface px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
      {/* Progress bar */}
      <div className="flex items-center gap-3 flex-1 min-w-[200px]">
        <div className="flex-1 h-2 rounded-full bg-[var(--s3-nested)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--s3-action)] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="text-sm font-black s3-tnum text-[var(--s3-text)] shrink-0">
          {done}/{total}
        </span>
        <span
          className={cn(
            "text-xs font-black px-2 py-0.5 rounded-full s3-tnum",
            pct === 100
              ? "bg-[color-mix(in_srgb,var(--s3-ok)_15%,transparent)] text-[var(--s3-ok)]"
              : "bg-[var(--s3-brand-4)] text-[var(--s3-action)]"
          )}
        >
          {pct}%
        </span>
      </div>

      {/* Stat chips */}
      <div className="flex items-center gap-3 text-xs text-[var(--s3-muted)]">
        {accPending > 0 && (
          <span className="flex items-center gap-1 text-[var(--s3-warn)] font-semibold">
            <AlertCircle className="size-3.5" />
            {accPending} menunggu ACC
          </span>
        )}
        <span className="text-[var(--s3-muted)]">
          Yang belum selesai otomatis pindah ke hari berikutnya
        </span>
      </div>
    </div>
  );
}

// ── Main Board ───────────────────────────────────────────────────────────────
export function TodoV3Board({
  me, target, members, date, today, initial, outputTypes, categories,
  pending: initialPending, projects, focusApproval, isLive = false,
}: TodoV3BoardProps) {
  const router = useRouter();
  const [todos, setTodos] = useState(initial);
  const [pending, setPending] = useState(initialPending);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [showNew, setShowNew] = useState(initial.length === 0);
  const [notice, setNotice] = useState("");
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [regOutputs, setRegOutputs] = useState<OutputType[]>(outputTypes);
  const [regCats, setRegCats] = useState<string[]>(categories);

  const newRef = useRef<HTMLInputElement>(null);
  const newMobileRef = useRef<HTMLInputElement>(null);
  const approvalRef = useRef<HTMLElement>(null);
  const todosRef = useRef(todos);
  const pendingRef = useRef(pending);
  const newId = useId();

  useEffect(() => { todosRef.current = todos; });
  useEffect(() => { pendingRef.current = pending; });

  useEffect(() => { setTodos(initial); }, [initial]);
  useEffect(() => { setRegOutputs(outputTypes); }, [outputTypes]);
  useEffect(() => { setRegCats(categories); }, [categories]);

  useEffect(() => {
    if (!focusApproval || !approvalRef.current) return;
    approvalRef.current.scrollIntoView({ block: "start" });
    approvalRef.current.focus({ preventScroll: true });
  }, [focusApproval]);

  const isOwn = target.id === me.id;
  const canEdit = (isOwn || me.role !== "member") && !isLive;

  const bawaan = useMemo(() => [...todos].sort(sortTodos), [todos]);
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
  const tab = date === today ? "today" : date === addDays(today, 1) ? "tomorrow" : "other";

  function go(d: string) {
    const q = new URLSearchParams();
    if (target.id !== me.id) q.set("u", target.id);
    if (d !== todayWib()) q.set("d", d);
    startTransition(() => router.push(`/preview-dashboard/todo-v3${q.size ? `?${q}` : ""}`));
  }

  function goUser(uid: string) {
    const q = new URLSearchParams();
    if (uid !== me.id) q.set("u", uid);
    if (date !== todayWib()) q.set("d", date);
    startTransition(() => router.push(`/preview-dashboard/todo-v3${q.size ? `?${q}` : ""}`));
  }

  // ── Mutations blocked in isLive mode ──────────────────────────────────────
  const readOnlyGuard = useCallback(() => {
    if (isLive) {
      setNotice("Mode pratinjau read-only — aksi tulis dinonaktifkan.");
      return true;
    }
    return false;
  }, [isLive]);

  async function add(title: string, focusAfter: React.RefObject<HTMLInputElement | null>) {
    if (readOnlyGuard()) return;
    // In real mode this would call supabase INSERT
    setNotice("Tambah to-do hanya tersedia di halaman /todo resmi.");
  }

  async function patch(id: string, changes: Partial<Todo>) {
    if (readOnlyGuard()) return;
    setNotice("Edit to-do hanya tersedia di halaman /todo resmi.");
  }

  async function remove(id: string) {
    if (readOnlyGuard()) return;
    setNotice("Hapus to-do hanya tersedia di halaman /todo resmi.");
  }

  async function decide(t: Todo, approval: "disetujui" | "ditolak") {
    if (readOnlyGuard()) return;
    setNotice("Persetujuan hanya tersedia di halaman /todo resmi.");
  }

  const nameOf = (id: string) => members.find((m) => m.id === id)?.nickname ?? id.slice(0, 8);

  const doneCount = todos.filter((t) => t.done).length;

  return (
    <div className="space-y-5">
      {/* Read-only banner */}
      {isLive && <ReadOnlyBanner />}

      {/* Notice toast */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-[var(--s3-radius-sm)] bg-[var(--s3-brand-4)] border border-[var(--s3-brand-3)] text-sm text-[var(--s3-action)]"
          >
            <Info className="size-4 shrink-0" />
            <span>{notice}</span>
            <button onClick={() => setNotice("")} className="ml-auto text-[var(--s3-muted)] hover:text-[var(--s3-text)]">✕</button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Member switcher (Leader/SPV only) */}
      {members.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none" role="group" aria-label="Pilih anggota">
          {members.map((m) => (
            <button
              key={m.id}
              onClick={() => goUser(m.id)}
              aria-pressed={m.id === target.id}
              className={cn(
                "flex items-center gap-2 h-9 pl-1.5 pr-3.5 rounded-full border text-xs font-semibold whitespace-nowrap cursor-pointer transition-all shrink-0",
                m.id === target.id
                  ? "border-[var(--s3-action)] bg-[var(--s3-brand-4)] text-[var(--s3-action)] font-bold shadow-sm"
                  : "border-[var(--s3-border)] bg-[var(--s3-card)] text-[var(--s3-muted)] hover:text-[var(--s3-text)] hover:bg-[var(--s3-nested)]"
              )}
            >
              <Avatar name={m.nickname} url={m.avatar_url} size={24} />
              {m.id === me.id ? "Saya" : m.nickname}
            </button>
          ))}
        </div>
      )}

      {/* Approval section */}
      {(pending.length > 0 || focusApproval) && (
        <section ref={approvalRef} tabIndex={-1} className="outline-none focus-visible:ring-2 focus-visible:ring-[var(--s3-brand)] scroll-mt-20">
          <ApprovalPanel pending={pending} isLive={isLive} onDecide={decide} nameOf={nameOf} />
        </section>
      )}

      {/* Summary bar */}
      <SummaryBar todos={todos} />

      {/* Date navigation + action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateNav
          date={date}
          today={today}
          tab={tab}
          onGo={go}
          archiveOpen={archiveOpen}
          onArchiveOpen={setArchiveOpen}
        />
        {!isLive && (
          <button
            className="inline-flex items-center gap-2 h-9 px-4 rounded-xl text-xs font-bold bg-[var(--s3-action)] text-white hover:bg-[var(--s3-action-hover)] transition-colors shadow-sm"
            onClick={() => { setShowNew(true); setTimeout(() => newRef.current?.focus(), 0); }}
          >
            <Plus className="size-4" /> Tambah To-do
          </button>
        )}
      </div>

      {/* Task workspace */}
      <div className={cn("transition-opacity", isPending && "opacity-60")} aria-busy={isPending}>
        {/* Mobile: card list */}
        <div className="md:hidden mt-2">
          <ul className="space-y-2">
            {sorted.map((t) => (
              <MobileCard
                key={t.id}
                t={t}
                today={today}
                canEdit={canEdit}
                isLive={isLive}
                open={openId === t.id}
                onToggleOpen={() => setOpenId(openId === t.id ? null : t.id)}
                onPatch={(c) => patch(t.id, c)}
                onRemove={() => remove(t.id)}
                outputTypes={regOutputs}
                categories={regCats}
              />
            ))}
          </ul>
          {sorted.length === 0 && (
            <EmptyState
              title="Belum ada to-do di tanggal ini"
              body={isLive ? "Lihat tanggal lain atau buka halaman /todo untuk menambah tugas." : "Ketik tugas baru di bawah untuk memulai."}
            />
          )}
          {!isLive && (
            <form className="flex gap-2 mt-3" onSubmit={(e) => { e.preventDefault(); void add(draft, newMobileRef); }}>
              <input
                ref={newMobileRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={sorted.length ? "Tugas baru" : "Ketik tugas pertama"}
                className="flex-1 h-11 px-3 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] text-sm placeholder:text-[var(--s3-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s3-brand)] transition-all"
                enterKeyHint="done"
              />
              <button
                className="h-11 px-4 rounded-xl bg-[var(--s3-action)] text-white text-sm font-bold disabled:opacity-50"
                disabled={adding || !draft.trim()}
              >
                {adding ? "…" : "Tambah"}
              </button>
            </form>
          )}
        </div>

        {/* Desktop: table */}
        <div className="hidden md:block">
          <div className="s3-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[760px] border-collapse">
                <thead>
                  <tr className="border-b border-[var(--s3-border)] text-[var(--s3-muted)] text-[13px]">
                    <SortTh className="w-10 py-3 pl-3 text-left" label={<><span className="sr-only">Selesai</span><Check className="size-4" strokeWidth={2.5} aria-hidden /></>} k="selesai" sort={tabel.sort} onSort={tabel.toggle} />
                    <SortTh className="py-3 px-2 font-medium text-left" label={<span className="inline-flex items-center gap-1.5"><Layers className="size-4" aria-hidden />Tugas</span>} k="tugas" sort={tabel.sort} onSort={tabel.toggle} />
                    <SortTh className="w-24 py-3 px-2 font-medium text-left" label={<span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden />Jam</span>} k="jam" sort={tabel.sort} onSort={tabel.toggle} />
                    <SortTh className="w-36 py-3 px-2 font-medium text-left" label={<span className="inline-flex items-center gap-1.5"><Tag className="size-4" aria-hidden />Kategori</span>} k="kategori" sort={tabel.sort} onSort={tabel.toggle} />
                    <SortTh className="w-40 py-3 px-2 font-medium text-left" label={<span className="inline-flex items-center gap-1.5"><Layers className="size-4" aria-hidden />Jenis Output</span>} k="output" sort={tabel.sort} onSort={tabel.toggle} />
                    <SortTh className="w-32 py-3 px-2 font-medium text-left" label={<span className="inline-flex items-center gap-1.5"><Gauge className="size-4" aria-hidden />Progress</span>} k="progress" sort={tabel.sort} onSort={tabel.toggle} />
                    <SortTh className="w-32 py-3 px-2 font-medium text-left" label={<span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden />Deadline</span>} k="deadline" sort={tabel.sort} onSort={tabel.toggle} />
                    <th className="w-16 pr-3 text-right font-medium"><span className="sr-only">Aksi</span></th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((t) => (
                    <DesktopRow
                      key={t.id}
                      t={t}
                      today={today}
                      canEdit={canEdit}
                      isLive={isLive}
                      open={openId === t.id}
                      onToggleOpen={() => setOpenId(openId === t.id ? null : t.id)}
                      onPatch={(c) => patch(t.id, c)}
                      onRemove={() => remove(t.id)}
                      outputTypes={regOutputs}
                      categories={regCats}
                    />
                  ))}
                  {!isLive && showNew && (
                    <tr className="border-b border-[var(--s3-border)]">
                      <td className="pl-3"><Plus className="size-4 text-[var(--s3-muted)]" aria-hidden /></td>
                      <td colSpan={7} className="py-1">
                        <form onSubmit={(e) => { e.preventDefault(); void add(draft, newRef); }}>
                          <input
                            ref={newRef}
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            aria-label="To-do baru"
                            placeholder="Ketik tugas lalu tekan Enter"
                            onKeyDown={(e) => { if (e.key === "Escape" && !draft && todos.length > 0) setShowNew(false); }}
                            className="w-full h-9 px-2 bg-transparent rounded-md border border-transparent outline-none text-sm hover:bg-[var(--s3-nested)] focus:bg-[var(--s3-card)] focus:border-[var(--s3-action)]/60 placeholder:text-[var(--s3-muted)]"
                          />
                        </form>
                      </td>
                    </tr>
                  )}
                  {sorted.length === 0 && !showNew && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-[var(--s3-muted)] text-sm">
                        {isLive ? "Tidak ada to-do di tanggal ini." : "Belum ada to-do — klik Tambah To-do untuk memulai."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {!isLive && (
              <div className="flex justify-center p-4 border-t border-[var(--s3-border)]">
                <button
                  onClick={() => { setShowNew(true); setTimeout(() => newRef.current?.focus(), 0); }}
                  className="inline-flex items-center gap-2 h-9 px-4 rounded-lg text-sm border border-[var(--s3-border)] hover:bg-[var(--s3-nested)] text-[var(--s3-muted)] hover:text-[var(--s3-text)] transition-colors"
                >
                  <Plus className="size-4" /> Tambah tugas
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Calendar archive modal */}
      <TodoCalendarArchive
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        userId={target.id}
        userName={target.nickname}
        currentDate={date}
        onSelectDate={(newDate) => go(newDate)}
      />
    </div>
  );
}

// ── Desktop Row ──────────────────────────────────────────────────────────────
type RowProps = {
  t: Todo; today: string; canEdit: boolean; isLive?: boolean; open: boolean;
  onToggleOpen: () => void; onPatch: (c: Partial<Todo>) => void; onRemove: () => void;
  outputTypes: OutputType[]; categories: string[];
};

function useSynced<T>(value: T) {
  const [v, setV] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) { setSeen(value); setV(value); }
  return [v, setV] as const;
}

function DesktopRow({ t, today, canEdit, isLive, open, onToggleOpen, onPatch, onRemove, outputTypes, categories }: RowProps) {
  const [title, setTitle] = useSynced(t.title);
  const [progress, setProgress] = useSynced(t.progress);
  const detailId = useId();
  const commitProgress = () => progress !== t.progress && onPatch({ progress });
  const cell = "w-full h-9 px-2 bg-transparent rounded-md border border-transparent outline-none text-sm hover:bg-[var(--s3-nested)] focus:bg-[var(--s3-card)] focus:border-[var(--s3-action)]/60 disabled:hover:bg-transparent";

  return (
    <Fragment>
      <tr className={cn("group border-b border-[var(--s3-border)] hover:bg-[var(--s3-nested)]/40 transition-colors", open && "bg-[var(--s3-nested)]/40")}>
        <td className="pl-1 py-0.5">
          <DoneBox t={t} canEdit={canEdit} onPatch={onPatch} isLive={isLive} />
        </td>
        <td className="px-0.5">
          <div className="flex items-center gap-1.5">
            <input
              disabled={!canEdit}
              value={title}
              aria-label="Tugas"
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => title.trim() && title !== t.title ? onPatch({ title: title.trim() }) : setTitle(t.title)}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              className={cn(cell, "font-medium min-w-0", t.done && "text-[var(--s3-muted)] line-through decoration-[var(--s3-muted)]/50")}
            />
            <span className="flex items-center gap-1 shrink-0"><StatusChips t={t} /></span>
          </div>
        </td>
        <td className="px-0.5">
          <input
            type="time"
            disabled={!canEdit}
            value={t.start_time?.slice(0, 5) ?? ""}
            aria-label={`Jam: ${t.title}`}
            onChange={(e) => onPatch({ start_time: e.target.value || null })}
            className={cn(cell, "s3-tnum")}
          />
        </td>
        <td className="px-0.5">
          {canEdit ? (
            <CustomDropdown
              value={t.category ?? null}
              onChange={(v) => onPatch({ category: v })}
              options={categories.map((c) => ({ value: c, label: c }))}
              placeholder="Pilih"
              disabled={!canEdit}
              clearLabel="Tanpa kategori"
              size="sm"
              renderTrigger={() => (
                <button disabled={!canEdit} className="h-9 px-2 w-full text-left rounded-md hover:bg-[var(--s3-nested)] cursor-pointer disabled:cursor-default flex items-center justify-between gap-1 group/cat">
                  {t.category ? (
                    <span className={cn("inline-flex items-center h-6 px-2 rounded-md text-xs font-semibold max-w-[120px] truncate", tagColor(t.category))}>
                      {t.category}
                    </span>
                  ) : (
                    <span className="text-[var(--s3-muted)]/40 text-xs group-hover/cat:text-[var(--s3-muted)]">Pilih</span>
                  )}
                  <ChevronDown className="size-3 text-[var(--s3-muted)]/30 group-hover/cat:text-[var(--s3-muted)] shrink-0" />
                </button>
              )}
            />
          ) : (
            <span className={cn("inline-flex items-center h-6 px-2 rounded-md text-xs font-semibold truncate", t.category ? tagColor(t.category) : "")}>
              {t.category ?? <span className="text-[var(--s3-muted)]">—</span>}
            </span>
          )}
        </td>
        <td className="px-0.5">
          {canEdit ? (
            <CustomDropdown
              value={t.output_type}
              onChange={(v) => onPatch({ output_type: v })}
              options={outputTypes.map((o) => ({ value: o.name, label: o.name, badge: o.needs_approval ? "perlu ACC" : undefined }))}
              placeholder="Bukan output"
              disabled={!canEdit}
              clearLabel="Bukan output"
              size="sm"
              renderTrigger={() => (
                <button disabled={!canEdit} className="h-9 px-2 w-full text-left rounded-md hover:bg-[var(--s3-nested)] cursor-pointer disabled:cursor-default flex items-center justify-between gap-1 group/out">
                  {t.output_type ? (
                    <span className="font-semibold text-[var(--s3-text)] text-xs truncate max-w-[130px]">{t.output_type}</span>
                  ) : (
                    <span className="text-[var(--s3-muted)]/40 text-xs group-hover/out:text-[var(--s3-muted)]">Pilih</span>
                  )}
                  <ChevronDown className="size-3 text-[var(--s3-muted)]/30 group-hover/out:text-[var(--s3-muted)] shrink-0" />
                </button>
              )}
            />
          ) : (
            <span className="text-xs text-[var(--s3-text)] font-medium px-2">
              {t.output_type ?? <span className="text-[var(--s3-muted)]">—</span>}
            </span>
          )}
        </td>
        <td className="px-2">
          <div className="group/p relative flex items-center gap-2 h-9">
            <div className="flex-1 h-1.5 rounded-full bg-[var(--s3-nested)] overflow-hidden">
              <div
                className={cn("h-full rounded-full", t.done ? "bg-[var(--s3-ok)]" : "bg-[var(--s3-action)]")}
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-xs s3-tnum w-8 text-right text-[var(--s3-muted)]">{progress}%</span>
            {canEdit && (
              <input
                type="range" min={0} max={100} step={10} value={progress}
                aria-label={`Progress: ${t.title}`}
                onChange={(e) => setProgress(Number(e.target.value))}
                onPointerUp={commitProgress} onKeyUp={commitProgress} onBlur={commitProgress}
                className="absolute inset-y-0 left-0 right-10 opacity-0 group-hover/p:opacity-100 focus:opacity-100 cursor-pointer"
              />
            )}
          </div>
        </td>
        <td className="px-0.5">
          <input
            type="date"
            disabled={!canEdit}
            value={t.deadline ?? ""}
            aria-label={`Deadline: ${t.title}`}
            onChange={(e) => onPatch({ deadline: e.target.value || null })}
            className={cn(cell, "s3-tnum", deadlineTone(t, today))}
          />
        </td>
        <td className="pr-1 text-right whitespace-nowrap">
          <div className="flex items-center justify-end gap-1">
            <button
              onClick={onToggleOpen}
              aria-expanded={open}
              aria-controls={detailId}
              className="size-8 grid place-items-center rounded-lg opacity-40 group-hover:opacity-100 focus:opacity-100 hover:bg-[var(--s3-nested)] text-[var(--s3-muted)] hover:text-[var(--s3-text)] transition-all cursor-pointer"
              aria-label={`Detail: ${t.title}`}
              title="Buka detail"
            >
              <Maximize2 className="size-3.5" />
            </button>
            {canEdit && (
              <button
                onClick={onRemove}
                className="size-8 grid place-items-center rounded-lg opacity-40 group-hover:opacity-100 focus:opacity-100 hover:bg-[color-mix(in_srgb,var(--s3-bad)_10%,transparent)] text-[var(--s3-muted)] hover:text-[var(--s3-bad)] transition-all cursor-pointer"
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
        <tr id={detailId} className="border-b border-[var(--s3-border)] bg-[var(--s3-nested)]/40">
          <td />
          <td colSpan={7} className="px-2 pb-4 pt-2">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] items-start">
              <textarea
                className="w-full px-3 py-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] text-sm placeholder:text-[var(--s3-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s3-brand)] resize-none"
                rows={2}
                value={t.notes}
                disabled={!canEdit}
                placeholder="Catatan untuk to-do ini"
                aria-label={`Catatan: ${t.title}`}
                onChange={(e) => onPatch({ notes: e.target.value })}
              />
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-2 h-9 px-3 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] text-sm cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={t.is_idea}
                    disabled={!canEdit}
                    onChange={(e) => onPatch({ is_idea: e.target.checked })}
                    className="size-4 accent-[var(--s3-action)]"
                  />
                  Ide baru / Trend
                </label>
                {canEdit && (
                  <button className="inline-flex items-center gap-2 h-9 px-3 rounded-xl text-sm text-[var(--s3-bad)] hover:bg-[color-mix(in_srgb,var(--s3-bad)_10%,transparent)]" onClick={onRemove}>
                    <Trash2 className="size-4" /> Hapus
                  </button>
                )}
              </div>
            </div>
            {t.done_at && (
              <p className="text-xs text-[var(--s3-muted)] mt-2">
                Selesai {new Date(t.done_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })}
              </p>
            )}
          </td>
        </tr>
      )}
    </Fragment>
  );
}

// ── Mobile Card ──────────────────────────────────────────────────────────────
function MobileCard({ t, today, canEdit, isLive, open, onToggleOpen, onPatch, onRemove, outputTypes, categories }: RowProps) {
  const [title, setTitle] = useSynced(t.title);
  const [progress, setProgress] = useSynced(t.progress);
  const id = useId();
  const commitProgress = () => progress !== t.progress && onPatch({ progress });

  return (
    <li className={cn("s3-surface overflow-hidden transition-all", open && "border-[var(--s3-action)]/40")}>
      <div className="flex items-start gap-0.5 pl-0.5">
        <DoneBox t={t} canEdit={canEdit} onPatch={onPatch} isLive={isLive} />
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={open}
          aria-controls={`${id}-detail`}
          className="flex-1 min-w-0 min-h-11 text-left py-2.5 pr-3 cursor-pointer"
        >
          <span className={cn("block font-medium leading-snug break-words text-sm", t.done && "text-[var(--s3-muted)] line-through")}>
            {t.title}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--s3-muted)]">
            {t.start_time && <span className="s3-tnum inline-flex items-center gap-1"><Clock className="size-3" />{t.start_time.slice(0, 5)}</span>}
            {t.output_type && <span className="inline-flex items-center gap-1"><Layers className="size-3" />{t.output_type}</span>}
            <span className="s3-tnum inline-flex items-center gap-1"><Gauge className="size-3" />{t.progress}%</span>
            {t.deadline && (
              <span className={cn("inline-flex items-center gap-1", deadlineTone(t, today))}>
                <CalendarDays className="size-3" />{formatDate(t.deadline)}
              </span>
            )}
            <StatusChips t={t} />
          </span>
        </button>
      </div>
      <div id={`${id}-detail`} hidden={!open} className="border-t border-[var(--s3-border)] px-3 py-3 space-y-3">
        {open && (
          <>
            <div>
              <label className="text-xs font-semibold text-[var(--s3-muted)] mb-1 block">Tugas</label>
              <input
                className="w-full h-10 px-3 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--s3-brand)]"
                value={title}
                disabled={!canEdit}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => title.trim() && title !== t.title ? onPatch({ title: title.trim() }) : setTitle(t.title)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-[var(--s3-muted)] mb-1 block">Jam</label>
                <input type="time" className="w-full h-10 px-3 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] text-sm s3-tnum" disabled={!canEdit} value={t.start_time?.slice(0, 5) ?? ""} onChange={(e) => onPatch({ start_time: e.target.value || null })} />
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--s3-muted)] mb-1 block">Deadline</label>
                <input type="date" className="w-full h-10 px-3 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] text-sm s3-tnum" disabled={!canEdit} value={t.deadline ?? ""} onChange={(e) => onPatch({ deadline: e.target.value || null })} />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-[var(--s3-muted)] mb-1 block">Progress: <span className="s3-tnum text-[var(--s3-text)]">{progress}%</span></label>
              <input type="range" min={0} max={100} step={10} value={progress} disabled={!canEdit} onChange={(e) => setProgress(Number(e.target.value))} onPointerUp={commitProgress} onBlur={commitProgress} className="w-full h-11 cursor-pointer accent-[var(--s3-action)]" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[var(--s3-muted)] mb-1 block">Catatan</label>
              <textarea className="w-full px-3 py-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] text-sm resize-none" rows={2} value={t.notes} disabled={!canEdit} placeholder="Catatan untuk to-do ini" onChange={(e) => onPatch({ notes: e.target.value })} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 min-h-11 text-sm cursor-pointer select-none">
                <input type="checkbox" checked={t.is_idea} disabled={!canEdit} onChange={(e) => onPatch({ is_idea: e.target.checked })} className="size-5 accent-[var(--s3-action)]" />
                Ide baru / Trend
              </label>
              {canEdit && (
                <button className="inline-flex items-center gap-2 text-sm text-[var(--s3-bad)] hover:bg-[color-mix(in_srgb,var(--s3-bad)_10%,transparent)] px-3 py-2 rounded-xl" onClick={onRemove}>
                  <Trash2 className="size-4" /> Hapus
                </button>
              )}
            </div>
            {t.done_at && (
              <p className="text-xs text-[var(--s3-muted)]">
                Selesai {new Date(t.done_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })}
              </p>
            )}
          </>
        )}
      </div>
    </li>
  );
}
