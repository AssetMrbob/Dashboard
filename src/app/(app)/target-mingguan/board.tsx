"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import { Plus, FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile, Project, ProjectKind, ProjectStatus } from "@/lib/types";
import { KIND_LABEL, STATUS_LABEL } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { ApprovalPill, DeadlinePill, KindPill } from "@/lib/project-ui";

const COLUMNS: ProjectStatus[] = ["belum_mulai", "berjalan", "selesai"];
const COL_DOT: Record<ProjectStatus, string> = { belum_mulai: "bg-slate-300 dark:bg-slate-600", berjalan: "bg-kobalt", selesai: "bg-hijau" };

export function Board({ me, members, filterUser, initial, today }: {
  me: Profile; members: Profile[]; filterUser: string; initial: Project[]; today: string;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [, start] = useTransition();
  const [items, setItems] = useState(initial);
  const [kind, setKind] = useState<ProjectKind | "semua">("semua");
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<ProjectStatus | null>(null);
  const [creating, setCreating] = useState(false);
  const nameOf = (id: string) => members.find((m) => m.id === id);
  const showOwner = members.length > 1;

  const visible = items.filter((p) => kind === "semua" || p.kind === kind);

  async function create(status: ProjectStatus = "belum_mulai") {
    setCreating(true);
    const owner = filterUser !== "semua" ? filterUser : me.id;
    const { data, error } = await supabase.from("projects").insert({ user_id: owner, status }).select("id").single();
    setCreating(false);
    if (!error && data) router.push(`/target-mingguan/${data.id}?baru=1`);
  }

  async function move(id: string, status: ProjectStatus) {
    const prev = items;
    const target = items.find((p) => p.id === id);
    if (!target || target.status === status) return;
    setItems((xs) => xs.map((p) => (p.id === id ? { ...p, status, progress: status === "selesai" ? 100 : status === "belum_mulai" ? 0 : p.progress === 100 ? 90 : p.progress } : p)));
    const { data, error } = await supabase.from("projects").update({ status }).eq("id", id)
      .select("id,user_id,team_id,title,status,progress,kind,deadline,completed_at,target_value,actual_value,target_unit,approval,icon,sort_order,updated_at").single<Project>();
    if (error) setItems(prev);
    else setItems((xs) => xs.map((p) => (p.id === id ? data : p)));
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-tight">Target Mingguan</h1>
          <p className="text-sm text-muted mt-0.5">Project dan campaign yang sedang dikerjakan. Tidak direset otomatis.</p>
        </div>
        <button className="btn-primary" onClick={() => create()} disabled={creating}><Plus className="size-4" />Project baru</button>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-5">
        {showOwner && (
          <select className="input w-auto" value={filterUser} onChange={(e) => start(() => router.push(`/target-mingguan${e.target.value === "semua" ? "" : `?u=${e.target.value}`}`))}>
            <option value="semua">Semua anggota</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.id === me.id ? `${m.nickname} (saya)` : m.nickname}</option>)}
          </select>
        )}
        <div className="inline-flex rounded-xl border border-line p-0.5 bg-surface max-w-full overflow-x-auto">
          {(["semua", "campaign", "ide", "iklan", "lainnya"] as const).map((k) => (
            <button key={k} onClick={() => setKind(k)}
              className={clsx("h-8 px-3 rounded-[10px] text-[13px] cursor-pointer whitespace-nowrap", kind === k ? "bg-kobalt-soft text-kobalt font-semibold" : "text-muted hover:text-main")}>
              {k === "semua" ? "Semua jenis" : KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3 items-start">
        {COLUMNS.map((col) => {
          const list = visible.filter((p) => p.status === col);
          return (
            <section key={col}
              onDragOver={(e) => { e.preventDefault(); setOver(col); }}
              onDragLeave={() => setOver(null)}
              onDrop={() => { if (dragId) move(dragId, col); setDragId(null); setOver(null); }}
              className={clsx("rounded-2xl bg-sunken border p-2.5 min-h-40 transition-colors", over === col ? "border-kobalt bg-kobalt-soft/50" : "border-line")}>
              <header className="flex items-center gap-2 px-1.5 pt-1 pb-2.5">
                <span className={clsx("size-2 rounded-full", COL_DOT[col])} />
                <h2 className="text-sm font-bold">{STATUS_LABEL[col]}</h2>
                <span className="text-xs text-muted tabular-nums">{list.length}</span>
                <button className="ml-auto btn-ghost h-7 px-1.5" onClick={() => create(col)} aria-label={`Tambah di ${STATUS_LABEL[col]}`}><Plus className="size-4" /></button>
              </header>
              <ul className="space-y-2">
                {list.map((p) => {
                  const owner = nameOf(p.user_id);
                  return (
                    <li key={p.id} draggable onDragStart={() => setDragId(p.id)} onDragEnd={() => setDragId(null)}
                      className={clsx("rounded-xl border border-line bg-surface hover:border-kobalt/50 transition-colors", dragId === p.id && "opacity-50")}>
                      <Link href={`/target-mingguan/${p.id}`} className="block p-3.5">
                        <div className="flex items-start gap-2">
                          <span className="text-base leading-6 shrink-0">{p.icon || <FileText className="size-4 mt-1 text-muted" />}</span>
                          <h3 className={clsx("font-semibold leading-6 flex-1", p.status === "selesai" && "text-muted")}>{p.title || "Tanpa judul"}</h3>
                          {showOwner && owner && <Avatar name={owner.nickname} url={owner.avatar_url} size={24} />}
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-2.5">
                          <KindPill kind={p.kind} />
                          <ApprovalPill approval={p.approval} />
                          <DeadlinePill deadline={p.deadline} today={today} done={p.status === "selesai"} />
                        </div>
                        {(p.status === "berjalan" || p.target_value != null) && (
                          <div className="mt-3 flex items-center gap-2.5">
                            <div className="flex-1 h-1.5 rounded-full bg-sunken overflow-hidden">
                              <div className={clsx("h-full rounded-full", p.status === "selesai" ? "bg-hijau" : "bg-kobalt")} style={{ width: `${p.progress}%` }} />
                            </div>
                            <span className="text-xs text-muted tabular-nums">
                              {p.target_value != null ? `${Number(p.actual_value ?? 0)}/${Number(p.target_value)} ${p.target_unit}`.trim() : `${p.progress}%`}
                            </span>
                          </div>
                        )}
                      </Link>
                      {/* Pindah status cepat (berguna di HP) */}
                      <div className="flex border-t border-line md:hidden">
                        {COLUMNS.filter((c) => c !== p.status).map((c) => (
                          <button key={c} onClick={() => move(p.id, c)} className="flex-1 h-9 text-xs font-semibold text-muted hover:text-kobalt cursor-pointer">Ke {STATUS_LABEL[c]}</button>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {list.length === 0 && <p className="text-xs text-muted text-center py-6">{col === "belum_mulai" ? "Tulis rencana project di sini." : col === "berjalan" ? "Seret kartu ke sini saat mulai dikerjakan." : "Belum ada project selesai."}</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
