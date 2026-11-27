"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, RefreshCw, Search } from "lucide-react";
import { addDays, formatDate } from "@/lib/date";
import { REQUEST_STATUS_LABEL, REVIEW_STATUS_LABEL, type RequestStatus, type RequestTracking } from "@/lib/requests";
import { CustomDropdown } from "@/components/custom-dropdown";

const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const STATUS: RequestStatus[] = ["antrian", "dijadwalkan", "dikerjakan", "revisi", "selesai"];
const badge: Record<RequestStatus, string> = {
  antrian: "bg-sunken text-muted", dijadwalkan: "bg-kobalt-soft text-kobalt",
  dikerjakan: "bg-kunyit-soft text-kunyit-text", revisi: "bg-merah-soft text-merah", selesai: "bg-hijau-soft text-hijau",
};
const input = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-main outline-none focus:border-kobalt";

export function PublicTracking({ initial, today, focusId }: { initial: RequestTracking[]; today: string; focusId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [division, setDivision] = useState("semua");
  const [status, setStatus] = useState("semua");
  const [query, setQuery] = useState("");
  const [month, setMonth] = useState(today.slice(0, 7));
  const divisions = [...new Set(initial.map((r) => r.division))].sort((a, b) => a.localeCompare(b, "id"));
  const divisionRows = initial.filter((r) => (division === "semua" || r.division === division) &&
    (!query || `${r.title} ${r.division} ${r.pic_name ?? ""}`.toLowerCase().includes(query.toLowerCase())));
  const rows = divisionRows.filter((r) => status === "semua" || r.status === status);
  const counts = STATUS.map((s) => ({ status: s, count: divisionRows.filter((r) => r.status === s).length }));
  const first = new Date(`${month}-01T00:00:00Z`);
  const gridStart = addDays(`${month}-01`, -((first.getUTCDay() + 6) % 7));
  const last = new Date(first); last.setUTCMonth(last.getUTCMonth() + 1); last.setUTCDate(0);
  const end = addDays(last.toISOString().slice(0, 10), 6 - ((last.getUTCDay() + 6) % 7));
  const days: string[] = [];
  for (let d = gridStart; d <= end; d = addDays(d, 1)) days.push(d);
  const monthLabel = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  const shift = (n: number) => { const d = new Date(`${month}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); setMonth(d.toISOString().slice(0, 7)); };
  const planned = rows.filter((r) => r.scheduled_date);

  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-3"><label className="relative"><Search className="absolute left-3 top-2.5 size-4 text-muted" /><input className={clsx(input, "pl-9")} placeholder="Cari judul request" aria-label="Cari request" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <CustomDropdown ariaLabel="Filter divisi" value={division} onChange={(v) => setDivision(v ?? "semua")} options={[{ value: "semua", label: "Semua divisi" }, ...divisions.map((d) => ({ value: d, label: d }))]} clearable={false} triggerClassName="!h-10" />
      <CustomDropdown ariaLabel="Filter status" value={status} onChange={(v) => setStatus(v ?? "semua")} options={[{ value: "semua", label: "Semua status" }, ...STATUS.map((s) => ({ value: s, label: REQUEST_STATUS_LABEL[s] }))]} clearable={false} triggerClassName="!h-10" /></div>
    <div className="grid gap-2 grid-cols-2 sm:grid-cols-5">{counts.map((c) => <div key={c.status} className="card p-3"><div className="text-xs text-muted">{REQUEST_STATUS_LABEL[c.status]}</div><div className="text-2xl font-black mt-1">{c.count}</div></div>)}</div>
    <div className="card overflow-x-auto"><table className="w-full min-w-[650px] text-sm"><thead className="bg-sunken text-left text-xs text-muted"><tr><th className="p-3">Request</th><th className="p-3">Divisi</th><th className="p-3">Jadwal</th><th className="p-3">PIC</th><th className="p-3">Deadline</th><th className="p-3">Progres</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id} className={clsx("border-t border-line", r.id === focusId && "bg-kobalt-soft/50")}><td className="p-3 font-semibold">{r.title}</td><td className="p-3">{r.division}</td><td className="p-3">{r.scheduled_date ? formatDate(r.scheduled_date) : "—"}</td><td className="p-3">{r.pic_name ?? "—"}</td><td className="p-3">{r.requested_deadline ? formatDate(r.requested_deadline) : "—"}</td><td className="p-3"><span className={clsx("rounded-full px-2 py-1 text-xs font-bold", badge[r.status])}>{REQUEST_STATUS_LABEL[r.status]}</span>{r.status === "antrian" && <span className="block text-xs text-muted mt-1">{REVIEW_STATUS_LABEL[r.review_status]}</span>}</td></tr>)}</tbody></table>{!rows.length && <div className="p-8 text-center text-sm text-muted">Belum ada request sesuai filter.</div>}</div>
    <div className="card p-4"><div className="flex flex-wrap items-center gap-2 mb-3"><h2 className="font-black mr-auto">Kalender Request</h2><button className="btn-ghost size-8 p-0" onClick={() => shift(-1)} aria-label="Bulan sebelumnya"><ChevronLeft className="size-4" /></button><strong className="min-w-32 text-center text-xs capitalize">{monthLabel}</strong><button className="btn-ghost size-8 p-0" onClick={() => shift(1)} aria-label="Bulan berikutnya"><ChevronRight className="size-4" /></button><button className="btn-outline h-8 px-2 text-xs" onClick={() => startTransition(() => router.refresh())} disabled={pending}><RefreshCw className={clsx("size-3.5", pending && "animate-spin")} /> Perbarui</button></div>
      <div className="space-y-2 md:hidden">{planned.filter((r) => r.scheduled_date?.startsWith(month)).sort((a,b) => (a.scheduled_date ?? "").localeCompare(b.scheduled_date ?? "")).map((r) => <div key={r.id} className="rounded-lg bg-sunken p-3 text-sm"><div className="font-bold">{r.title}</div><div className="text-xs text-muted mt-1">{formatDate(r.scheduled_date!)} · {r.pic_name ?? "—"} · {r.division}</div></div>)}</div>
      <div className="hidden md:grid grid-cols-7 border border-line rounded-lg overflow-hidden">{DAYS.map((d) => <div key={d} className="bg-sunken p-2 text-xs font-bold text-muted">{d}</div>)}{days.map((d, i) => <div key={d} className={clsx("min-h-24 border-t border-line p-1.5", i % 7 !== 6 && "border-r", !d.startsWith(month) && "bg-sunken/50")}><div className={clsx("text-xs font-bold", d === today ? "text-kobalt" : "text-muted")}>{Number(d.slice(8))}</div>{planned.filter((r) => r.scheduled_date === d).map((r) => <div key={r.id} className={clsx("mt-1 rounded p-1 text-[11px]", badge[r.status])}><div className="font-bold line-clamp-2">{r.title}</div><div className="truncate">{r.pic_name ?? "—"}</div></div>)}</div>)}</div>
      {!planned.some((r) => r.scheduled_date?.startsWith(month)) && <p className="text-sm text-muted mt-3">Belum ada jadwal untuk filter ini pada {monthLabel}.</p>}
    </div>
  </div>;
}
