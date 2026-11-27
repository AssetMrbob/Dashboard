"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { addDays, formatDate } from "@/lib/date";
import { pesanError } from "@/lib/errors";
import { PageHeader } from "@/components/page-header";
import { Dialog } from "@/components/dialog";
import { StatusMessage } from "@/components/status-message";
import { CustomDropdown } from "@/components/custom-dropdown";
import { BrandDatePicker } from "@/components/brand-date-picker";
import { matchesTrackingPeriod, trackingPeriodOptions, type TrackingDateKind } from "@/lib/request-tracking-period";
import type { Profile } from "@/lib/types";
import { REQUEST_STATUS_LABEL, REVIEW_STATUS_LABEL, type MarketingRequest, type RequestStatus, type RequestTracking, type ReviewStatus } from "@/lib/requests";

type Tab = "antrean" | "kalender" | "tracking";
const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const STATUS: RequestStatus[] = ["antrian", "dijadwalkan", "dikerjakan", "revisi", "selesai"];
const badge: Record<RequestStatus, string> = {
  antrian: "bg-sunken text-muted", dijadwalkan: "bg-kobalt-soft text-kobalt",
  dikerjakan: "bg-kunyit-soft text-kunyit-text", revisi: "bg-merah-soft text-merah", selesai: "bg-hijau-soft text-hijau",
};
const input = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-main outline-none focus:border-kobalt";

export function RequestWorkspace({ me, isMarketing, canManage, initialRequestId, today, requests, tracking, members }: {
  me: Profile; isMarketing: boolean; canManage: boolean; initialRequestId: string | null; today: string;
  requests: MarketingRequest[]; tracking: RequestTracking[]; members: Profile[];
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<Tab>(isMarketing ? "antrean" : "tracking");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selectedId, setSelectedId] = useState<string | null>(initialRequestId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [division, setDivision] = useState("semua");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("semua");
  const focused = tracking.find((r) => r.id === initialRequestId);
  const [trackingPeriod, setTrackingPeriod] = useState(focused ? focused.received_on?.slice(0, 7) ?? "semua" : today.slice(0, 7));
  const [trackingDateKind, setTrackingDateKind] = useState<TrackingDateKind>("masuk");
  const [trackingVisibleCount, setTrackingVisibleCount] = useState(25);
  const [dropDate, setDropDate] = useState<string | null>(null);
  const [planPic, setPlanPic] = useState("");
  const [reviewNote, setReviewNote] = useState("");

  const selected = requests.find((r) => r.id === selectedId) ?? null;
  const trackingPeriods = trackingPeriodOptions(tracking, today);
  const divisions = [...new Set(tracking.map((r) => r.division))].sort((a, b) => a.localeCompare(b, "id"));
  const trackingCalendarRows = tracking.filter((r) => (division === "semua" || r.division === division) &&
    (!query || `${r.title} ${r.division} ${r.pic_name ?? ""}`.toLowerCase().includes(query.toLowerCase())));
  const divisionRows = trackingCalendarRows.filter((r) => matchesTrackingPeriod(r, trackingPeriod, trackingDateKind));
  const filtered = divisionRows.filter((r) => statusFilter === "semua" || r.status === statusFilter)
    .sort((a, b) => (trackingDateKind === "selesai" ? b.completed_at ?? b.created_at : b.received_on ?? b.created_at)
      .localeCompare(trackingDateKind === "selesai" ? a.completed_at ?? a.created_at : a.received_on ?? a.created_at));
  const trackingScheduled = trackingCalendarRows.filter((r) => statusFilter === "semua" || r.status === statusFilter);
  const undatedEntered = trackingCalendarRows.filter((r) => !r.received_on).length;
  const undatedCompleted = trackingCalendarRows.filter((r) => r.status === "selesai" && !r.completed_at).length;
  const queue = [...requests].filter((r) => r.status === "antrian").sort((a, b) =>
    (a.requested_deadline ?? "9999").localeCompare(b.requested_deadline ?? "9999") || a.created_at.localeCompare(b.created_at));
  const scheduled = requests.filter((r) => r.scheduled_date);
  const monthLabel = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
  const first = new Date(`${month}-01T00:00:00Z`);
  const startDate = addDays(`${month}-01`, -((first.getUTCDay() + 6) % 7));
  const last = new Date(first); last.setUTCMonth(last.getUTCMonth() + 1); last.setUTCDate(0);
  const endDate = addDays(last.toISOString().slice(0, 10), 6 - ((last.getUTCDay() + 6) % 7));
  const days: string[] = [];
  for (let d = startDate; d <= endDate; d = addDays(d, 1)) days.push(d);
  const shiftMonth = (delta: number) => { const d = new Date(`${month}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + delta); setMonth(d.toISOString().slice(0, 7)); };
  const refresh = () => start(() => router.refresh());
  const person = (id: string | null) => members.find((m) => m.id === id)?.nickname ??
    tracking.find((t) => requests.find((r) => r.id === t.id)?.pic_id === id)?.pic_name ?? "Belum ada PIC";
  const changeTrackingKind = (value: string | null) => {
    const next = value === "selesai" ? "selesai" : "masuk";
    setTrackingDateKind(next); if (next === "selesai") setStatusFilter("selesai"); setTrackingVisibleCount(25);
  };
  const changeTrackingStatus = (value: string | null) => {
    const next = value ?? "semua";
    setStatusFilter(next); if (next !== "selesai") setTrackingDateKind("masuk"); setTrackingVisibleCount(25);
  };

  async function syncLegacy() {
    if (!canManage || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/request-import", { method: "POST" });
      const result = await response.json();
      if (!response.ok) { setError(result.error || "Gagal membaca sheet lama."); return; }
      setNotice(`Sinkronisasi selesai: ${result.imported} request baru, ${result.updated} riwayat diperbarui. Total ${result.total} request, termasuk ${result.completed} selesai.`);
      refresh();
    } catch { setError("Koneksi ke sheet lama gagal."); }
    finally { setBusy(false); }
  }

  async function review(status: ReviewStatus) {
    if (!selected || !canManage || busy) return;
    setBusy(true); setError("");
    const { error: err } = await supabase.from("marketing_requests").update({
      review_status: status, review_note: reviewNote,
      reviewed_by: me.id, reviewed_at: new Date().toISOString(),
    }).eq("id", selected.id);
    setBusy(false);
    if (err) { setError(`Crosscheck gagal disimpan. ${pesanError(err)}`); return; }
    refresh(); setSelectedId(null);
  }

  async function plan(requestId: string, date: string, picId: string) {
    if (!canManage || !date || !picId || busy) return;
    setBusy(true); setError("");
    const { error: err } = await supabase.rpc("plan_marketing_request", { p_request: requestId, p_date: date, p_pic: picId });
    setBusy(false);
    if (err) { setError(`Penjadwalan gagal. ${pesanError(err)}`); return; }
    setDropDate(null); setSelectedId(null); refresh();
  }

  async function setStatus(status: RequestStatus) {
    if (!selected || !canManage || busy) return;
    setBusy(true); setError("");
    const { error: err } = await supabase.from("marketing_requests").update({ status }).eq("id", selected.id);
    setBusy(false);
    if (err) { setError(`Status gagal disimpan. ${pesanError(err)}`); return; }
    refresh(); setSelectedId(null);
  }

  const openRequest = (r: MarketingRequest) => { setSelectedId(r.id); setReviewNote(r.review_note); setPlanPic(r.pic_id ?? ""); setDropDate(r.scheduled_date); };
  const onDrop = (event: React.DragEvent, date: string) => {
    event.preventDefault();
    const id = event.dataTransfer.getData("text/request-id");
    const r = requests.find((x) => x.id === id);
    if (r && canManage) { openRequest(r); setDropDate(date); setTab("kalender"); }
  };

  return <div className="space-y-5">
    <PageHeader title="Request Marketing" eyebrow="Permintaan lintas divisi" subtitle="Crosscheck, jadwalkan pekerjaan, lalu pantau progresnya dari satu tempat."
      action={<div className="flex gap-2"><Link href="/tracking-request" className="btn-outline h-9 px-4 text-xs font-bold">Link tracking publik</Link><Link href="/form-request" className="btn-primary h-9 px-4 text-xs font-bold"><Plus className="size-4" /> Isi Form Request</Link></div>} />
    <StatusMessage message={error} onClose={() => setError("")} />
    {notice && <div role="status" className="rounded-lg bg-hijau-soft px-4 py-3 text-sm text-hijau">{notice}</div>}
    <div className="flex flex-wrap gap-2 border-b border-line pb-3">
      {([...(isMarketing ? ["antrean", "kalender"] as Tab[] : []), "tracking"] as Tab[]).map((value) =>
        <button key={value} onClick={() => setTab(value)} aria-pressed={tab === value}
          className={clsx("rounded-lg px-4 py-2 text-sm font-bold cursor-pointer", tab === value ? "bg-kobalt text-white" : "bg-sunken text-muted hover:text-main")}>{value === "antrean" ? `Antrean (${queue.length})` : value === "kalender" ? "Kalender Request" : "Tracking"}</button>)}
    </div>

    {tab === "antrean" && isMarketing && <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_290px]">
      <div>
        <div className="flex items-center justify-between gap-3 mb-3"><h2 className="font-black text-main">Menunggu penjadwalan</h2>{canManage && <button className="btn-outline h-8 px-3 text-xs font-bold" onClick={syncLegacy} disabled={busy}>{busy ? "Menyinkronkan…" : "Sinkronkan sheet lama"}</button>}</div>
        {queue.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{queue.map((r) =>
          <button key={r.id} draggable={canManage && r.review_status === "disetujui"} onDragStart={(e) => e.dataTransfer.setData("text/request-id", r.id)}
            onClick={() => openRequest(r)} className="card p-4 text-left hover:border-kobalt transition-colors cursor-pointer">
            <div className="flex items-start justify-between gap-2"><span className="text-xs font-bold text-kobalt">{r.division}</span><span className="text-[11px] text-muted">{r.received_on ? formatDate(r.received_on) : "Tanggal belum tercatat"}</span></div>
            <h3 className="font-bold text-main mt-2 line-clamp-2">{r.title}</h3>
            <p className="text-xs text-muted mt-1 line-clamp-2">{r.brief}</p>
            <div className="flex flex-wrap gap-2 mt-3 text-[11px]"><span className="rounded-full bg-sunken px-2 py-1">{REVIEW_STATUS_LABEL[r.review_status]}</span>{r.priority !== "normal" && <span className="rounded-full bg-merah-soft text-merah px-2 py-1">{r.priority === "mendesak" ? "Mendesak" : "Prioritas tinggi"}</span>}{r.requested_deadline && <span className="rounded-full bg-kunyit-soft text-kunyit-text px-2 py-1">Deadline {formatDate(r.requested_deadline)}</span>}</div>
          </button>)}</div> : <div className="card p-8 text-center text-sm text-muted">Antrean kosong.</div>}
      </div>
      <aside className="card p-4 h-fit"><h2 className="font-bold text-main mb-3">Ringkasan request</h2>
        <div className="space-y-2">{STATUS.map((s) => <div key={s} className="flex justify-between text-sm"><span>{REQUEST_STATUS_LABEL[s]}</span><strong>{requests.filter((r) => r.status === s).length}</strong></div>)}</div>
        <button className="btn-outline mt-5 w-full text-xs" onClick={() => setTab("kalender")}><CalendarDays className="size-4" /> Buka kalender</button>
      </aside>
    </div>}

    {tab === "kalender" && isMarketing && <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2"><button className="btn-ghost size-9 p-0" onClick={() => shiftMonth(-1)} aria-label="Bulan sebelumnya"><ChevronLeft className="size-4" /></button><strong className="min-w-36 text-center capitalize">{monthLabel}</strong><button className="btn-ghost size-9 p-0" onClick={() => shiftMonth(1)} aria-label="Bulan berikutnya"><ChevronRight className="size-4" /></button><button className="btn-outline h-8 px-3 text-xs" onClick={() => setMonth(today.slice(0, 7))}>Bulan ini</button></div>
      {canManage && <p className="text-xs text-muted">Tarik kartu yang sudah lolos crosscheck ke tanggal kalender. Pilih PIC untuk menyimpan jadwal.</p>}
      <div className="md:hidden space-y-3">{scheduled.filter((r) => r.scheduled_date?.startsWith(month)).sort((a,b) => (a.scheduled_date ?? "").localeCompare(b.scheduled_date ?? "")).map((r) =>
        <button key={r.id} className="card p-3 w-full text-left" onClick={() => openRequest(r)}><div className="text-xs text-muted">{formatDate(r.scheduled_date!)} · {person(r.pic_id)}</div><div className="font-bold mt-1">{r.title}</div><span className={clsx("text-xs rounded-full px-2 py-0.5 mt-2 inline-block", badge[r.status])}>{REQUEST_STATUS_LABEL[r.status]}</span></button>)}
        {!scheduled.some((r) => r.scheduled_date?.startsWith(month)) && <div className="card p-6 text-sm text-muted">Belum ada request dijadwalkan di bulan ini.</div>}
      </div>
      <div className="hidden md:block card overflow-hidden"><div className="grid grid-cols-7 border-b border-line bg-sunken">{DAYS.map((d) => <div key={d} className="px-2 py-2 text-xs font-bold text-muted">{d}</div>)}</div>
        <div className="grid grid-cols-7">{days.map((d, i) => <div key={d} onDragOver={(e) => { if (canManage) e.preventDefault(); }} onDrop={(e) => onDrop(e, d)}
          className={clsx("min-h-32 border-line p-1.5", i % 7 !== 6 && "border-r", i < days.length - 7 && "border-b", !d.startsWith(month) && "bg-sunken/50")}>
          <div className={clsx("text-xs font-bold mb-1", d === today ? "text-kobalt" : "text-muted")}>{Number(d.slice(8))}</div>
          {scheduled.filter((r) => r.scheduled_date === d).map((r) => <button key={r.id} onClick={() => openRequest(r)} className={clsx("block w-full text-left rounded-md p-1.5 text-[11px] mb-1 cursor-pointer", badge[r.status])}><span className="font-bold line-clamp-2">{r.title}</span><span className="block truncate mt-0.5">{person(r.pic_id)}</span></button>)}
        </div>)}</div></div>
      {canManage && queue.some((r) => r.review_status === "disetujui") && <div className="card p-4"><h3 className="text-sm font-bold mb-2">Siap dijadwalkan</h3><div className="flex flex-wrap gap-2">{queue.filter((r) => r.review_status === "disetujui").map((r) => <button key={r.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/request-id", r.id)} onClick={() => openRequest(r)} className="rounded-lg border border-line px-3 py-2 text-xs font-bold cursor-grab">{r.title}</button>)}</div></div>}
    </div>}

    {tab === "tracking" && <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><label className="relative"><Search className="absolute left-3 top-2.5 size-4 text-muted" /><input className={clsx(input, "pl-9")} placeholder="Cari request" value={query} onChange={(e) => { setQuery(e.target.value); setTrackingVisibleCount(25); }} aria-label="Cari request" /></label>
        <CustomDropdown ariaLabel="Filter divisi" value={division} onChange={(v) => { setDivision(v ?? "semua"); setTrackingVisibleCount(25); }} options={[{ value: "semua", label: "Semua divisi" }, ...divisions.map((d) => ({ value: d, label: d }))]} clearable={false} triggerClassName="!h-10" />
        <CustomDropdown ariaLabel="Filter status" value={statusFilter} onChange={changeTrackingStatus} options={[{ value: "semua", label: "Semua status" }, ...STATUS.map((s) => ({ value: s, label: REQUEST_STATUS_LABEL[s] }))]} clearable={false} triggerClassName="!h-10" />
        <CustomDropdown ariaLabel="Jenis tanggal" value={trackingDateKind} onChange={changeTrackingKind} options={[{ value: "masuk", label: "Tanggal masuk" }, { value: "selesai", label: "Tanggal selesai" }]} clearable={false} triggerClassName="!h-10" />
        <CustomDropdown ariaLabel="Filter bulan" value={trackingPeriod} onChange={(v) => { setTrackingPeriod(v ?? today.slice(0, 7)); setTrackingVisibleCount(25); }} options={trackingPeriods} clearable={false} triggerClassName="!h-10" /></div>
      <p className="text-xs text-muted">{trackingDateKind === "masuk" ? `Menampilkan request berdasarkan tanggal masuk.${undatedEntered ? ` ${undatedEntered} arsip lama tanpa tanggal masuk tersedia di Semua waktu.` : ""}` : `Menampilkan request selesai berdasarkan tanggal selesai.${undatedCompleted ? ` ${undatedCompleted} arsip lama belum punya tanggal selesai; lihat lewat Semua waktu atau Tanggal masuk.` : ""}`} Kalender di bawah tetap mengikuti bulan jadwal.</p>
      <div className="grid gap-2 sm:grid-cols-5">{STATUS.map((s) => <div key={s} className="card p-3"><div className="text-xs text-muted">{REQUEST_STATUS_LABEL[s]}</div><div className="text-2xl font-black">{divisionRows.filter((r) => r.status === s).length}</div></div>)}</div>
      <div className="card overflow-x-auto"><table className="w-full min-w-[760px] text-sm"><thead className="bg-sunken text-left text-xs text-muted"><tr><th className="p-3">Request</th><th className="p-3">Divisi</th><th className="p-3">Masuk</th><th className="p-3">Jadwal</th><th className="p-3">PIC</th><th className="p-3">Deadline</th><th className="p-3">Selesai</th><th className="p-3">Status</th></tr></thead><tbody>{filtered.slice(0, trackingVisibleCount).map((r) => <tr key={r.id} className="border-t border-line"><td className="p-3 font-semibold">{r.title}</td><td className="p-3">{r.division}</td><td className="p-3">{r.received_on ? formatDate(r.received_on) : "Belum tercatat"}</td><td className="p-3">{r.scheduled_date ? formatDate(r.scheduled_date) : "—"}</td><td className="p-3">{r.pic_name ?? "—"}</td><td className="p-3">{r.requested_deadline ? formatDate(r.requested_deadline) : "—"}</td><td className="p-3 text-xs">{r.status === "selesai" ? r.completed_at ? formatDate(r.completed_at) : "Belum tercatat" : "—"}</td><td className="p-3"><span className={clsx("rounded-full px-2 py-1 text-xs font-bold", badge[r.status])}>{REQUEST_STATUS_LABEL[r.status]}</span></td></tr>)}</tbody></table>{!filtered.length && <div className="p-8 text-center text-sm text-muted">Tidak ada request sesuai filter.</div>}{filtered.length > trackingVisibleCount && <div className="border-t border-line p-3 text-center"><button className="btn-outline text-xs" onClick={() => setTrackingVisibleCount((n) => n + 25)}>Tampilkan 25 lagi · {filtered.length - trackingVisibleCount} tersisa</button></div>}</div>
      <div className="card p-4"><div className="flex flex-wrap items-center gap-2 mb-3"><h3 className="font-bold text-sm mr-auto">Kalender yang dijadwalkan Ilham</h3><button className="btn-ghost size-8 p-0" onClick={() => shiftMonth(-1)} aria-label="Bulan sebelumnya"><ChevronLeft className="size-4" /></button><strong className="min-w-32 text-center text-xs capitalize">{monthLabel}</strong><button className="btn-ghost size-8 p-0" onClick={() => shiftMonth(1)} aria-label="Bulan berikutnya"><ChevronRight className="size-4" /></button></div>
        <div className="grid gap-2 md:hidden">{trackingScheduled.filter((r) => r.scheduled_date?.startsWith(month)).sort((a,b) => (a.scheduled_date ?? "").localeCompare(b.scheduled_date ?? "")).map((r) => <div key={r.id} className="rounded-lg bg-sunken p-3 text-sm"><div className="font-bold">{r.title}</div><div className="text-xs text-muted mt-1">{formatDate(r.scheduled_date!)} · {r.pic_name ?? "—"} · {r.division}</div></div>)}</div>
        <div className="hidden md:grid grid-cols-7 border border-line rounded-lg overflow-hidden">{DAYS.map((d) => <div key={d} className="bg-sunken px-2 py-2 text-xs font-bold text-muted">{d}</div>)}{days.map((d, i) => <div key={d} className={clsx("min-h-24 border-t border-line p-1.5", i % 7 !== 6 && "border-r", !d.startsWith(month) && "bg-sunken/50")}><div className={clsx("text-xs font-bold", d === today ? "text-kobalt" : "text-muted")}>{Number(d.slice(8))}</div>{trackingScheduled.filter((r) => r.scheduled_date === d).map((r) => <div key={r.id} className={clsx("mt-1 rounded p-1 text-[11px]", badge[r.status])}><div className="font-bold line-clamp-2">{r.title}</div><div className="truncate">{r.pic_name ?? "—"}</div></div>)}</div>)}</div>
        {!trackingScheduled.some((r) => r.scheduled_date?.startsWith(month)) && <p className="text-sm text-muted mt-3">Belum ada jadwal untuk filter ini pada {monthLabel}.</p>}
      </div>
    </div>}

    <Dialog open={!!selected} onClose={() => setSelectedId(null)} title="Brief Request" className="max-w-xl"><div className="p-5 pt-2 space-y-4 overflow-y-auto" data-dialog-body>{selected && <>
      <div><div className="text-xs font-bold text-kobalt">{selected.division} · {selected.requester_name}</div><h2 className="text-xl font-black mt-1">{selected.title}</h2><div className="text-xs text-muted mt-1">Masuk {selected.received_on ? formatDate(selected.received_on) : "belum tercatat"} · Deadline {selected.requested_deadline ? formatDate(selected.requested_deadline) : "belum ditentukan"}</div><div className="text-xs text-muted mt-1">{selected.requester_email}{selected.requester_phone && ` · ${selected.requester_phone}`}</div></div>
      <div className="grid grid-cols-2 gap-3 text-sm"><div><span className="text-xs text-muted">Jenis / output</span><div>{selected.request_type || "—"} · {selected.deliverable || "—"}</div></div><div><span className="text-xs text-muted">Tujuan</span><div>{selected.purpose || "—"}</div></div><div><span className="text-xs text-muted">Jumlah</span><div>{selected.quantity || "—"}</div></div><div><span className="text-xs text-muted">Prioritas</span><div className="capitalize">{selected.priority}</div></div></div>
      <div><div className="text-xs font-bold text-muted mb-1">Brief lengkap</div><p className="text-sm whitespace-pre-wrap leading-relaxed">{selected.brief}</p></div>
      {selected.reference_url && <a className="text-sm text-kobalt underline break-all" href={selected.reference_url} target="_blank" rel="noopener noreferrer">Buka referensi</a>}
      {selected.reference_file_url && <a className="block text-sm text-kobalt underline break-all" href={selected.reference_file_url} target="_blank" rel="noopener noreferrer">Buka file bahan</a>}
      <div className="rounded-lg bg-sunken p-3 text-sm"><div>{selected.external_source === "sheet_2026" ? "Riwayat sheet lama" : "Crosscheck"}: <strong>{selected.external_source === "sheet_2026" ? "status asli dipertahankan" : REVIEW_STATUS_LABEL[selected.review_status]}</strong></div>{selected.review_note && <p className="text-muted mt-1">{selected.review_note}</p>}<div className="mt-1">Status: <strong>{REQUEST_STATUS_LABEL[selected.status]}</strong></div>{selected.scheduled_date && <div>Jadwal: <strong>{formatDate(selected.scheduled_date)}</strong> · {person(selected.pic_id)}</div>}{selected.legacy_pic_name && !selected.scheduled_date && <div>PIC di sheet: <strong>{selected.legacy_pic_name}</strong></div>}{selected.result_url && <a className="mt-1 block text-kobalt underline break-all" href={selected.result_url} target="_blank" rel="noopener noreferrer">Buka hasil lama</a>}</div>
      {canManage && <>
        {!selected.scheduled_date && selected.status !== "selesai" && <div className="border-t border-line pt-3 space-y-2"><h3 className="font-bold text-sm">Crosscheck leader</h3><textarea className={input} rows={2} placeholder="Catatan untuk pemohon (opsional)" value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} />
          <div className="flex flex-wrap gap-2"><button className="btn-primary text-xs" disabled={busy} onClick={() => review("disetujui")}>Setujui</button><button className="btn-outline text-xs" disabled={busy} onClick={() => review("perlu_info")}>Perlu info</button><button className="btn-outline text-xs" disabled={busy} onClick={() => review("ditolak")}>Tolak</button></div></div>}
        {selected.review_status === "disetujui" && selected.status !== "selesai" && <div className="border-t border-line pt-3 space-y-2"><h3 className="font-bold text-sm">Jadwalkan dan tentukan PIC</h3><div className="grid grid-cols-2 gap-2"><BrandDatePicker ariaLabel="Tanggal jadwal" value={dropDate ?? ""} onChange={setDropDate} inlineMenu /><CustomDropdown ariaLabel="PIC" value={planPic} onChange={(v) => setPlanPic(v ?? "")} options={members.map((m) => ({ value: m.id, label: m.nickname }))} placeholder="Pilih PIC" clearable={false} inlineMenu /></div><button className="btn-primary text-xs" disabled={busy || !dropDate || !planPic} onClick={() => plan(selected.id, dropDate!, planPic)}>Simpan ke kalender dan Target Mingguan</button></div>}
        {selected.scheduled_date && <div className="border-t border-line pt-3"><div className="text-xs font-bold mb-1">Perbarui status</div><CustomDropdown ariaLabel="Perbarui status" value={selected.status} onChange={(v) => { if (v) setStatus(v as RequestStatus); }} disabled={busy} options={[{ value: "dijadwalkan", label: "Dijadwalkan" }, { value: "dikerjakan", label: "Sedang dikerjakan" }, { value: "revisi", label: "Revisi" }, { value: "selesai", label: "Selesai" }]} clearable={false} inlineMenu /></div>}
      </>}
    </>}</div></Dialog>
    {pending && <span className="sr-only" role="status">Memuat ulang data</span>}
  </div>;
}
