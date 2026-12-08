"use client";
/**
 * TodoV3Board — Phase 07A
 *
 * Desain: SPV V3 Turkish Blue Design System (mrbob-ui)
 * Interaksi: Faithful port dari Notion-style /todo board
 *
 * Operational writes require explicit opt-in; fixture and default preview are read-only.
 */
import { TimeField } from "@/components/spv3/time-field";
import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { DateField } from "@/components/spv3/date-field";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import {
  Plus,
  Check,
  Clock,
  Layers,
  Gauge,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  BadgeCheck,
  ArrowRightCircle,
  Calendar,
  Trash2,
  Maximize2,
  Info,
  Lock,
  Search,
  X,
  SquareCheck,
  FileText,
  Tag,
} from "lucide-react";
import { mergeCategories, saveCategory } from "@/lib/todo-categories";
import { parseJam, jamLabel } from "@/lib/todo-jam";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import { canWriteTodoBoard, canEditTodoScope } from "@/lib/todo-operational";
import type { OutputType, Profile, Project, Todo } from "@/lib/types";
import { addDays, diffDays, formatDate, formatLongDate, todayWib } from "@/lib/date";
import { Avatar } from "@/components/avatar";
import { CustomDropdown } from "@/components/custom-dropdown";
import { TodoCalendarArchive } from "@/components/todo-calendar-archive";
import { Pill } from "@/components/spv3/kit";
import { EmptyState } from "@/components/spv3/states";
import { useSort } from "@/lib/use-sort";
import { SortTh } from "@/components/sort-th";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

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
  isLive?: boolean;
  fixturePreview?: boolean;
  operational?: boolean;
};

// ─────────────────────────────────────────────────────────────────────────────
// Pure helpers (no hooks — safe to call in render)
// ─────────────────────────────────────────────────────────────────────────────

const TAGS = [
  "bg-[var(--s3-brand-4)] text-[var(--s3-action-text)]",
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

const deadlineTone = (t: Todo, today: string) => {
  if (t.done || !t.deadline) return "";
  const d = diffDays(today, t.deadline);
  return d < 0
    ? "text-[var(--s3-bad)] font-semibold"
    : d <= 1
    ? "text-[var(--s3-warn)] font-semibold"
    : "";
};

/** Sel tabel ala Notion: polos, garis biru saat sel aktif. */
const cellTd =
  "p-0 align-middle focus-within:shadow-[inset_0_0_0_2px_var(--s3-action)] focus-within:bg-[var(--s3-card)]";
const cellInput =
  "w-full h-9 px-2 bg-transparent outline-none text-sm disabled:cursor-default";


// ─────────────────────────────────────────────────────────────────────────────
// Metric cards
// ─────────────────────────────────────────────────────────────────────────────

function StatusChips({ t }: { t: Todo }) {
  return (
    <>
      {t.is_idea && (
        <Pill tone="brand">
          <Sparkles className="size-3 mr-0.5" aria-hidden />
          Ide
        </Pill>
      )}
      {t.carried_from && (
        <Pill tone="neutral">dari {formatDate(t.carried_from)}</Pill>
      )}
      {t.approval === "menunggu" && t.done && <Pill tone="warn">Menunggu ACC</Pill>}
      {t.approval === "disetujui" && <Pill tone="ok">ACC ✓</Pill>}
      {t.approval === "ditolak" && <Pill tone="bad">Ditolak</Pill>}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Done checkbox — 44px touch target on mobile, 32px on desktop
// ─────────────────────────────────────────────────────────────────────────────

function DoneBox({
  t,
  canEdit,
  onPatch,
}: {
  t: Todo;
  canEdit: boolean;
  onPatch: (c: Partial<Todo>) => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={t.done}
      disabled={!canEdit}
      onClick={() => onPatch({ done: !t.done })}
      aria-label={`${t.done ? "Batalkan selesai" : "Tandai selesai"}: ${t.title}`}
      className="group/c size-11 md:size-8 shrink-0 grid place-items-center rounded-lg cursor-pointer disabled:cursor-default"
    >
      <span
        className={cn(
          "size-5 md:size-[18px] rounded-[5px] border grid place-items-center transition-colors",
          t.done
            ? "bg-[var(--s3-action)] border-[var(--s3-action)] text-[var(--s3-on-action)]"
            : "border-[var(--s3-muted)] group-hover/c:border-[var(--s3-action)]",
          !canEdit && "opacity-50"
        )}
      >
        {t.done && <Check className="size-3" strokeWidth={3.5} aria-hidden />}
      </span>
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Approval panel
// ─────────────────────────────────────────────────────────────────────────────

function ApprovalPanel({
  pending,
  isLive,
  onDecide,
  nameOf,
}: {
  pending: Todo[];
  isLive?: boolean;
  onDecide: (t: Todo, v: "disetujui" | "ditolak") => void;
  nameOf: (id: string) => string;
}) {
  if (pending.length === 0) return null;
  return (
    <motion.section
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="s3-surface p-4"
      style={{ borderColor: "var(--s3-warn)" }}
      aria-labelledby="judul-acc"
    >
      <div className="flex items-center justify-between pb-3 border-b border-[var(--s3-border)] mb-3">
        <h2
          id="judul-acc"
          className="text-sm font-extrabold text-[var(--s3-warn)] flex items-center gap-2"
        >
          <Sparkles className="size-4" />
          Menunggu Persetujuan ACC
        </h2>
        <Pill tone="warn">{pending.length} to-do</Pill>
      </div>
      <ul className="divide-y divide-[var(--s3-border)]">
        {pending.map((t) => (
          <li
            key={t.id}
            className="flex flex-wrap items-center justify-between gap-3 py-2.5"
          >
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
                  <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold text-[var(--s3-muted)] bg-[var(--s3-nested)] border border-[var(--s3-border)] cursor-not-allowed select-none">
                    <Lock className="size-3" />
                    ACC dinonaktifkan
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  Persetujuan dilakukan di halaman To-do
                </TooltipContent>
              </Tooltip>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  className="h-8 px-3 rounded-lg text-xs font-bold border border-[var(--s3-bad)] text-[var(--s3-bad)] hover:bg-[color-mix(in_srgb,var(--s3-bad)_10%,transparent)] transition-colors cursor-pointer"
                  onClick={() => onDecide(t, "ditolak")}
                >
                  Tolak
                </button>
                <button
                  className="h-8 px-3 rounded-lg text-xs font-bold bg-[var(--s3-ok)] text-white hover:brightness-110 transition-all cursor-pointer inline-flex items-center gap-1.5"
                  onClick={() => onDecide(t, "disetujui")}
                >
                  <Check className="size-3.5" strokeWidth={3} />
                  Setujui
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </motion.section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Bar atas ala Notion: tab tampilan kiri, ikon + tombol Baru kanan
// ─────────────────────────────────────────────────────────────────────────────

function IconBtn({ label, onClick, active, children }: { label: string; onClick: () => void; active?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "size-8 grid place-items-center rounded-md transition-colors cursor-pointer hover:bg-[var(--s3-nested)]",
        active ? "text-[var(--s3-action-text)]" : "text-[var(--s3-muted)] hover:text-[var(--s3-text)]"
      )}
    >
      {children}
    </button>
  );
}

function ViewTabs({ date, tab, onGo }: { date: string; tab: "today" | "tomorrow" | "other"; onGo: (d: string) => void }) {
  const tabCls = (on: boolean) =>
    cn(
      "inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap",
      on
        ? "bg-[var(--s3-card)] text-[var(--s3-text)] shadow-sm ring-1 ring-[var(--s3-border)]"
        : "text-[var(--s3-muted)] hover:bg-[var(--s3-nested)] hover:text-[var(--s3-text)]"
    );
  return (
    <div className="flex items-center gap-1 min-w-0">
      <button onClick={() => onGo(todayWib())} className={tabCls(tab === "today")} aria-pressed={tab === "today"}>
        <BadgeCheck className="size-4" aria-hidden />
        Hari Ini
      </button>
      <button onClick={() => onGo(addDays(todayWib(), 1))} className={tabCls(tab === "tomorrow")} aria-pressed={tab === "tomorrow"}>
        <ArrowRightCircle className="size-4" aria-hidden />
        Besok
      </button>
      <div
        className={cn(
          "rounded-full [&_button]:!border-transparent [&_button]:!shadow-none [&_button]:!rounded-full [&_button]:!h-8 [&_button]:!text-sm [&_button]:!font-semibold",
          tab === "other"
            ? "[&_button]:!bg-[var(--s3-card)] [&_button]:!text-[var(--s3-text)] [&_button]:!shadow-sm"
            : "[&_button]:!bg-transparent [&_button]:!text-[var(--s3-muted)] [&_button:hover]:!bg-[var(--s3-nested)]"
        )}
      >
        <DateField
          value={date}
          onChange={(v) => v && onGo(v)}
          clearable={false}
          ariaLabel="Pilih tanggal"
          placeholder={tab === "other" ? formatDate(date, { weekday: "short", day: "numeric", month: "short" }) : "Tanggal lain"}
          className="w-40"
        />
      </div>
    </div>
  );
}

function SelectionBar({
  count,
  allDone,
  categories,
  onAddCategory,
  onDone,
  onCategory,
  onDelete,
  onClear,
}: {
  count: number;
  allDone: boolean;
  categories: string[];
  onAddCategory: (name: string) => Promise<void>;
  onDone: () => void;
  onCategory: (v: string | null) => void;
  onDelete: () => void;
  onClear: () => void;
}) {
  const item =
    "inline-flex items-center gap-1.5 whitespace-nowrap h-8 px-2.5 text-sm font-semibold text-[var(--s3-text)] hover:bg-[var(--s3-nested)] transition-colors cursor-pointer";
  return (
    <div
      role="toolbar"
      aria-label="Aksi baris terpilih"
      className="inline-flex items-center rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] shadow-sm overflow-visible divide-x divide-[var(--s3-border)]"
    >
      <span className="h-8 px-3 inline-flex items-center whitespace-nowrap text-sm font-semibold text-[var(--s3-action-text)] s3-tnum">{count} dipilih</span>
      <button type="button" className={item} onClick={onDone}>
        <SquareCheck className="size-4" aria-hidden />
        {allDone ? "Belum selesai" : "Selesai"}
      </button>
      <CustomDropdown
        value={null}
        onChange={onCategory}
        options={categories.map((c) => ({ value: c, label: c }))}
        allowCustom
        customLabelPrefix="Tambah kategori"
        onRegisterCustom={onAddCategory}
        clearLabel="Tanpa kategori"
        size="sm"
        renderTrigger={() => (
          <button type="button" className={item}>
            <Tag className="size-4" aria-hidden />
            Kategori
          </button>
        )}
      />
      <button type="button" className={cn(item, "text-[var(--s3-bad)] hover:bg-[color-mix(in_srgb,var(--s3-bad)_10%,transparent)]")} onClick={onDelete} aria-label="Hapus yang dipilih" title="Hapus">
        <Trash2 className="size-4" aria-hidden />
      </button>
      <button type="button" className={cn(item, "text-[var(--s3-muted)]")} onClick={onClear} aria-label="Batal pilih" title="Batal pilih (Esc)">
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/** Kotak pilih baris di kolom kiri (muncul saat baris di-hover). */
function SelectBox({ checked, visible, onChange, label }: { checked: boolean; visible: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={cn(
        "size-8 grid place-items-center cursor-pointer transition-opacity",
        checked || visible ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
      )}
    >
      <span
        className={cn(
          "size-4 rounded-[4px] border grid place-items-center",
          checked ? "bg-[var(--s3-action)] border-[var(--s3-action)] text-[var(--s3-on-action)]" : "border-[var(--s3-muted)]/60"
        )}
      >
        {checked && <Check className="size-3" strokeWidth={3.5} aria-hidden />}
      </span>
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main board
// ─────────────────────────────────────────────────────────────────────────────

export function TodoV3Board({
  me,
  target,
  members,
  date,
  today,
  initial,
  outputTypes,
  categories,
  pending: initialPending,
  projects: _projects,
  focusApproval,
  isLive = false,
  fixturePreview = false,
  operational = false,
}: TodoV3BoardProps) {
  const router = useRouter();
  const [todos, setTodos] = useState(initial);
  const [pending, setPending] = useState(initialPending);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState("");
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [regOutputs, setRegOutputs] = useState<OutputType[]>(outputTypes);
  const [regCats, setRegCats] = useState<string[]>(categories);
  const [draftOpen, setDraftOpen] = useState(false);
  const [sel, setSel] = useState<Set<string>>(() => new Set());
  const [q, setQ] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  const newRef = useRef<HTMLInputElement>(null);
  const newMobileRef = useRef<HTMLInputElement>(null);
  const approvalRef = useRef<HTMLElement>(null);
  // Keep latest todos/pending in refs for async callbacks (without triggering re-renders)
  const todosRef = useRef<Todo[]>([]);
  const pendingRef = useRef<Todo[]>([]);
  const newId = useId();

  // Sync refs after every render (never during render)
  useEffect(() => { todosRef.current = todos; });
  useEffect(() => { pendingRef.current = pending; });

  // Sync state when server re-fetches (key change on the parent).
  // Pattern yang sama digunakan di todo-board.tsx original (line 89-93).
  // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: sync local copy when server data changes
  useEffect(() => { setTodos(initial); }, [initial]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- server refresh replaces local queue
  useEffect(() => { setPending(initialPending); }, [initialPending]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: sync local copy when server data changes
  useEffect(() => { setRegOutputs(outputTypes); }, [outputTypes]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: sync local copy when server data changes
  useEffect(() => { setRegCats(categories); }, [categories]);

  useEffect(() => {
    if (!sel.size) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSel(new Set());
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sel.size]);

  useEffect(() => {
    if (!focusApproval || !approvalRef.current) return;
    approvalRef.current.scrollIntoView({ block: "start" });
    approvalRef.current.focus({ preventScroll: true });
  }, [focusApproval]);

  const isOwn = target.id === me.id;
  const writable = canWriteTodoBoard(operational, fixturePreview, isLive);
  const canEdit = writable && canEditTodoScope(me, target);
  const busyRef = useRef(false);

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
  const kata = q.trim().toLowerCase();
  const sorted = kata
    ? tabel.sorted.filter((t) => `${t.title} ${t.category ?? ""} ${t.output_type ?? ""}`.toLowerCase().includes(kata))
    : tabel.sorted;
  const selected = todos.filter((t) => sel.has(t.id));
  const allSelected = sorted.length > 0 && sorted.every((t) => sel.has(t.id));
  const toggleSel = (id: string) =>
    setSel((xs) => {
      const n = new Set(xs);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const tab =
    date === today ? "today" : date === addDays(today, 1) ? "tomorrow" : "other";

  const doneCount = todos.filter((t) => t.done).length;

  // ── Navigation ────────────────────────────────────────────────────────────
  function goDate(d: string) {
    if (fixturePreview) { setNotice("Tanggal data contoh tidak dapat diubah."); return; }
    if (busyRef.current) return;
    const q = new URLSearchParams();
    if (writable) q.set("mode", "operasional");
    if (document.documentElement.dataset.spv3 === "dark") q.set("tema", "gelap");
    if (target.id !== me.id) q.set("u", target.id);
    const now = todayWib();
    if (d !== now) q.set("d", d);
    startTransition(() =>
      router.push(`/preview-dashboard/todo-v3${q.size ? `?${q}` : ""}`)
    );
  }

  function goUser(uid: string) {
    if (fixturePreview || busyRef.current) return;
    const q = new URLSearchParams();
    if (writable) q.set("mode", "operasional");
    if (document.documentElement.dataset.spv3 === "dark") q.set("tema", "gelap");
    if (uid !== me.id) q.set("u", uid);
    const now = todayWib();
    if (date !== now) q.set("d", date);
    startTransition(() =>
      router.push(`/preview-dashboard/todo-v3${q.size ? `?${q}` : ""}`)
    );
  }

  // Reuse authenticated CRUD patterns from /todo. RLS and triggers remain authoritative.
  function beginWrite(allowed: boolean) {
    if (!writable || !allowed) { setNotice("Aksi tulis tidak tersedia."); return false; }
    if (busyRef.current) { setNotice("Tunggu perubahan sebelumnya selesai."); return false; }
    if (date === today && todayWib() !== today) { setNotice("Tanggal sudah berganti. Muat ulang halaman."); return false; }
    busyRef.current = true;
    setNotice("");
    return true;
  }
  async function add(title: string, focusAfter?: React.RefObject<HTMLInputElement | null>) {
    const t = title.trim();
    if (!t || !beginWrite(canEdit)) return false;
    setAdding(true);
    try {
      const { data, error } = await createClient().from("todos").insert({ user_id: target.id, title: t, date }).select().single<Todo>();
      if (error || !data) { setNotice("Gagal menambah to-do. " + pesanError(error)); return false; }
      setTodos(xs => [...xs, data]); setDraft(""); focusAfter?.current?.focus();
      return true;
    } catch (err) { setNotice("Gagal menambah to-do. " + pesanError(err)); return false; }
    finally { busyRef.current = false; setAdding(false); }
  }
  /** Baris baru ala Notion: klik "Baru" → baris kosong, kursor di kolom Tugas. */
  function startDraft() {
    if (!canEdit) { setNotice(writable ? "Kamu tidak bisa menambah to-do anggota ini." : "Aksi tulis tidak tersedia."); return; }
    setSel(new Set());
    if (typeof window !== "undefined" && !window.matchMedia("(min-width: 768px)").matches) { newMobileRef.current?.focus(); return; }
    setDraftOpen(true);
    requestAnimationFrame(() => newRef.current?.focus());
  }
  async function commitDraft(again: boolean) {
    if (adding) return;
    if (!draft.trim()) { setDraftOpen(false); return; }
    const ok = await add(draft);
    if (!ok) return;
    if (again) requestAnimationFrame(() => newRef.current?.focus());
    else setDraftOpen(false);
  }
  async function bulkPatch(changes: Partial<Todo>) {
    const ids = selected.map((t) => t.id);
    if (!ids.length || !beginWrite(canEdit)) return;
    try {
      const { data, error } = await createClient().from("todos").update(changes).in("id", ids).eq("user_id", target.id).eq("date", date).select();
      if (error || !data) { setNotice("Perubahan belum tersimpan. " + pesanError(error)); return; }
      const rows = data as Todo[];
      setTodos(xs => xs.map(t => rows.find(r => r.id === t.id) ?? t));
      setPending(xs => { const rest = xs.filter(x => !ids.includes(x.id)); return me.role !== "member" && target.id !== me.id ? [...rest, ...rows.filter(r => r.done && r.approval === "menunggu")] : rest; });
      if (rows.length < ids.length) setNotice(`${ids.length - rows.length} to-do tidak ikut berubah.`);
    } catch (err) { setNotice("Perubahan belum tersimpan. " + pesanError(err)); }
    finally { busyRef.current = false; }
  }
  async function bulkRemove() {
    const ids = selected.map((t) => t.id);
    if (!ids.length || !canEdit || !await askConfirm(`Hapus ${ids.length} to-do?`)) return;
    if (!beginWrite(canEdit)) return;
    try {
      const { data, error } = await createClient().from("todos").delete().in("id", ids).eq("user_id", target.id).eq("date", date).select("id");
      if (error || !data?.length) { setNotice("To-do tidak terhapus. " + pesanError(error)); return; }
      const gone = new Set((data as { id: string }[]).map(r => r.id));
      setTodos(xs => xs.filter(t => !gone.has(t.id))); setPending(xs => xs.filter(t => !gone.has(t.id))); setSel(new Set());
    } catch (err) { setNotice("Gagal menghapus. " + pesanError(err)); }
    finally { busyRef.current = false; }
  }
  async function patch(id: string, changes: Partial<Todo>) {
    if (!todosRef.current.some(t => t.id === id && t.user_id === target.id) || !beginWrite(canEdit)) return;
    try {
      const { data, error } = await createClient().from("todos").update(changes).eq("id", id).eq("user_id", target.id).eq("date", date).select().single<Todo>();
      if (error || !data) { setNotice("Perubahan belum tersimpan. " + pesanError(error)); return; }
      setTodos(xs => xs.map(t => t.id === id ? data : t));
      setPending(xs => { const rest = xs.filter(x => x.id !== id); return me.role !== "member" && data.user_id !== me.id && data.done && data.approval === "menunggu" ? [...rest, data] : rest; });
    } catch (err) { setNotice("Perubahan belum tersimpan. " + pesanError(err)); }
    finally { busyRef.current = false; }
  }
  async function remove(id: string) {
    if (!canEdit || !todosRef.current.some(t => t.id === id && t.user_id === target.id) || !await askConfirm("Hapus to-do ini?")) return;
    if (!beginWrite(canEdit)) return;
    try {
      const { data, error } = await createClient().from("todos").delete().eq("id", id).eq("user_id", target.id).eq("date", date).select("id");
      if (error || !data?.length) { setNotice("To-do tidak terhapus. " + pesanError(error)); return; }
      setTodos(xs => xs.filter(t => t.id !== id)); setPending(xs => xs.filter(t => t.id !== id)); setOpenId(null);
    } catch (err) { setNotice("Gagal menghapus. " + pesanError(err)); }
    finally { busyRef.current = false; }
  }
  async function decide(t: Todo, approval: "disetujui" | "ditolak") {
    const allowed = me.role !== "member" && t.user_id !== me.id && members.some(m => m.id === t.user_id && canEditTodoScope(me, m)) && pendingRef.current.some(x => x.id === t.id);
    if (!beginWrite(allowed)) return;
    try {
      const { data, error } = await createClient().from("todos").update({ approval }).eq("id", t.id).eq("user_id", t.user_id).eq("approval", "menunggu").eq("done", true).select().single<Todo>();
      if (error || !data) { setNotice("ACC belum tersimpan. " + pesanError(error)); return; }
      setPending(xs => xs.filter(x => x.id !== t.id));
      setTodos(xs => xs.map(x => x.id === t.id ? data : x));
    } catch (err) { setNotice("ACC belum tersimpan. " + pesanError(err)); }
    finally { busyRef.current = false; }
  }

  const nameOf = (id: string) =>
    members.find((m) => m.id === id)?.nickname ?? id.slice(0, 8);

  // Kategori baru: langsung tampil di pilihan, lalu disimpan ke database milik user ini.
  async function addCategory(name: string) {
    const n = name.trim();
    if (!n) return;
    setRegCats((xs) => mergeCategories(xs, [n]));
    if (!writable) return;
    const err = await saveCategory(createClient(), n);
    if (err) setNotice("Kategori dipakai, tapi belum tersimpan untuk lain kali. " + err);
  }

  // ── Shared row props factory ──────────────────────────────────────────────
  const rowProps = (t: Todo): RowProps => ({
    t,
    today,
    canEdit,
    open: openId === t.id,
    onToggleOpen: () => setOpenId(openId === t.id ? null : t.id),
    onPatch: (c) => patch(t.id, c),
    onRemove: () => remove(t.id),
    outputTypes: regOutputs,
    categories: regCats,
    onAddCategory: addCategory,
    onNotice: setNotice,
    selected: sel.has(t.id),
    anySelected: sel.size > 0,
    onSelect: () => toggleSel(t.id),
  });

  return (
    <div className="space-y-4">
      {/* ── Read-only banner ────────────────────────────────────────────── */}
      {!writable && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-[var(--s3-radius-sm)] bg-[var(--s3-brand-4)] border border-[var(--s3-brand-3)] text-sm text-[var(--s3-action-text)]">
          <Lock className="size-4 shrink-0" />
          <span className="font-semibold">Hanya lihat</span>
          <span className="text-[var(--s3-muted)] font-normal ml-1">
            {fixturePreview
              ? "— Data contoh terisolasi. Aksi tulis dinonaktifkan."
              : "— Data langsung dari sistem. Ubah lewat menu To-do."}
          </span>
        </div>
      )}

      {/* ── Notice toast ────────────────────────────────────────────────── */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-[var(--s3-radius-sm)] bg-[var(--s3-brand-4)] border border-[var(--s3-brand-3)] text-sm text-[var(--s3-action-text)]"
          >
            <Info className="size-4 shrink-0" />
            <span>{notice}</span>
            <button
              onClick={() => setNotice("")}
              className="ml-auto text-[var(--s3-muted)] hover:text-[var(--s3-text)] cursor-pointer"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Member switcher (Leader / SPV) ──────────────────────────────── */}
      {members.length > 1 && (
        <div
          className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none"
          role="group"
          aria-label="Pilih anggota"
        >
          {members.map((m) => (
            <button
              key={m.id}
              onClick={() => goUser(m.id)}
              aria-pressed={m.id === target.id}
              className={cn(
                "flex items-center gap-2 h-9 pl-1.5 pr-3.5 rounded-full border text-xs font-semibold whitespace-nowrap cursor-pointer transition-all shrink-0",
                m.id === target.id
                  ? "border-[var(--s3-action)] bg-[var(--s3-brand-4)] text-[var(--s3-action-text)] font-bold shadow-sm"
                  : "border-[var(--s3-border)] bg-[var(--s3-card)] text-[var(--s3-muted)] hover:text-[var(--s3-text)] hover:bg-[var(--s3-nested)]"
              )}
            >
              <Avatar name={m.nickname} url={m.avatar_url} size={24} />
              {m.id === me.id ? "Saya" : m.nickname}
            </button>
          ))}
        </div>
      )}

      {/* ── Bar atas ala Notion ─────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2 min-h-10">
        {sel.size > 0 ? (
          <SelectionBar
            count={sel.size}
            allDone={selected.every((t) => t.done)}
            categories={regCats}
            onAddCategory={addCategory}
            onDone={() => void bulkPatch({ done: !selected.every((t) => t.done) })}
            onCategory={(v) => void bulkPatch({ category: v })}
            onDelete={() => void bulkRemove()}
            onClear={() => setSel(new Set())}
          />
        ) : (
          <ViewTabs date={date} tab={tab} onGo={goDate} />
        )}
        <div className="flex items-center gap-0.5 ml-auto">
          {searchOpen && (
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Escape") { setQ(""); setSearchOpen(false); } }}
              placeholder="Cari tugas…"
              aria-label="Cari tugas"
              className="h-8 w-40 md:w-52 px-2 mr-1 rounded-md bg-transparent border-b border-[var(--s3-border)] text-sm outline-none focus:border-[var(--s3-action)]"
            />
          )}
          <IconBtn label="Cari" active={searchOpen || !!q} onClick={() => { if (searchOpen) setQ(""); setSearchOpen(!searchOpen); }}>
            <Search className="size-4" />
          </IconBtn>
          <IconBtn label="Arsip kalender" onClick={() => fixturePreview ? setNotice("Arsip tidak tersedia untuk data contoh.") : setArchiveOpen(true)}>
            <Calendar className="size-4" />
          </IconBtn>
          <IconBtn label="Hari sebelumnya" onClick={() => goDate(addDays(date, -1))}>
            <ChevronLeft className="size-4" />
          </IconBtn>
          <IconBtn label="Hari berikutnya" onClick={() => goDate(addDays(date, 1))}>
            <ChevronRight className="size-4" />
          </IconBtn>
          {canEdit && (
            <button
              type="button"
              onClick={startDraft}
              className="ml-1.5 inline-flex items-center gap-1 h-8 pl-2.5 pr-3 rounded-lg bg-[var(--s3-action)] hover:bg-[var(--s3-action-hover)] text-[var(--s3-on-action)] text-sm font-bold transition-colors cursor-pointer"
            >
              <Plus className="size-4" strokeWidth={2.5} aria-hidden />
              Baru
            </button>
          )}
        </div>
      </div>

      {/* ── Approval panel ──────────────────────────────────────────────── */}
      {(pending.length > 0 || focusApproval) && (
        <section
          ref={approvalRef}
          tabIndex={-1}
          className="outline-none focus-visible:ring-2 focus-visible:ring-[var(--s3-brand)] scroll-mt-20"
        >
          <ApprovalPanel
            pending={pending}
            isLive={!writable}
            onDecide={decide}
            nameOf={nameOf}
          />
        </section>
      )}

      {/* ── Task workspace (Notion-style table) ─────────────────────────── */}
      <div className={cn("transition-opacity", isPending && "opacity-60")} aria-busy={isPending}>
        {/* Mobile cards (< md) */}
        <div className="md:hidden mt-2 space-y-2">
          {sorted.map((t) => <MobileCard key={t.id} {...rowProps(t)} />)}
          {sorted.length === 0 && (
            <EmptyState
              title="Belum ada to-do di tanggal ini"
              body={
                isLive
                  ? "Lihat tanggal lain atau buka /todo resmi untuk menambah tugas."
                  : "Ketik tugas baru di bawah untuk memulai."
              }
            />
          )}
          {canEdit && (
            <form
              className="flex gap-2 mt-3"
              onSubmit={(e) => {
                e.preventDefault();
                void add(draft, newMobileRef);
              }}
            >
              <label htmlFor={`${newId}-hp`} className="sr-only">
                To-do baru
              </label>
              <input
                id={`${newId}-hp`}
                ref={newMobileRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={sorted.length ? "Tugas baru" : "Ketik tugas pertama"}
                enterKeyHint="done"
                className="flex-1 h-11 px-3 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] text-sm placeholder:text-[var(--s3-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s3-brand)] transition-all"
              />
              <button
                className="h-11 px-4 rounded-xl bg-[var(--s3-action)] text-[var(--s3-on-action)] text-sm font-bold disabled:opacity-50 cursor-pointer"
                disabled={adding || !draft.trim()}
              >
                {adding ? "…" : "Tambah"}
              </button>
            </form>
          )}
        </div>

        {/* Desktop: tabel ala Notion (≥ md) */}
        <div className="hidden md:block">
          <div className="overflow-x-auto">
            <table className="s3-notion-table w-full text-sm min-w-[820px] border-collapse">
              <thead>
                <tr className="group text-[13px] text-[var(--s3-muted)] [&>th:not(:first-child)]:border-b [&>th]:border-[var(--s3-border)] [&>th+th+th]:border-l">
                  <th className="w-8 p-0">
                    {canEdit && sorted.length > 0 && (
                      <SelectBox
                        checked={allSelected}
                        visible={sel.size > 0}
                        label="Pilih semua"
                        onChange={() => setSel(allSelected ? new Set() : new Set(sorted.map((t) => t.id)))}
                      />
                    )}
                  </th>
                  <SortTh quiet className="w-10 px-2 py-2 text-left font-medium" label={<><span className="sr-only">Selesai</span><SquareCheck className="size-4" aria-hidden /></>} k="selesai" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh quiet className="px-2 py-2 text-left font-medium" label={<><FileText className="size-4" aria-hidden />Tugas</>} k="tugas" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh quiet className="w-24 px-2 py-2 text-left font-medium" label={<><Clock className="size-4" aria-hidden />Jam</>} k="jam" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh quiet className="w-40 px-2 py-2 text-left font-medium" label={<><Tag className="size-4" aria-hidden />Kategori</>} k="kategori" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh quiet className="w-40 px-2 py-2 text-left font-medium" label={<><Layers className="size-4" aria-hidden />Jenis Output</>} k="output" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh quiet className="w-32 px-2 py-2 text-left font-medium" label={<><Gauge className="size-4" aria-hidden />Progress</>} k="progress" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh quiet className="w-36 px-2 py-2 text-left font-medium" label={<><CalendarDays className="size-4" aria-hidden />Deadline</>} k="deadline" sort={tabel.sort} onSort={tabel.toggle} />
                </tr>
              </thead>
              <tbody className="[&>tr>td:not(:first-child)]:border-b [&>tr>td+td+td]:border-l [&>tr>td]:border-[var(--s3-border)]">
                {sorted.map((t) => (
                  <DesktopRow key={t.id} {...rowProps(t)} />
                ))}

                {/* Baris baru (draft): kursor langsung di Tugas, Enter simpan + baris berikutnya, Esc batal */}
                {draftOpen && canEdit && (
                  <tr>
                    <td />
                    <td className="pl-1 py-0.5">
                      <span className="size-8 grid place-items-center" aria-hidden>
                        <span className="size-[18px] rounded-[5px] border border-[var(--s3-muted)] opacity-50" />
                      </span>
                    </td>
                    <td className={cellTd}>
                      <input
                        ref={newRef}
                        autoFocus
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") { e.preventDefault(); void commitDraft(true); }
                          if (e.key === "Escape") { setDraft(""); setDraftOpen(false); }
                        }}
                        onBlur={() => void commitDraft(false)}
                        aria-label="Tugas baru"
                        aria-busy={adding}
                        placeholder="Ketik tugas, Enter untuk simpan"
                        className={cn(cellInput, "font-semibold placeholder:font-normal placeholder:text-[var(--s3-muted)]/70", adding && "opacity-60")}
                      />
                    </td>
                    <td /><td /><td /><td /><td />
                  </tr>
                )}

                {/* + Tugas baru, seperti "+ New page" */}
                {canEdit && !draftOpen && sorted.length > 0 && (
                  <tr className="[&>td]:!border-b-0">
                    <td />
                    <td colSpan={7} className="!border-l-0 p-0">
                      <button
                        type="button"
                        onClick={startDraft}
                        className="w-full h-9 px-2 flex items-center gap-2 text-sm text-[var(--s3-muted)] hover:bg-[var(--s3-nested)] hover:text-[var(--s3-text)] rounded-md transition-colors cursor-pointer"
                      >
                        <Plus className="size-4" aria-hidden />
                        Tugas baru
                      </button>
                    </td>
                  </tr>
                )}

                {sorted.length === 0 && !draftOpen && (
                  <tr className="[&>td]:!border-b-0">
                    <td />
                    <td colSpan={7} className="!border-l-0 py-6 text-center">
                      {canEdit && !kata ? (
                        <button
                          type="button"
                          onClick={startDraft}
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--s3-border)] text-sm text-[var(--s3-muted)] hover:bg-[var(--s3-nested)] hover:text-[var(--s3-text)] transition-colors cursor-pointer"
                        >
                          <Plus className="size-4" aria-hidden />
                          Tugas baru
                        </button>
                      ) : (
                        <span className="text-sm text-[var(--s3-muted)]">{kata ? "Tidak ada tugas yang cocok." : "Tidak ada to-do di tanggal ini."}</span>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {todos.length > 0 && <div className="px-2 pt-2 text-xs text-[var(--s3-muted)] s3-tnum">{doneCount} dari {todos.length} selesai</div>}
        </div>
      </div>

      {/* Calendar archive modal */}
      <TodoCalendarArchive
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        userId={target.id}
        userName={target.nickname}
        currentDate={date}
        onSelectDate={(newDate) => goDate(newDate)}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared sub-components
// ─────────────────────────────────────────────────────────────────────────────

type RowProps = {
  t: Todo;
  today: string;
  canEdit: boolean;
  open: boolean;
  onToggleOpen: () => void;
  onPatch: (c: Partial<Todo>) => void;
  onRemove: () => void;
  outputTypes: OutputType[];
  categories: string[];
  onAddCategory: (name: string) => Promise<void>;
  onNotice: (msg: string) => void;
  selected: boolean;
  anySelected: boolean;
  onSelect: () => void;
};

/** Sel Jam: diketik langsung seperti "10.00", "10", "1030". */
function JamCell({ t, canEdit, onPatch, onNotice }: Pick<RowProps, "t" | "canEdit" | "onPatch" | "onNotice">) {
  const shown = jamLabel(t.start_time);
  const [v, setV] = useSynced(shown);
  const commit = () => {
    const p = parseJam(v);
    if (p === undefined) { setV(shown); onNotice("Format jam belum dikenali. Contoh: 10.00 atau 1330."); return; }
    if (p !== (t.start_time?.slice(0, 5) ?? null)) onPatch({ start_time: p });
    setV(jamLabel(p));
  };
  return (
    <input
      disabled={!canEdit}
      value={v}
      inputMode="decimal"
      aria-label={`Jam: ${t.title}`}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") { setV(shown); requestAnimationFrame(() => (e.target as HTMLInputElement).blur()); }
      }}
      className={cn(cellInput, "s3-tnum")}
    />
  );
}

/** Synced local state — stays in sync with incoming prop changes */
function useSynced<T>(value: T) {
  const [v, setV] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    setV(value);
  }
  return [v, setV] as const;
}

// ─────────────────────────────────────────────────────────────────────────────
// Desktop table row (Notion-style inline editing)
// ─────────────────────────────────────────────────────────────────────────────

function DesktopRow({
  t,
  today,
  canEdit,
  open,
  onToggleOpen,
  onPatch,
  onRemove,
  outputTypes,
  categories,
  onAddCategory,
  onNotice,
  selected,
  anySelected,
  onSelect,
}: RowProps) {
  const [title, setTitle] = useSynced(t.title);
  const [progress, setProgress] = useSynced(t.progress);
  const detailId = useId();
  const commitProgress = () => progress !== t.progress && onPatch({ progress });

  return (
    <Fragment>
      <tr
        className={cn(
          "group transition-colors [&>td:not(:first-child)]:transition-colors",
          selected
            ? "[&>td:not(:first-child)]:bg-[color-mix(in_srgb,var(--s3-action)_12%,transparent)]"
            : "hover:[&>td:not(:first-child)]:bg-[var(--s3-nested)]/50",
          open && !selected && "[&>td:not(:first-child)]:bg-[var(--s3-nested)]/50"
        )}
      >
        {/* Pilih baris */}
        <td className="p-0 w-8">
          {canEdit && <SelectBox checked={selected} visible={anySelected} onChange={onSelect} label={`Pilih: ${t.title}`} />}
        </td>

        {/* ✓ Done */}
        <td className="pl-1 py-0.5">
          <DoneBox t={t} canEdit={canEdit} onPatch={onPatch} />
        </td>

        {/* Tugas */}
        <td className={cellTd}>
          <div className="flex items-center gap-1.5 pr-1">
            <input
              disabled={!canEdit}
              value={title}
              aria-label="Tugas"
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() =>
                title.trim() && title !== t.title
                  ? onPatch({ title: title.trim() })
                  : setTitle(t.title)
              }
              onKeyDown={(e) =>
                e.key === "Enter" && (e.target as HTMLInputElement).blur()
              }
              className={cn(
                cellInput,
                "font-semibold min-w-0",
                t.done && "text-[var(--s3-muted)] line-through decoration-[var(--s3-muted)]/50"
              )}
            />
            <span className="flex items-center gap-1 shrink-0">
              <StatusChips t={t} />
            </span>
            <button
              type="button"
              onClick={onToggleOpen}
              aria-expanded={open}
              aria-controls={detailId}
              aria-label={`Buka detail: ${t.title}`}
              className={cn(
                "shrink-0 inline-flex items-center gap-1 h-6 px-1.5 rounded-md border border-[var(--s3-border)] bg-[var(--s3-card)] text-[11px] font-bold tracking-wide text-[var(--s3-muted)] hover:text-[var(--s3-text)] shadow-sm transition-opacity cursor-pointer",
                open ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus:opacity-100"
              )}
            >
              <Maximize2 className="size-3" aria-hidden />
              BUKA
            </button>
          </div>
        </td>

        {/* Jam */}
        <td className={cellTd}>
          <JamCell t={t} canEdit={canEdit} onPatch={onPatch} onNotice={onNotice} />
        </td>

        {/* Kategori */}
        <td className={cellTd}>
          <CustomDropdown
            value={t.category ?? null}
            onChange={(v) => onPatch({ category: v })}
            options={categories.map((c) => ({ value: c, label: c }))}
            allowCustom
            customLabelPrefix="Tambah kategori"
            onRegisterCustom={onAddCategory}
            placeholder="Cari atau buat kategori"
            disabled={!canEdit}
            clearLabel="Tanpa kategori"
            size="sm"
            renderTrigger={() => (
              <button
                type="button"
                disabled={!canEdit}
                aria-label={`Kategori: ${t.category ?? "kosong"}`}
                className="h-9 px-2 w-full text-left outline-none cursor-pointer disabled:cursor-default flex items-center"
              >
                {t.category && (
                  <span
                    className={cn(
                      "inline-flex items-center h-6 px-2 rounded-md text-xs font-semibold max-w-[140px] truncate",
                      tagColor(t.category)
                    )}
                  >
                    {t.category}
                  </span>
                )}
              </button>
            )}
          />
        </td>

        {/* Jenis Output */}
        <td className={cellTd}>
          <CustomDropdown
            value={t.output_type}
            onChange={(v) => onPatch({ output_type: v })}
            options={outputTypes.map((o) => ({
              value: o.name,
              label: o.name,
              badge: o.needs_approval ? "perlu ACC" : undefined,
              badgeTone: o.needs_approval ? ("kunyit" as const) : undefined,
            }))}
            placeholder="Bukan output"
            disabled={!canEdit}
            clearLabel="Bukan output"
            size="sm"
            renderTrigger={() => (
              <button
                type="button"
                disabled={!canEdit}
                aria-label={`Jenis output: ${t.output_type ?? "kosong"}`}
                className="h-9 px-2 w-full text-left outline-none cursor-pointer disabled:cursor-default flex items-center"
              >
                {t.output_type && (
                  <span className="font-medium text-[var(--s3-text)] text-sm truncate max-w-[140px]">
                    {t.output_type}
                  </span>
                )}
              </button>
            )}
          />
        </td>

        {/* Progress */}
        <td className={cn(cellTd, "px-2")}>
          <div className="group/p relative flex items-center gap-2 h-9">
            <div className="flex-1 h-1.5 rounded-full bg-[var(--s3-nested)] overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full",
                  t.done ? "bg-[var(--s3-ok)]" : "bg-[var(--s3-action)]"
                )}
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-xs s3-tnum w-8 text-right text-[var(--s3-muted)]">
              {progress}%
            </span>
            {canEdit && (
              <input
                type="range"
                min={0}
                max={100}
                step={10}
                value={progress}
                aria-label={`Progress: ${t.title}`}
                onChange={(e) => setProgress(Number(e.target.value))}
                onPointerUp={commitProgress}
                onKeyUp={commitProgress}
                onBlur={commitProgress}
                className="progress-range absolute inset-y-0 left-0 right-10 opacity-0 group-hover/p:opacity-100 focus:opacity-100 focus-visible:opacity-100 cursor-pointer"
              />
            )}
          </div>
        </td>

        {/* Deadline */}
        <td className={cellTd}>
          <DateField disabled={!canEdit} value={t.deadline ?? ""} ariaLabel={`Deadline: ${t.title}`} onChange={(v) => onPatch({ deadline: v || null })} className={cn("min-w-[140px]", deadlineTone(t, today))} />
        </td>
      </tr>

      {/* Detail (tombol BUKA) */}
      {open && (
        <tr id={detailId}>
          <td />
          <td />
          <td colSpan={6} className="!border-l-0 px-2 pb-4 pt-2 bg-[var(--s3-nested)]/40">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] items-start">
              <textarea
                className="w-full px-3 py-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] text-sm placeholder:text-[var(--s3-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s3-brand)] resize-none"
                rows={2}
                defaultValue={t.notes}
                disabled={!canEdit}
                placeholder="Catatan untuk to-do ini"
                aria-label={`Catatan: ${t.title}`}
                onBlur={(e) =>
                  e.target.value !== t.notes && onPatch({ notes: e.target.value })
                }
              />
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-2 h-9 px-3 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] text-sm cursor-pointer select-none">
                  <input
                    type="checkbox"
                    defaultChecked={t.is_idea}
                    disabled={!canEdit}
                    onChange={(e) => onPatch({ is_idea: e.target.checked })}
                    className="size-4 accent-[var(--s3-action)]"
                  />
                  Ide baru / Trend
                </label>
                {canEdit && (
                  <button
                    className="inline-flex items-center gap-2 h-9 px-3 rounded-xl text-sm text-[var(--s3-bad)] hover:bg-[color-mix(in_srgb,var(--s3-bad)_10%,transparent)] transition-colors cursor-pointer"
                    onClick={onRemove}
                  >
                    <Trash2 className="size-4" />
                    Hapus
                  </button>
                )}
              </div>
            </div>
            {t.done_at && (
              <p className="text-xs text-[var(--s3-muted)] mt-2">
                Selesai{" "}
                {new Date(t.done_at).toLocaleString("id-ID", {
                  timeZone: "Asia/Jakarta",
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
            )}
          </td>
        </tr>
      )}
    </Fragment>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Mobile card (compact, expandable)
// ─────────────────────────────────────────────────────────────────────────────

function MobileCard({
  t,
  today,
  canEdit,
  open,
  onToggleOpen,
  onPatch,
  onRemove,
  outputTypes,
  categories,
  onAddCategory,
}: RowProps) {
  const [title, setTitle] = useSynced(t.title);
  const [progress, setProgress] = useSynced(t.progress);
  const id = useId();
  const commitProgress = () => progress !== t.progress && onPatch({ progress });

  return (
    <li className={cn("s3-surface overflow-hidden", open && "border-[var(--s3-action)]/40")}>
      <div className="flex items-start gap-0.5 pl-0.5">
        <DoneBox t={t} canEdit={canEdit} onPatch={onPatch} />
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={open}
          aria-controls={`${id}-detail`}
          className="flex-1 min-w-0 min-h-11 text-left py-2.5 pr-3 cursor-pointer"
        >
          <span
            className={cn(
              "block font-medium leading-snug break-words text-sm",
              t.done && "text-[var(--s3-muted)] line-through"
            )}
          >
            {t.title}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--s3-muted)]">
            {t.start_time && (
              <span className="s3-tnum inline-flex items-center gap-1">
                <Clock className="size-3" />
                {t.start_time.slice(0, 5)}
              </span>
            )}
            {t.output_type && (
              <span className="inline-flex items-center gap-1">
                <Layers className="size-3" />
                {t.output_type}
              </span>
            )}
            <span className="s3-tnum inline-flex items-center gap-1">
              <Gauge className="size-3" />
              {t.progress}%
            </span>
            {t.deadline && (
              <span className={cn("inline-flex items-center gap-1", deadlineTone(t, today))}>
                <CalendarDays className="size-3" />
                {formatDate(t.deadline)}
              </span>
            )}
            <StatusChips t={t} />
          </span>
        </button>
      </div>

      {/* Expanded detail */}
      <div
        id={`${id}-detail`}
        hidden={!open}
        className="border-t border-[var(--s3-border)] px-3 py-3 space-y-3"
      >
        {open && (
          <>
            <div>
              <label className="text-xs font-semibold text-[var(--s3-muted)] mb-1 block">
                Tugas
              </label>
              <input
                className="w-full h-10 px-3 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--s3-brand)]"
                value={title}
                disabled={!canEdit}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() =>
                  title.trim() && title !== t.title
                    ? onPatch({ title: title.trim() })
                    : setTitle(t.title)
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-[var(--s3-muted)] mb-1 block">
                  Jam
                </label>
                <TimeField disabled={!canEdit} value={t.start_time?.slice(0, 5) ?? ""} ariaLabel="Jam" onChange={(v) => onPatch({ start_time: v || null })} />
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--s3-muted)] mb-1 block">
                  Deadline
                </label>
                <DateField disabled={!canEdit} value={t.deadline ?? ""} ariaLabel="Deadline" onChange={(v) => onPatch({ deadline: v || null })} className={cn("w-full", deadlineTone(t, today))} />
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--s3-muted)] mb-1 block">
                  Kategori
                </label>
                <CustomDropdown
                  value={t.category ?? null}
                  onChange={(v) => onPatch({ category: v })}
                  options={categories.map((c) => ({ value: c, label: c }))}
                  allowCustom
                  customLabelPrefix="Tambah kategori"
                  onRegisterCustom={onAddCategory}
                  placeholder="Pilih kategori"
                  disabled={!canEdit}
                  clearLabel="Tanpa kategori"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--s3-muted)] mb-1 block">
                  Jenis Output
                </label>
                <CustomDropdown
                  value={t.output_type}
                  onChange={(v) => onPatch({ output_type: v })}
                  options={outputTypes.map((o) => ({
                    value: o.name,
                    label: o.name,
                    badge: o.needs_approval ? "perlu ACC" : undefined,
                  }))}
                  placeholder="Bukan output"
                  disabled={!canEdit}
                  clearLabel="Bukan output"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-[var(--s3-muted)] mb-1 block">
                Progress{" "}
                <span className="s3-tnum text-[var(--s3-text)]">{progress}%</span>
              </label>
              <input
                type="range"
                min={0}
                max={100}
                step={10}
                value={progress}
                disabled={!canEdit}
                onChange={(e) => setProgress(Number(e.target.value))}
                onPointerUp={commitProgress}
                onBlur={commitProgress}
                className="w-full h-11 cursor-pointer accent-[var(--s3-action)]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[var(--s3-muted)] mb-1 block">
                Catatan
              </label>
              <textarea
                className="w-full px-3 py-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] text-sm resize-none"
                rows={2}
                defaultValue={t.notes}
                disabled={!canEdit}
                placeholder="Catatan untuk to-do ini"
                onBlur={(e) =>
                  e.target.value !== t.notes && onPatch({ notes: e.target.value })
                }
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 min-h-11 text-sm cursor-pointer select-none">
                <input
                  type="checkbox"
                  defaultChecked={t.is_idea}
                  disabled={!canEdit}
                  onChange={(e) => onPatch({ is_idea: e.target.checked })}
                  className="size-5 accent-[var(--s3-action)]"
                />
                Ide baru / Trend
              </label>
              {canEdit && (
                <button
                  className="inline-flex items-center gap-2 text-sm text-[var(--s3-bad)] hover:bg-[color-mix(in_srgb,var(--s3-bad)_10%,transparent)] px-3 py-2 rounded-xl transition-colors cursor-pointer"
                  onClick={onRemove}
                >
                  <Trash2 className="size-4" />
                  Hapus
                </button>
              )}
            </div>
            {t.done_at && (
              <p className="text-xs text-[var(--s3-muted)]">
                Selesai{" "}
                {new Date(t.done_at).toLocaleString("id-ID", {
                  timeZone: "Asia/Jakarta",
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
            )}
          </>
        )}
      </div>
    </li>
  );
}

// Re-export for the page header subtitle helper
export { formatLongDate };
