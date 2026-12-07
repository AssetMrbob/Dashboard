"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import { Check, Circle, Clock, Send, Pencil, RotateCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { DailyReport, Profile, Todo } from "@/lib/types";
import { formatDate, formatLongDate, formatTime, isWeekend, nowWib, todayWib, REPORT_DEADLINE_MIN } from "@/lib/date";
import { pesanError } from "@/lib/errors";
import { PageHeader } from "@/components/page-header";
import { StatusMessage } from "@/components/status-message";

type Summary = DailyReport["todo_summary"];

export function buildWhatsAppText(name: string, date: string, items: Summary, notes: string, problems: string, extras: Record<string, unknown> = {}) {
  const lines = [`*Laporan Harian — ${name}*`, formatLongDate(date), "", "*To-do*"];
  if (!items.length) lines.push("-");
  for (const t of items) {
    lines.push(`${t.done ? "✅" : "⏳"} ${t.title}${t.output_type ? ` [${t.output_type}]` : ""}${!t.done && t.progress ? ` (${t.progress}%)` : ""}`);
  }
  const done = items.filter((t) => t.done).length;
  lines.push(`Selesai ${done}/${items.length}`);
  if (extras.referensi_desain !== undefined) lines.push("", `Referensi desain ke leader: ${extras.referensi_desain ? "Sudah" : "Belum"}`);
  lines.push("", "*Catatan*", notes.trim() || "-", "", "*Problem*", problems.trim() || "-");
  return lines.join("\n");
}

function useClock() {
  const [mins, setMins] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setMins(nowWib().minutes);
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  return mins;
}

export function ReportForm({ me, today, todos, todayReport, history, showDesignRef }: {
  me: Profile; today: string; todos: Todo[]; todayReport: DailyReport | null; history: DailyReport[]; showDesignRef: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [report, setReport] = useState(todayReport);
  const [editing, setEditing] = useState(!todayReport);
  const [notes, setNotes] = useState(todayReport?.notes ?? "");
  const [problems, setProblems] = useState(todayReport?.problems ?? "");
  const [designRef, setDesignRef] = useState(Boolean(todayReport?.extras?.referensi_desain));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [stale, setStale] = useState(false); // tab dibuka sejak kemarin
  const mins = useClock();

  const extras = showDesignRef ? { referensi_desain: designRef } : {};
  const left = mins === null ? null : REPORT_DEADLINE_MIN - mins;

  async function submit() {
    if (saving) return;
    setError("");
    setInfo("");
    // Tanggal dihitung saat tombol ditekan, bukan saat halaman dibuka (tab bisa terbuka melewati 00.00).
    const now = todayWib();
    if (now !== today) {
      setStale(true);
      setError("Tanggal sudah berganti sejak halaman ini dibuka. Muat ulang untuk melihat to-do hari ini, lalu kirim lagi.");
      return;
    }
    setSaving(true);
    // Buka tab lebih dulu (sinkron dengan klik) agar tidak diblokir browser HP.
    const win = window.open("", "_blank");
    // Tanggal, jam kirim, status tepat waktu, dan snapshot to-do diisi server.
    const payload = { notes, problems, extras };
    const res = report
      ? await supabase.from("daily_reports").update(payload).eq("id", report.id).select().single<DailyReport>()
      : await supabase.from("daily_reports").insert({ user_id: me.id, ...payload }).select().single<DailyReport>();
    if (res.error || !res.data) {
      win?.close();
      if (!report && res.error?.code === "23505") {
        // Sudah ada laporan hari ini (mis. dikirim dari HP): tampilkan yang ada.
        const { data: existing } = await supabase.from("daily_reports").select("*").eq("user_id", me.id).eq("date", now).maybeSingle<DailyReport>();
        setSaving(false);
        if (existing) {
          setReport(existing);
          setNotes(existing.notes);
          setProblems(existing.problems);
          setDesignRef(Boolean(existing.extras?.referensi_desain));
          setEditing(false);
          setInfo("Laporan hari ini sudah terkirim. Pilih \"Ubah laporan\" bila ingin memperbaruinya.");
          return;
        }
      }
      setSaving(false);
      setError(`Laporan gagal disimpan. ${pesanError(res.error)}`);
      return;
    }
    setSaving(false);
    setReport(res.data);
    setEditing(false);
    // Teks WhatsApp memakai snapshot to-do, tanggal, dan isian hasil server (bukan kiriman klien).
    const saved = res.data;
    const url = `https://wa.me/?text=${encodeURIComponent(buildWhatsAppText(me.nickname, saved.date, saved.todo_summary ?? [], saved.notes, saved.problems, saved.extras ?? {}))}`;
    if (win) win.location.href = url; else window.location.href = url;
  }

  function resend() {
    if (!report) return;
    const text = buildWhatsAppText(me.nickname, report.date, report.todo_summary, report.notes, report.problems, report.extras);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  const done = todos.filter((t) => t.done).length;

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="Laporan Harian"
        subtitle={`${formatLongDate(today)} • Rekap hasil kerja harian dan sinkronisasi ke WhatsApp grup tim`}
        eyebrow="Kerja Harian"
        action={
          !report && left !== null && !isWeekend(today) && (
            <div
              className={clsx(
                "flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums shadow-xs",
                left < 0
                  ? "border-merah/30 bg-merah-soft text-merah"
                  : left <= 30
                  ? "border-kunyit/30 bg-kunyit-soft text-kunyit-text"
                  : "border-line bg-sunken text-muted"
              )}
            >
              <Clock className="size-3.5" aria-hidden />
              {left < 0
                ? `Lewat batas 16.30 (${Math.abs(left)} menit)`
                : left < 60
                ? `${left} menit lagi sampai batas 16.30`
                : `Batas 16.30 WIB (${Math.floor(left / 60)}j ${left % 60}m lagi)`}
            </div>
          )
        }
      />

      <StatusMessage message={info} tone="info" onClose={() => setInfo("")} className="mb-4" />

      {report && !editing ? (
        <div className="card p-6 shadow-xs border-hijau/30 bg-gradient-to-br from-hijau-soft/30 via-surface to-surface space-y-4">
          <div className="flex items-start gap-4">
            <div className="size-12 rounded-2xl bg-hijau-soft text-hijau grid place-items-center shrink-0 shadow-xs">
              <Check className="size-6" strokeWidth={2.5} aria-hidden />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base text-main">Laporan Hari Ini Terkirim!</span>
                <span
                  className={clsx(
                    "px-2.5 py-0.5 rounded-full text-xs font-black",
                    report.on_time ? "bg-hijau-soft text-hijau" : "bg-merah-soft text-merah"
                  )}
                >
                  {report.on_time ? "Tepat Waktu" : "Terlambat (Lewat 16.30)"}
                </span>
              </div>
              <div className="text-xs text-muted mt-1">
                Tersimpan pada pukul <strong>{formatTime(report.submitted_at)} WIB</strong>. Anda dapat mengirim ulang ke WhatsApp grup kapan saja.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2 border-t border-[color-mix(in_srgb,var(--border)_60%,transparent)]">
            <button className="btn-primary h-10 px-4 text-xs font-bold" onClick={resend}>
              <Send className="size-4" /> Buka WhatsApp Lagi
            </button>
            <button className="btn-outline h-10 px-4 text-xs font-bold" onClick={() => setEditing(true)}>
              <Pencil className="size-3.5" /> Ubah Catatan Laporan
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Snapshot To-do */}
          <section className="card shadow-xs overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-sunken/40 border-b border-line">
              <div className="text-xs font-extrabold uppercase tracking-wider text-muted">
                Daftar To-do Hari Ini ({done}/{todos.length} Selesai)
              </div>
              <Link href="/todo" className="text-xs font-bold text-kobalt hover:underline">
                Ubah di menu To-do →
              </Link>
            </div>
            {todos.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted text-center">
                Belum ada to-do hari ini. <Link href="/todo" className="font-bold text-kobalt underline">Tambah to-do dulu</Link>.
              </p>
            ) : (
              <ul className="px-5 py-4 space-y-2.5 divide-y divide-[color-mix(in_srgb,var(--border)_40%,transparent)]">
                {todos.map((t) => (
                  <li key={t.id} className="flex items-start gap-2.5 pt-2 text-sm">
                    {t.done ? (
                      <Check className="size-4 mt-0.5 text-hijau shrink-0" strokeWidth={3} aria-label="Selesai" />
                    ) : (
                      <Circle className="size-4 mt-0.5 text-muted shrink-0" aria-label="Belum selesai" />
                    )}
                    <span className={clsx("flex-1 text-xs sm:text-sm leading-snug", !t.done ? "text-muted" : "font-medium text-main")}>
                      {t.title}
                    </span>
                    {!t.done && t.progress > 0 && (
                      <span className="text-xs font-bold text-kobalt tabular-nums">{t.progress}%</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="px-5 py-2.5 bg-sunken/30 border-t border-line text-xs font-semibold text-muted tabular-nums">
              {done} dari {todos.length} to-do tuntas hari ini
            </div>
          </section>

          {/* Form Isian Catatan & Problem */}
          <section className="card p-5 sm:p-6 shadow-xs space-y-4">
            <div>
              <label className="label" htmlFor="notes">Catatan & Rencana Besok</label>
              <textarea
                id="notes"
                className="textarea text-xs sm:text-sm"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Rincian hasil pekerjaan hari ini, capaian penting, atau rencana lanjutan besok…"
              />
            </div>
            <div>
              <label className="label" htmlFor="problems">Problem & Kendala (Jika Ada)</label>
              <textarea
                id="problems"
                className="textarea text-xs sm:text-sm"
                rows={2}
                value={problems}
                onChange={(e) => setProblems(e.target.value)}
                placeholder="Kendala yang dihadapi atau butuh bantuan rekan/leader (kosongkan jika tidak ada)"
              />
            </div>
            {showDesignRef && (
              <label className="flex items-center gap-2.5 text-xs font-semibold cursor-pointer select-none p-3 rounded-xl bg-sunken border border-line">
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--color-kobalt)]"
                  checked={designRef}
                  onChange={(e) => setDesignRef(e.target.checked)}
                />
                Referensi desain hari ini sudah dikirim ke Leader
              </label>
            )}
          </section>

          <StatusMessage message={error} onClose={() => setError("")} />
          {stale && (
            <button className="btn-outline text-xs h-9" onClick={() => router.refresh()}>
              <RotateCw className="size-4" /> Muat Ulang Halaman
            </button>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button className="btn-primary h-11 px-5 text-sm font-bold shadow-xs" onClick={submit} disabled={saving || stale}>
              <Send className="size-4" /> {saving ? "Menyimpan…" : report ? "Simpan & Buka WhatsApp" : "Kirim Laporan & Buka WhatsApp"}
            </button>
            {report && (
              <button className="btn-ghost text-xs" onClick={() => setEditing(false)}>
                Batal
              </button>
            )}
            <span className="text-xs text-muted flex-1 min-w-[200px]">
              Laporan akan disimpan ke sistem dan otomatis membuka WhatsApp dengan format pesan siap kirim ke grup.
            </span>
          </div>
        </div>
      )}

      {/* Riwayat Laporan Sebelumnya */}
      {history.length > 0 && (
        <section className="mt-10 space-y-3">
          <div className="flex items-center justify-between pb-1">
            <h2 className="text-sm font-extrabold text-main">Riwayat Laporan Terakhir</h2>
            <span className="text-xs text-muted font-medium">{history.length} laporan tercatat</span>
          </div>
          <ul className="card divide-y divide-line overflow-hidden shadow-xs">
            {history.map((r) => {
              const d = r.todo_summary.filter((t) => t.done).length;
              return (
                <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-sunken/40 transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-bold text-main w-32 shrink-0">
                      {formatDate(r.date, { weekday: "short", day: "numeric", month: "short" })}
                    </span>
                    <span className="text-muted tabular-nums font-semibold">
                      {d}/{r.todo_summary.length} to-do tuntas
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-muted tabular-nums font-medium hidden sm:inline">
                      {formatTime(r.submitted_at)} WIB
                    </span>
                    <span
                      className={clsx(
                        "px-2 py-0.5 rounded-full text-[11px] font-black",
                        r.on_time ? "bg-hijau-soft text-hijau" : "bg-merah-soft text-merah"
                      )}
                    >
                      {r.on_time ? "Tepat Waktu" : "Terlambat"}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
