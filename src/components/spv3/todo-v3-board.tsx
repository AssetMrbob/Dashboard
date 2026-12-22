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
  createContext,
  useContext,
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
import { categoryOptions as makeCategoryOptions, saveCategoryOptions, type CategoryOption } from "@/lib/todo-categories";
import { NotionSelect } from "@/components/spv3/notion-fields";
import type { Tone } from "@/components/spv3/content-chips";
import { parseJam, jamLabel } from "@/lib/todo-jam";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import { canWriteTodoBoard, canEditTodoScope } from "@/lib/todo-operational";
import { workLinkKey } from "@/lib/work-link";
import { createTodoLinkWriteQueue } from "@/lib/todo-link-write-queue";
import { notificationV3Href } from "@/lib/notifications-v3";
import type { OutputType, Profile, Project, Todo } from "@/lib/types";
import { addDays, formatDate, formatLongDate, todayWib } from "@/lib/date";
import { Avatar } from "@/components/avatar";
import { TodoCalendarArchive } from "@/components/todo-calendar-archive";
import { Pill } from "@/components/spv3/kit";
import { PeekForm } from "@/components/spv3/peek-form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/spv3/states";
import { TODO_CHANGED_EVENT } from "@/components/spv3/todo-history";
import { useSort } from "@/lib/use-sort";
import { SortTh } from "@/components/sort-th";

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
  categoryOptions?:CategoryOption[];
  projects: Project[];
  initialTodo?:string;
  isLive?: boolean;
  fixturePreview?: boolean;
  operational?: boolean;
};

// ─────────────────────────────────────────────────────────────────────────────
// Pure helpers (no hooks — safe to call in render)
// ─────────────────────────────────────────────────────────────────────────────

type CategoryRegistry={options:CategoryOption[];canManage:boolean;save:(rows:CategoryOption[])=>Promise<string|null>;notice:(msg:string)=>void};
const CategoryContext=createContext<CategoryRegistry|null>(null);
function CategoryPicker({value,onChange,disabled,label="Kategori",emptyLabel}:{value:string|null;onChange:(v:string|null)=>void;disabled?:boolean;label?:string;emptyLabel?:string}){
  const registry=useContext(CategoryContext);
  const all=registry?.options??[];
  const active=all.filter(o=>!o.hidden);
  const find=(v:string)=>all.find(o=>o.value.toLowerCase()===v.toLowerCase());
  const current=value?find(value):undefined;
  const managed=registry?.canManage?{
    reorder:async(from:string,to:number)=>{const i=active.findIndex(o=>o.value===from);if(i<0)return null;const next=active.filter(o=>o.value!==from);next.splice(Math.max(0,to>i?to-1:to),0,active[i]);return registry.save(next.map((o,position)=>({...o,position})));},
    color:async(v:string,tone:Tone)=>{const o=find(v);return o?registry.save([{...o,tone}]):null;},
    rename:async(v:string,label:string)=>{const o=find(v);const n=label.trim();if(!o)return null;if(!n||n.length>60)return "Nama kategori maksimal 60 karakter.";if(active.some(x=>x.value!==o.value&&x.label.toLowerCase()===n.toLowerCase()))return "Nama kategori sudah dipakai.";return registry.save([{...o,label:n}]);},
    remove:async(v:string)=>{const o=find(v);return o?registry.save([{...o,hidden:true}]):null;},
    removeMessage:"Kategori dihapus dari pilihan. Tugas dan laporan lama tetap utuh."
  }:undefined;
  return <NotionSelect label={label} emptyLabel={emptyLabel} value={value} options={active} selectedOption={current} onChange={onChange} disabled={disabled} managed={managed}
    onCreate={registry?.canManage?text=>{void(async()=>{const n=text.trim();if(!n||n.length>60){registry.notice("Nama kategori maksimal 60 karakter.");return;}const old=all.find(o=>o.label.toLowerCase()===n.toLowerCase()||o.value.toLowerCase()===n.toLowerCase());const next=old?{...old,hidden:false}:makeCategoryOptions([n])[0];const err=await registry.save([{...next,position:old?.position??(Math.max(-1,...active.map(o=>o.position))+1)}]);if(err)registry.notice(err);else onChange(next.value);})();}:undefined}/>;
}

function OutputPicker({value,onChange,disabled,outputTypes,emptyLabel}:{value:string|null;onChange:(v:string|null)=>void;disabled?:boolean;outputTypes:OutputType[];emptyLabel?:string}){
  const colors:Tone[]=["blue","green","yellow","purple","pink","orange","brown","gray","red"];
  return <NotionSelect label="Jenis Output" emptyLabel={emptyLabel} value={value} onChange={onChange} disabled={disabled} options={outputTypes.map((o,i)=>({value:o.name,label:o.name,tone:colors[i%colors.length]}))}/>;
}

const sortTodos = (a: Todo, b: Todo) =>
  Number(a.done) - Number(b.done) ||
  (a.start_time ?? "99").localeCompare(b.start_time ?? "99") ||
  a.sort_order - b.sort_order;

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
  onDone,
  onCategory,
  onDelete,
  onClear,
}: {
  count: number;
  allDone: boolean;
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
      <div className="min-w-[120px]"><CategoryPicker label="Kategori pilihan" emptyLabel="Kategori" value={null} onChange={onCategory}/></div>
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
  categoryOptions: initialCategoryOptions,
  projects: _projects,
  initialTodo,
  isLive = false,
  fixturePreview = false,
  operational = false,
}: TodoV3BoardProps) {
  const router = useRouter();
  const [todos, setTodos] = useState(initial);
  const [openId, setOpenId] = useState<string | null>(()=>initial.some(t=>t.id===initialTodo)?initialTodo??null:null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState("");
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [regOutputs, setRegOutputs] = useState<OutputType[]>(outputTypes);
  const [regCats,setRegCats]=useState<CategoryOption[]>(()=>initialCategoryOptions??makeCategoryOptions(categories));
  const categoryBusy=useRef(false);
  const [draftOpen, setDraftOpen] = useState(false);
  // HP/tablet: tambah to-do lewat form pop-up di tengah (lebih lega daripada baris isian sempit).
  const [peekOpen, setPeekOpen] = useState(false);
  const [peekCategory, setPeekCategory] = useState<string | null>(null);
  const emptyPeek = { jam: "", output: null as string | null, link: "", progress: "0", notes: "", idea: false };
  const [peek, setPeek] = useState(emptyPeek);
  const [peekError, setPeekError] = useState("");
  const [sel, setSel] = useState<Set<string>>(() => new Set());
  const [q, setQ] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  const newRef = useRef<HTMLInputElement>(null);
  const newMobileRef = useRef<HTMLInputElement>(null);
  // Keep latest todos in refs for async callbacks (without triggering re-renders)
  const todosRef = useRef<Todo[]>([]);

  // Sync refs after every render (never during render)
  useEffect(() => { todosRef.current = todos; });

  // Beri tahu Riwayat di bawah tabel supaya angkanya menyusul perubahan.
  const firstTodos = useRef(todos);
  useEffect(() => { if (todos !== firstTodos.current) window.dispatchEvent(new Event(TODO_CHANGED_EVENT)); }, [todos]);

  // Sync state when server re-fetches (key change on the parent).
  // Pattern yang sama digunakan di todo-board.tsx original (line 89-93).
  // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: sync local copy when server data changes
  useEffect(() => { setTodos(initial); }, [initial]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: sync local copy when server data changes
  useEffect(() => { setRegOutputs(outputTypes); }, [outputTypes]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: sync local copy when server data changes
  useEffect(() => { setRegCats(initialCategoryOptions??makeCategoryOptions(categories)); }, [categories,initialCategoryOptions]);

  useEffect(() => {
    if (!sel.size) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSel(new Set());
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sel.size]);

  const isOwn = target.id === me.id;
  const writable = canWriteTodoBoard(operational, fixturePreview, isLive);
  const canEdit = writable && canEditTodoScope(me, target);
  const busyRef = useRef(false);
  const linkWrites = useRef(createTodoLinkWriteQueue());

  const bawaan = useMemo(() => [...todos].sort(sortTodos), [todos]);
  const tabel = useSort<Todo>(bawaan, {
    selesai: (t) => t.done,
    tugas: (t) => t.title,
    jam: (t) => t.start_time,
    kategori: (t) => t.category,
    output: (t) => t.output_type,
    progress: (t) => t.progress,
  });
  const kata = q.trim().toLowerCase();
  const sorted = kata
    ? tabel.sorted.filter((t) => `${t.title} ${t.category ?? ""} ${t.output_type ?? ""}`.toLowerCase().includes(kata))
    : tabel.sorted;
  const selected = todos.filter((t) => !t.qc_activity_type&&sel.has(t.id));
  const selectable=sorted.filter(t=>!t.qc_activity_type);
  const allSelected = selectable.length > 0 && selectable.every((t) => sel.has(t.id));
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
  async function submitPeek() {
    const t = draft.trim();
    if (!t) return;
    setPeekError("");
    const jam = parseJam(peek.jam);
    if (jam === undefined) { setPeekError("Format jam belum dikenali. Contoh: 10.00 atau 1330."); return; }
    const link = peek.link.trim();
    if (link && !workLinkKey(link)) { setPeekError("Link pekerjaan tidak valid. Tempel alamat lengkap http:// atau https://."); return; }
    const m = peek.progress.trim().match(/^(\d{1,3})\s*%?$/);
    const progress = m ? Number(m[1]) : NaN;
    if (!(progress >= 0 && progress <= 100)) { setPeekError("Progress diisi angka 0 sampai 100."); return; }
    if (!beginWrite(canEdit)) return;
    setAdding(true);
    let created: Todo | null = null;
    try {
      const { data, error } = await createClient().from("todos").insert({
        user_id: target.id, title: t, date,
        category: peekCategory, output_type: peek.output, start_time: jam,
        work_url: link || null, notes: peek.notes.trim(), is_idea: peek.idea,
      }).select().single<Todo>();
      if (error || !data) { setPeekError("Gagal menambah to-do. " + pesanError(error)); return; }
      created = data;
      todosRef.current = [...todosRef.current, data];
      setTodos(xs => [...xs, data]);
    } catch (err) { setPeekError("Gagal menambah to-do. " + pesanError(err)); return; }
    finally { busyRef.current = false; setAdding(false); }
    // Progress lewat jalur yang sama dengan tabel (aturan link & penyelesaian tetap berlaku).
    if (created && progress > 0) {
      setAdding(true);
      const ok = await patch(created.id, { progress });
      setAdding(false);
      if (!ok) return;
    }
    setDraft(""); setPeek(emptyPeek); setPeekCategory(null); setPeekOpen(false);
  }
  /** Baris baru ala Notion: klik "Baru" → baris kosong, kursor di kolom Tugas. */
  function startDraft() {
    if (!canEdit) { setNotice(writable ? "Kamu tidak bisa menambah to-do anggota ini." : "Aksi tulis tidak tersedia."); return; }
    setSel(new Set());
    if (typeof window !== "undefined" && !window.matchMedia("(min-width: 1280px)").matches) { setDraft(""); setPeekCategory(null); setPeek(emptyPeek); setPeekError(""); setPeekOpen(true); return; }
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
      setTodos(xs => xs.filter(t => !gone.has(t.id))); setSel(new Set());
    } catch (err) { setNotice("Gagal menghapus. " + pesanError(err)); }
    finally { busyRef.current = false; }
  }
  async function persistPatch(id: string, changes: Partial<Todo>): Promise<boolean> {
    const row = todosRef.current.find(t => t.id === id && t.user_id === target.id && !t.qc_activity_type);
    if (!row) { setNotice("Tugas tidak ditemukan atau dikelola otomatis. Muat ulang halaman."); return false; }
    const fail = (message: string) => { setNotice(`Tugas “${row.title}”: ${message}`); return false; };
    if (changes.work_url && !workLinkKey(changes.work_url)) return fail("Link pekerjaan tidak valid. Tempel alamat lengkap http:// atau https:// tanpa teks tambahan.");
    // The database is authoritative for link requirements, including the scoped SMO Story exemption.
    if (!beginWrite(canEdit)) return false;
    try {
      const { data, error } = await createClient().from("todos").update(changes).eq("id", id).eq("user_id", target.id).eq("date", date).select().single<Todo>();
      if (error || !data) return fail("Perubahan belum tersimpan. " + pesanError(error));
      todosRef.current = todosRef.current.map(t => t.id === id ? data : t);
      setTodos(xs => xs.map(t => t.id === id ? data : t));
      return true;
    } catch (err) { return fail("Perubahan belum tersimpan. " + pesanError(err)); }
    finally { busyRef.current = false; }
  }
  async function patch(id: string, changes: Partial<Todo>): Promise<boolean> {
    if ("work_url" in changes) return linkWrites.current.save(id, () => persistPatch(id, changes));
    if (changes.done === true || changes.progress === 100) {
      if (!await linkWrites.current.beforeCompletion(id)) {
        setNotice(current => current || "Link pekerjaan belum berhasil disimpan. Perbaiki link atau coba simpan kembali sebelum menyelesaikan tugas.");
        return false;
      }
    }
    return persistPatch(id, changes);
  }
  async function remove(id: string) {
    if (!canEdit || !todosRef.current.some(t => t.id === id && t.user_id === target.id&&!t.qc_activity_type) || !await askConfirm("Hapus to-do ini?")) return;
    if (!beginWrite(canEdit)) return;
    try {
      const { data, error } = await createClient().from("todos").delete().eq("id", id).eq("user_id", target.id).eq("date", date).select("id");
      if (error || !data?.length) { setNotice("To-do tidak terhapus. " + pesanError(error)); return; }
      setTodos(xs => xs.filter(t => t.id !== id)); setOpenId(null);
    } catch (err) { setNotice("Gagal menghapus. " + pesanError(err)); }
    finally { busyRef.current = false; }
  }
  async function persistCategories(next:CategoryOption[]){
    if(!canEdit)return "Kamu tidak memiliki akses untuk mengubah kategori anggota ini.";
    if(categoryBusy.current)return "Tunggu perubahan kategori sebelumnya.";
    categoryBusy.current=true;
    try {
      if(!fixturePreview){const e=await saveCategoryOptions(createClient(),next,target.id);if(e)return e;}
      setRegCats(old=>{const map=new Map(old.map(o=>[o.value.toLowerCase(),o]));next.forEach(o=>map.set(o.value.toLowerCase(),o));return [...map.values()].sort((a,b)=>a.position-b.position);});
      return null;
    } catch(e){return pesanError(e);} finally{categoryBusy.current=false;}
  }

  // ── Shared row props factory ──────────────────────────────────────────────
  const rowProps = (t: Todo): RowProps => ({
    t,
    today,
    canEdit:canEdit&&!t.qc_activity_type,
    open: openId === t.id,
    onToggleOpen: () => setOpenId(openId === t.id ? null : t.id),
    onPatch: (c) => patch(t.id, c),
    onRemove: () => remove(t.id),
    outputTypes: regOutputs,
    onNotice: setNotice,
    selected: sel.has(t.id),
    anySelected: sel.size > 0,
    onSelect: () => toggleSel(t.id),
  });

  return (
    <CategoryContext.Provider value={{options:regCats,canManage:canEdit,save:persistCategories,notice:setNotice}}><div className="space-y-4">
      {/* ── Read-only banner ────────────────────────────────────────────── */}
      {!writable && (
        <div className="flex items-center gap-2 px-1 py-1 text-xs text-[var(--s3-muted)]">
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
          <motion.div role="alert"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="sticky top-0 z-20 flex items-start gap-2 rounded-lg border border-red-500/40 bg-[var(--s3-card)] px-3 py-2 text-sm text-[var(--s3-text)] shadow-sm"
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
      {/* HP: pilih anggota lewat menu, bukan deretan yang harus digeser. */}
      {members.length > 1 && (
        <div className="md:hidden">
          <Select value={target.id} onValueChange={goUser}>
            <SelectTrigger aria-label="Pilih anggota" className="h-10 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{members.map((m) => <SelectItem key={m.id} value={m.id}>{m.id === me.id ? "Saya" : m.nickname}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      )}
      {members.length > 1 && (
        <div
          className="hidden gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none md:flex"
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
            onDone={() => void bulkPatch({ done: !selected.every((t) => t.done) })}
            onCategory={(v) => void bulkPatch({ category: v })}
            onDelete={() => void bulkRemove()}
            onClear={() => setSel(new Set())}
          />
        ) : (
          <ViewTabs date={date} tab={tab} onGo={goDate} />
        )}
        <div className="flex items-center gap-0.5 ml-auto">
          {canEdit&&<div className="hidden shrink-0 rounded-md border border-[var(--s3-border)] xl:block"><CategoryPicker label={`Kelola kategori ${target.nickname}`} emptyLabel="Kelola kategori" value={null} onChange={()=>{}}/></div>}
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

      {/* ── Task workspace (Notion-style table) ─────────────────────────── */}
      <div className={cn("transition-opacity", isPending && "opacity-60")} aria-busy={isPending}>
        {/* Mobile cards (< md) */}
        <div className="xl:hidden mt-2 space-y-2">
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
            <button
              type="button"
              onClick={startDraft}
              className="mt-3 flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--s3-action)] text-sm font-semibold text-[var(--s3-action-text)] hover:bg-[var(--s3-soft)]"
            >
              <Plus className="size-4" aria-hidden />
              {sorted.length ? "Tugas baru" : "Tambah tugas pertama"}
            </button>
          )}
          <PeekForm open={peekOpen} onOpenChange={setPeekOpen} title="To-do baru" submitLabel="Tambah" busy={adding} canSubmit={!!draft.trim()} onSubmit={submitPeek}>
            <label className="block text-[12px] font-semibold text-[var(--s3-muted)]">
              Tugas
              <input
                ref={newMobileRef}
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Mis. Take video reels grammar"
                enterKeyHint="done"
                className="mt-1 block h-11 w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 text-sm font-normal text-[var(--s3-text)] placeholder:text-[var(--s3-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s3-action)]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[12px] font-semibold text-[var(--s3-muted)]">
                Jam
                <input value={peek.jam} onChange={(e) => setPeek((p) => ({ ...p, jam: e.target.value }))} placeholder="10.00" inputMode="decimal" className="mt-1 block h-11 w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 text-sm font-normal text-[var(--s3-text)] placeholder:text-[var(--s3-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s3-action)]" />
              </label>
              <label className="block text-[12px] font-semibold text-[var(--s3-muted)]">
                Progress (%)
                <input value={peek.progress} onChange={(e) => setPeek((p) => ({ ...p, progress: e.target.value }))} inputMode="numeric" className="mt-1 block h-11 w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 text-sm font-normal text-[var(--s3-text)] placeholder:text-[var(--s3-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s3-action)]" />
              </label>
            </div>
            <div className="text-[12px] font-semibold text-[var(--s3-muted)]">
              Kategori
              <div className="mt-1 rounded-xl border border-[var(--s3-border)]"><CategoryPicker emptyLabel="Pilih kategori (boleh kosong)" value={peekCategory} onChange={setPeekCategory} /></div>
            </div>
            <div className="text-[12px] font-semibold text-[var(--s3-muted)]">
              Jenis Output
              <div className="mt-1 rounded-xl border border-[var(--s3-border)]"><OutputPicker emptyLabel="Pilih jenis output (boleh kosong)" value={peek.output} onChange={(v) => setPeek((p) => ({ ...p, output: v }))} outputTypes={regOutputs} /></div>
            </div>
            <label className="block text-[12px] font-semibold text-[var(--s3-muted)]">
              Link pekerjaan
              <input value={peek.link} onChange={(e) => setPeek((p) => ({ ...p, link: e.target.value }))} placeholder="https://…" inputMode="url" className="mt-1 block h-11 w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 text-sm font-normal text-[var(--s3-text)] placeholder:text-[var(--s3-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s3-action)]" />
            </label>
            <label className="block text-[12px] font-semibold text-[var(--s3-muted)]">
              Catatan
              <textarea rows={2} value={peek.notes} onChange={(e) => setPeek((p) => ({ ...p, notes: e.target.value }))} placeholder="Catatan untuk to-do ini" className="mt-1 block min-h-[64px] py-2 w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 text-sm font-normal text-[var(--s3-text)] placeholder:text-[var(--s3-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--s3-action)] resize-none" />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={peek.idea} onChange={(e) => setPeek((p) => ({ ...p, idea: e.target.checked }))} className="size-4 accent-[var(--s3-action)]" />
              Ide baru / Trend
            </label>
            {peekError && <p role="alert" className="rounded-lg bg-[color-mix(in_srgb,var(--s3-bad)_12%,transparent)] px-3 py-2 text-[13px] text-[var(--s3-bad)]">{peekError}</p>}
          </PeekForm>
        </div>

        {/* Desktop: tabel ala Notion (≥ md) */}
        <div className="hidden xl:block min-w-0">
          <div>
            <table className="s3-notion-table w-full table-fixed text-sm border-collapse">
              <thead>
                <tr className="group text-[13px] text-[var(--s3-muted)] [&>th:not(:first-child)]:border-b [&>th]:border-[var(--s3-border)] [&>th+th+th]:border-l">
                  <th className="w-8 p-0">
                    {canEdit && sorted.length > 0 && (
                      <SelectBox
                        checked={allSelected}
                        visible={sel.size > 0}
                        label="Pilih semua"
                        onChange={() => setSel(allSelected ? new Set() : new Set(selectable.map((t) => t.id)))}
                      />
                    )}
                  </th>
                  <SortTh quiet className="w-10 px-2 py-2 text-left font-medium" label={<><span className="sr-only">Selesai</span><SquareCheck className="size-4" aria-hidden /></>} k="selesai" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh quiet className="px-2 py-2 text-left font-medium" label={<><FileText className="size-4" aria-hidden />Tugas</>} k="tugas" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh quiet className="w-[9%] px-1 py-2 text-left font-medium" label={<><Clock className="size-4" aria-hidden />Jam</>} k="jam" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh quiet className="w-[15%] px-1 py-2 text-left font-medium" label={<><Tag className="size-4" aria-hidden />Kategori</>} k="kategori" sort={tabel.sort} onSort={tabel.toggle} />
                  <SortTh quiet className="w-[15%] px-1 py-2 text-left font-medium" label={<><Layers className="size-4" aria-hidden />Jenis Output</>} k="output" sort={tabel.sort} onSort={tabel.toggle} />
                  <th className="w-[23%] px-2 py-2 text-left font-medium">Link pekerjaan</th>
                  <SortTh quiet className="w-[10%] px-1 py-2 text-left font-medium" label={<><Gauge className="size-4" aria-hidden />Progress</>} k="progress" sort={tabel.sort} onSort={tabel.toggle} />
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
    </div></CategoryContext.Provider>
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
  onPatch: (c: Partial<Todo>) => Promise<boolean>;
  onRemove: () => void;
  outputTypes: OutputType[];
  onNotice: (msg: string) => void;
  selected: boolean;
  anySelected: boolean;
  onSelect: () => void;
};

function QcActivityLinks({t}:{t:Todo}){
  if(!t.qc_activity_type)return null;
  const label={acc:'ACC',revisi:'Perlu revisi',ditolak:'Ditolak'};
  return <div className="space-y-1.5 text-xs"><p className="font-medium text-[var(--s3-muted)]">QC otomatis · Dealdone (penilaian selesai)</p>{(t.qc_activity_items??[]).map(entry=><div key={entry.id} className="flex flex-wrap items-baseline justify-between gap-2"><a href={notificationV3Href(entry.link,'leader','light')??undefined} className="min-w-0 break-words text-[var(--s3-action-text)] hover:underline">{entry.title}</a><span className="text-[var(--s3-muted)]">{label[entry.decision]}</span></div>)}</div>;
}
function WorkLinkField({t,canEdit,onPatch}:Pick<RowProps,"t"|"canEdit"|"onPatch">){
  const [value,setValue]=useSynced(t.work_url??"");
  const [failed,setFailed]=useState(false);
  const [saving,setSaving]=useState(false);
  const valid=workLinkKey(value);
  const commit=async()=>{
    const next=value.trim()||null;
    if(next===(t.work_url??null)&&!failed)return;
    setSaving(true);
    const ok=await onPatch({work_url:next});
    setFailed(!ok);
    setSaving(false);
  };
  return <div className="min-w-0 px-1 py-1">
    <textarea rows={2} value={value} disabled={!canEdit} aria-label="Link pekerjaan" aria-invalid={!!value.trim()&&!valid||failed} onChange={e=>setValue(e.target.value)} onBlur={()=>{void commit();}} className="s3-todo-inline-editor block w-full min-w-0 resize-none bg-transparent text-xs leading-4 [overflow-wrap:anywhere] outline-none placeholder:text-[var(--s3-muted)]"/>
    {valid&&<a href={value.trim()} target="_blank" rel="noopener noreferrer" className="text-xs text-[var(--s3-action-text)] underline">Buka link</a>}
    {canEdit&&<p aria-live="polite" className="text-xs text-[var(--s3-muted)]">{saving?"Menyimpan link…":failed?"Link gagal disimpan. Periksa pesan error dan simpan ulang.":value.trim()&&!valid?"Link tidak valid. Gunakan URL lengkap.":value.trim()!==(t.work_url??"")?"Link belum tersimpan. Klik di luar kolom untuk menyimpan.":valid?"Link tersimpan.":""}</p>}
    {canEdit&&failed&&!saving&&<button type="button" onClick={()=>{void commit();}} className="text-xs underline text-[var(--s3-action-text)]">Coba simpan ulang</button>}
  </div>;
}

/** Sel Progress: angka biasa (0–100), diketik langsung. "40" atau "40%". */
function ProgressCell({ t, canEdit, onPatch, onNotice, className }: Pick<RowProps, "t" | "canEdit" | "onPatch" | "onNotice"> & { className?: string }) {
  const shown = `${t.progress}%`;
  const [v, setV] = useSynced(shown);
  const commit = async () => {
    const m = v.trim().match(/^(\d{1,3})\s*%?$/);
    const n = m ? Number(m[1]) : NaN;
    if (!(n >= 0 && n <= 100)) { setV(shown); onNotice("Progress diisi angka 0 sampai 100."); return; }
    if (n !== t.progress) { const ok = await onPatch({ progress: n }); if (!ok) { setV(shown); return; } }
    setV(`${n}%`);
  };
  return (
    <input
      disabled={!canEdit}
      value={v}
      inputMode="numeric"
      aria-label={`Progress: ${t.title}`}
      onFocus={(e) => { setV(String(t.progress)); requestAnimationFrame(() => e.target.select()); }}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLElement).blur();
        if (e.key === "Escape") { setV(String(t.progress)); requestAnimationFrame(() => (e.target as HTMLElement).blur()); }
      }}
      className={cn(cellInput, "s3-tnum", className)}
    />
  );
}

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
        if (e.key === "Enter") (e.target as HTMLElement).blur();
        if (e.key === "Escape") { setV(shown); requestAnimationFrame(() => (e.target as HTMLElement).blur()); }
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
  onNotice,
  selected,
  anySelected,
  onSelect,
}: RowProps) {
  const [title, setTitle] = useSynced(t.title);
  const detailId = useId();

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
          <div className="flex flex-wrap items-start gap-1 pr-1 min-w-0">
            <textarea rows={1} ref={el=>{if(el){el.style.height="auto";el.style.height=el.scrollHeight+"px";}}}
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
                e.key === "Enter" && (e.target as HTMLElement).blur()
              }
              className={cn(
                cellInput,
                "s3-todo-inline-editor !h-auto min-h-9 resize-none overflow-hidden whitespace-pre-wrap break-words [overflow-wrap:anywhere] font-semibold min-w-0",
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
          <CategoryPicker value={t.category??null} disabled={!canEdit} onChange={v=>onPatch({category:v})}/>
        </td>

        {/* Jenis Output */}
        <td className={cellTd}>
          <OutputPicker value={t.output_type} onChange={v=>onPatch({output_type:v})} disabled={!canEdit} outputTypes={outputTypes}/>
        </td>

        <td className={cellTd}>{t.qc_activity_type?<button type="button" onClick={onToggleOpen} className="text-xs text-[var(--s3-action-text)] px-1">Lihat karya QC ({t.qc_activity_items?.length??0})</button>:<WorkLinkField t={t} canEdit={canEdit} onPatch={onPatch}/>}</td>
        {/* Progress */}
        <td className={cellTd}>
          <ProgressCell t={t} canEdit={canEdit} onPatch={onPatch} onNotice={onNotice} />
        </td>
      </tr>

      {/* Detail (tombol BUKA) */}
      {open && (
        <tr id={detailId}>
          <td />
          <td />
          <td colSpan={6} className="!border-l-0 px-2 pb-4 pt-2 bg-[var(--s3-nested)]/40">
            {t.qc_activity_type?<QcActivityLinks t={t}/>:<div className="grid gap-3 sm:grid-cols-[1fr_auto] items-start">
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
            </div>}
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
  onNotice,
}: RowProps) {
  const [title, setTitle] = useSynced(t.title);
  const id = useId();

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
                  Progress
                </label>
                <ProgressCell t={t} canEdit={canEdit} onPatch={onPatch} onNotice={onNotice} className="h-10 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3" />
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--s3-muted)] mb-1 block">
                  Kategori
                </label>
                <CategoryPicker value={t.category??null} disabled={!canEdit} onChange={v=>onPatch({category:v})}/>
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--s3-muted)] mb-1 block">
                  Jenis Output
                </label>
                <OutputPicker value={t.output_type} onChange={v=>onPatch({output_type:v})} disabled={!canEdit} outputTypes={outputTypes}/>
              </div>
            </div>
            {t.qc_activity_type?<QcActivityLinks t={t}/>:<div><label className="text-xs font-semibold text-[var(--s3-muted)] mb-1 block">Link pekerjaan</label><WorkLinkField t={t} canEdit={canEdit} onPatch={onPatch}/></div>}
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
