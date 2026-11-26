"use client";
import { useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import { Plus, LineChart, Archive, Table2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile, Project, ProjectStatus } from "@/lib/types";
import { KIND_LABEL, STATUS_LABEL, PROJECT_FIELDS } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { diffDays, formatDate } from "@/lib/date";
import { ApprovalPill } from "@/lib/project-ui";
import { pesanError } from "@/lib/errors";
import { StatusMessage } from "@/components/status-message";
import { InsightList, KpiStrip } from "@/components/kpi-strip";
import { projectInsights, projectSummary, projectTiles } from "@/lib/insight";
import { useSort } from "@/lib/use-sort";
import { SortTh } from "@/components/sort-th";
import { CustomDropdown } from "@/components/custom-dropdown";

const COLUMNS: ProjectStatus[] = ["belum_mulai", "berjalan", "selesai"];

// Warna kolom ala board Notion: abu, biru, hijau.
const COL = {
  belum_mulai: { wrap: "bg-sunken", card: "bg-surface", pill: "bg-[var(--border)] text-main", dot: "bg-[var(--muted)]", count: "text-muted", add: "text-muted" },
  berjalan: { wrap: "bg-kobalt-soft/60", card: "bg-kobalt-soft", pill: "bg-kobalt text-white dark:text-black", dot: "bg-white dark:bg-black", count: "text-kobalt", add: "text-kobalt" },
  selesai: { wrap: "bg-hijau-soft/60", card: "bg-hijau-soft", pill: "bg-hijau text-white dark:text-black", dot: "bg-white dark:bg-black", count: "text-hijau", add: "text-hijau" },
} as const;

/** Pesan deadline gaya Notion tim. */
export function DeadlineNote({ p, today }: { p: Pick<Project, "deadline" | "status">; today: string }) {
  if (p.status === "selesai") return <div className="text-[13px] font-bold text-hijau">🎉 Yeayyy selesai!</div>;
  if (!p.deadline) return null;
  const d = diffDays(today, p.deadline);
  if (d < 0) return <div className="text-[13px] font-bold text-merah">‼️ {-d} hari melebihi deadline, waduh 😱</div>;
  if (d === 0) return <div className="text-[13px] font-bold text-kunyit-text">⏰ Deadline hari ini</div>;
  if (d <= 2) return <div className="text-[13px] font-bold text-kunyit-text">⏳ {d} hari lagi</div>;
  return <div className="text-[13px] font-semibold text-muted">🗓️ {d} hari lagi</div>;
}

type View = "tugas" | "arsip" | "tabel";

export function ProjectBoard({ initial, today, owner, members = [], canEdit, toolbar, summary = "penuh" }: {
  initial: Project[];
  today: string;
  owner: Profile;              // pemilik project baru
  members?: Profile[];         // untuk avatar bila menampilkan banyak orang
  canEdit: boolean;
  toolbar?: React.ReactNode;   // filter tambahan (halaman Target Mingguan)
  /** Strip KPI di atas papan. "penuh" = angka + insight, "ringkas" = angka saja, "tidak" = tanpa. Sama di To-do dan Target Mingguan. */
  summary?: "penuh" | "ringkas" | "tidak";
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [view, setView] = useState<View>("tugas");
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<ProjectStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const who = (id: string) => members.find((m) => m.id === id);
  const showOwner = members.length > 1;

  const active = items.filter((p) => !p.archived).sort((a, b) =>
    (a.deadline ?? "9999-12-31").localeCompare(b.deadline ?? "9999-12-31") || a.sort_order - b.sort_order);
  const archived = items.filter((p) => p.archived);
  // Dihitung dari state lokal, jadi angka ikut berubah saat kartu dipindah atau diubah.
  const sum = useMemo(() => projectSummary(items, today), [items, today]);

  async function create(status: ProjectStatus = "belum_mulai") {
    if (busy) return;
    setBusy(true);
    setError("");
    const { data, error } = await supabase.from("projects").insert({ user_id: owner.id, status }).select("id").single();
    if (error || !data) {
      setBusy(false);
      setError(`Project baru gagal dibuat. ${pesanError(error)}`);
      return;
    }
    router.push(`/target-mingguan/${data.id}?baru=1`);
  }

  async function update(id: string, changes: Partial<Project>) {
    const before = itemsRef.current.find((p) => p.id === id);
    if (!before) return;
    const revert = Object.fromEntries(Object.keys(changes).map((k) => [k, before[k as keyof Project]])) as Partial<Project>;
    setError("");
    setItems((xs) => xs.map((p) => (p.id === id ? { ...p, ...changes } : p)));
    const { data, error } = await supabase.from("projects").update(changes).eq("id", id).select(PROJECT_FIELDS).single<Project>();
    if (error || !data) {
      // Kembalikan hanya kolom yang diubah pada kartu ini.
      setItems((xs) => xs.map((p) => (p.id === id ? { ...p, ...revert } : p)));
      setError(`"${before.title || "Tanpa judul"}" belum tersimpan. ${pesanError(error)}`);
      return;
    }
    setItems((xs) => xs.map((p) => (p.id === id ? { ...p, ...data } : p)));
  }

  const tabCls = (on: boolean) =>
    clsx(
      "inline-flex items-center gap-2 h-8 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap tap",
      on ? "bg-[var(--surface)] text-kobalt font-black shadow-xs" : "text-muted hover:text-main"
    );

  return (
    <div className="space-y-4">
      {summary !== "tidak" && (
        <div className="space-y-3 mb-2">
          <KpiStrip tiles={projectTiles(sum)} label="Ringkasan target mingguan" />
          {summary === "penuh" && <InsightList items={projectInsights(sum)} title="Insight Target Mingguan" />}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
        <div className="inline-flex p-1 rounded-xl bg-sunken border border-line items-center gap-1 overflow-x-auto">
          <button className={tabCls(view === "tugas")} aria-pressed={view === "tugas"} onClick={() => setView("tugas")}>
            <LineChart className="size-3.5" aria-hidden /> Papan Tugas
          </button>
          <button className={tabCls(view === "arsip")} aria-pressed={view === "arsip"} onClick={() => setView("arsip")}>
            <Archive className="size-3.5" aria-hidden /> Arsip {archived.length > 0 && <span className="chip !h-4 text-[10px] font-black">{archived.length}</span>}
          </button>
          <button className={tabCls(view === "tabel")} aria-pressed={view === "tabel"} onClick={() => setView("tabel")}>
            <Table2 className="size-3.5" aria-hidden /> Tabel
          </button>
        </div>
        <div className="ml-auto flex items-center gap-2.5">
          {toolbar}
          {canEdit && (
            <button className="btn-primary h-9 px-3.5 text-xs font-bold" onClick={() => create()} disabled={busy}>
              <Plus className="size-4" /> {busy ? "Membuat…" : "Project Baru"}
            </button>
          )}
        </div>
      </div>

      <StatusMessage message={error} onClose={() => setError("")} className="mb-3" />

      {view === "tabel" ? (
        <ProjectTable items={items} today={today} who={who} showOwner={showOwner} canEdit={canEdit} onUpdate={update} />
      ) : (
        <div className="grid gap-3 items-start md:grid-cols-3">
          {COLUMNS.map((col) => {
            const list = (view === "arsip" ? archived : active).filter((p) => p.status === col);
            const c = COL[col];
            return (
              <section key={col} aria-label={`${STATUS_LABEL[col]}, ${list.length} project`}
                onDragOver={(e) => { if (canEdit) { e.preventDefault(); setOver(col); } }}
                onDragLeave={() => setOver(null)}
                onDrop={() => { if (dragId && itemsRef.current.find((p) => p.id === dragId)?.status !== col) update(dragId, { status: col }); setDragId(null); setOver(null); }}
                className={clsx("rounded-2xl p-2.5 transition-shadow", c.wrap, over === col && "ring-2 ring-kobalt")}>
                <header className="flex items-center gap-2 px-1 pt-0.5 pb-2.5">
                  <span className={clsx("inline-flex items-center gap-1.5 h-7 pl-2 pr-2.5 rounded-full text-[13px] font-bold", c.pill)}>
                    <span className={clsx("size-2 rounded-full", c.dot)} />{STATUS_LABEL[col]}
                  </span>
                  <span className={clsx("text-sm font-semibold tabular-nums", c.count)}>{list.length}</span>
                </header>
                <ul className="space-y-2">
                  {list.map((p) => {
                    const o = who(p.user_id);
                    return (
                      <li key={p.id} draggable={canEdit} onDragStart={() => setDragId(p.id)} onDragEnd={() => setDragId(null)}
                        className={clsx("rounded-xl border border-black/[.06] dark:border-white/[.07] shadow-[0_1px_2px_rgba(15,27,45,.04)] hover:shadow-[0_2px_8px_rgba(15,27,45,.08)] transition-shadow", c.card, dragId === p.id && "opacity-50")}>
                        <Link href={`/target-mingguan/${p.id}`} className="block px-4 pt-3.5 pb-1">
                          <div className="flex items-start gap-2">
                            {p.icon && <span className="text-[17px] leading-6">{p.icon}</span>}
                            <h3 className="font-bold leading-6 flex-1 text-[15px]">{p.title || "Tanpa judul"}</h3>
                            {showOwner && o && <Avatar name={o.nickname} url={o.avatar_url} size={22} />}
                          </div>
                          {p.deadline && <div className="text-[13px] mt-2">{formatDate(p.deadline, { day: "numeric", month: "long", year: "numeric" })}</div>}
                          <div className="mt-2"><DeadlineNote p={p} today={today} /></div>
                          {(p.kind !== "lainnya" || p.approval !== "tidak_perlu" || p.request_id) && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {p.request_id && <span className="inline-flex items-center h-6 px-2 rounded-md text-xs font-semibold bg-kobalt-soft text-kobalt">Request</span>}
                              {p.kind !== "lainnya" && <span className="inline-flex items-center h-6 px-2 rounded-md text-xs font-semibold bg-black/[.05] dark:bg-white/[.08]">{KIND_LABEL[p.kind]}</span>}
                              <ApprovalPill approval={p.approval} />
                            </div>
                          )}
                        </Link>
                        <div className="px-4 pb-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <label className="flex items-center gap-2 text-[13px] h-8 cursor-pointer select-none w-fit tap">
                              <input type="checkbox" checked={p.archived} disabled={!canEdit}
                                onChange={(e) => update(p.id, { archived: e.target.checked })}
                                className="size-4 accent-[var(--color-kobalt)]" />
                              Arsip
                            </label>
                            {canEdit && <MoveMenu project={p} onMove={(s) => update(p.id, { status: s })} />}
                          </div>
                          <div className="flex items-center gap-3 mt-1">
                            <span className="text-[13px] font-semibold tabular-nums w-10">{p.progress}%</span>
                            <div className="flex-1 h-1.5 rounded-full bg-black/[.08] dark:bg-white/[.1] overflow-hidden">
                              <div className={clsx("h-full rounded-full", p.status === "selesai" ? "bg-hijau" : "bg-kobalt")} style={{ width: `${p.progress}%` }} />
                            </div>
                          </div>
                          {p.target_value != null && (
                            <div className="text-xs text-muted mt-1.5 tabular-nums">{Number(p.actual_value ?? 0)} / {Number(p.target_value)} {p.target_unit}</div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {canEdit && view === "tugas" && (
                  <button onClick={() => create(col)} disabled={busy}
                    className={clsx("mt-2 w-full flex items-center gap-2 h-11 px-4 rounded-xl border border-black/[.06] dark:border-white/[.07] text-sm font-medium hover:bg-black/[.03] dark:hover:bg-white/[.04] cursor-pointer disabled:opacity-50", c.add)}>
                    <Plus className="size-4" aria-hidden />Halaman baru <span className="sr-only">di {STATUS_LABEL[col]}</span>
                  </button>
                )}
                {list.length === 0 && view === "arsip" && <p className="text-xs text-muted text-center py-5">Kosong</p>}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ProjectTable({ items, today, who, showOwner, canEdit, onUpdate }: {
  items: Project[]; today: string; who: (id: string) => Profile | undefined; showOwner: boolean; canEdit: boolean;
  onUpdate: (id: string, c: Partial<Project>) => void;
}) {
  const pill = { belum_mulai: "bg-[var(--border)] text-main", berjalan: "bg-kobalt-soft text-kobalt", selesai: "bg-hijau-soft text-hijau" };
  // Urutkan tabel lewat klik judul kolom.
  const tabel = useSort<Project>(items, {
    nama: (p) => p.title,
    pemilik: (p) => who(p.user_id)?.nickname ?? null,
    status: (p) => STATUS_LABEL[p.status],
    jenis: (p) => KIND_LABEL[p.kind],
    deadline: (p) => p.deadline,
    progress: (p) => p.progress,
    arsip: (p) => p.archived,
  });
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm min-w-[720px]">
        <thead>
          <tr className="border-b border-line text-muted text-[13px] text-left">
            <SortTh className="py-2 px-2 font-medium" label="Nama" k="nama" sort={tabel.sort} onSort={tabel.toggle} />
            {showOwner && <SortTh className="py-2 px-2 font-medium w-28" label="Pemilik" k="pemilik" sort={tabel.sort} onSort={tabel.toggle} />}
            <SortTh className="py-2 px-2 font-medium w-32" label="Status" k="status" sort={tabel.sort} onSort={tabel.toggle} />
            <SortTh className="py-2 px-2 font-medium w-28" label="Jenis" k="jenis" sort={tabel.sort} onSort={tabel.toggle} />
            <SortTh className="py-2 px-2 font-medium w-40" label="Deadline" k="deadline" sort={tabel.sort} onSort={tabel.toggle} />
            <SortTh className="py-2 px-2 font-medium w-36" label="Progress" k="progress" sort={tabel.sort} onSort={tabel.toggle} />
            <SortTh className="py-2 px-2 font-medium w-16 text-center" label="Arsip" k="arsip" sort={tabel.sort} onSort={tabel.toggle} />
          </tr>
        </thead>
        <tbody>
          {tabel.sorted.map((p) => {
            const o = who(p.user_id);
            return (
              <tr key={p.id} className="border-b border-line hover:bg-sunken/50">
                <td className="py-2 px-2 font-semibold"><Link href={`/target-mingguan/${p.id}`} className="hover:text-kobalt">{p.icon} {p.title || "Tanpa judul"}</Link></td>
                {showOwner && <td className="py-2 px-2">{o && <span className="inline-flex items-center gap-1.5"><Avatar name={o.nickname} url={o.avatar_url} size={20} />{o.nickname}</span>}</td>}
                <td className="py-2 px-2">
                  <div className="w-32">
                    <CustomDropdown
                      value={p.status}
                      disabled={!canEdit}
                      onChange={(val) => val && onUpdate(p.id, { status: val as ProjectStatus })}
                      options={COLUMNS.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
                      clearable={false}
                      size="sm"
                      triggerClassName={clsx("h-7 rounded-full text-xs font-semibold", pill[p.status])}
                    />
                  </div>
                </td>
                <td className="py-2 px-2 text-muted">{KIND_LABEL[p.kind]}</td>
                <td className="py-2 px-2">
                  {p.deadline ? <div><div>{formatDate(p.deadline, { day: "numeric", month: "short", year: "numeric" })}</div><DeadlineNote p={p} today={today} /></div> : <span className="text-muted">Belum ada</span>}
                </td>
                <td className="py-2 px-2">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-sunken overflow-hidden"><div className={clsx("h-full", p.status === "selesai" ? "bg-hijau" : "bg-kobalt")} style={{ width: `${p.progress}%` }} /></div>
                    <span className="text-xs tabular-nums w-8 text-right">{p.progress}%</span>
                  </div>
                </td>
                <td className="py-2 px-2 text-center">
                  <input type="checkbox" checked={p.archived} disabled={!canEdit} onChange={(e) => onUpdate(p.id, { archived: e.target.checked })} aria-label={`Arsip: ${p.title || "Tanpa judul"}`} className="size-4 accent-[var(--color-kobalt)]" />
                </td>
              </tr>
            );
          })}
          {items.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-muted">Belum ada project.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

/** Menu "Pindah ke…": pengganti seret-lepas di HP dan untuk keyboard. */
function MoveMenu({ project, onMove }: { project: Project; onMove: (s: ProjectStatus) => void }) {
  return (
    <div className="w-28">
      <CustomDropdown
        value={null}
        onChange={(val) => val && onMove(val as ProjectStatus)}
        options={COLUMNS.filter((s) => s !== project.status).map((s) => ({
          value: s,
          label: STATUS_LABEL[s],
        }))}
        placeholder="Pindah ke…"
        clearable={false}
        size="sm"
        triggerClassName="h-7 text-xs font-semibold text-muted hover:text-main"
      />
    </div>
  );
}
