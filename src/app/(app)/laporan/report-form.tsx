"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Check, Circle, Clock, Send, Pencil } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { DailyReport, Profile, Todo } from "@/lib/types";
import { formatDate, formatLongDate, formatTime, isWeekend, nowWib, REPORT_DEADLINE_MIN } from "@/lib/date";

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
  const [report, setReport] = useState(todayReport);
  const [editing, setEditing] = useState(!todayReport);
  const [notes, setNotes] = useState(todayReport?.notes ?? "");
  const [problems, setProblems] = useState(todayReport?.problems ?? "");
  const [designRef, setDesignRef] = useState(Boolean(todayReport?.extras?.referensi_desain));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const mins = useClock();

  const summary: Summary = todos.map((t) => ({ title: t.title, done: t.done, progress: t.progress, output_type: t.output_type }));
  const extras = showDesignRef ? { referensi_desain: designRef } : {};
  const left = mins === null ? null : REPORT_DEADLINE_MIN - mins;

  async function submit() {
    setSaving(true);
    setError("");
    // Buka tab lebih dulu (sinkron dengan klik) agar tidak diblokir browser HP.
    const win = window.open("", "_blank");
    const payload = { notes, problems, todo_summary: summary, extras };
    const res = report
      ? await supabase.from("daily_reports").update(payload).eq("id", report.id).select().single<DailyReport>()
      : await supabase.from("daily_reports").insert({ user_id: me.id, ...payload }).select().single<DailyReport>();
    setSaving(false);
    if (res.error) {
      win?.close();
      setError("Laporan gagal disimpan. Periksa koneksi lalu coba lagi.");
      return;
    }
    setReport(res.data);
    setEditing(false);
    const url = `https://wa.me/?text=${encodeURIComponent(buildWhatsAppText(me.nickname, today, summary, notes, problems, extras))}`;
    if (win) win.location.href = url; else window.location.href = url;
  }

  function resend() {
    if (!report) return;
    const text = buildWhatsAppText(me.nickname, report.date, report.todo_summary, report.notes, report.problems, report.extras);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  const done = todos.filter((t) => t.done).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Laporan Harian</h1>
          <p className="text-sm text-muted mt-0.5">{formatLongDate(today)}</p>
        </div>
        {!report && left !== null && !isWeekend(today) && (
          <div className={clsx("flex items-center gap-1.5 text-[13px] tabular-nums", left < 0 ? "text-red-600" : left <= 30 ? "text-amber-600" : "text-muted")}>
            <Clock className="size-4" />
            {left < 0 ? `Lewat batas 16.30 (${-left} menit)` : left < 60 ? `${left} menit lagi sampai 16.30` : `Batas 16.30 · ${Math.floor(left / 60)} jam ${left % 60} menit lagi`}
          </div>
        )}
      </div>

      {report && !editing ? (
        <div className="card p-5">
          <div className="flex items-start gap-3">
            <div className="size-9 rounded-full bg-emerald-500/10 text-emerald-600 grid place-items-center shrink-0"><Check className="size-5" /></div>
            <div className="flex-1">
              <div className="font-medium">Laporan terkirim pukul {formatTime(report.submitted_at)}</div>
              <div className={clsx("text-sm", report.on_time ? "text-muted" : "text-red-600")}>{report.on_time ? "Tepat waktu" : "Terlambat (lewat 16.30)"}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-5">
            <button className="btn-primary" onClick={resend}><Send className="size-4" />Buka WhatsApp lagi</button>
            <button className="btn-outline" onClick={() => setEditing(true)}><Pencil className="size-4" />Ubah laporan</button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <section className="card">
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <div className="text-[13px] font-medium">To-do hari ini</div>
              <Link href="/todo" className="text-xs text-muted hover:text-main">Ubah di To-do →</Link>
            </div>
            {todos.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-muted">Belum ada to-do hari ini. <Link href="/todo" className="underline">Tambah dulu</Link>.</p>
            ) : (
              <ul className="px-5 pb-4 space-y-2">
                {todos.map((t) => (
                  <li key={t.id} className="flex items-start gap-2.5 text-sm">
                    {t.done ? <Check className="size-4 mt-0.5 text-emerald-500 shrink-0" strokeWidth={2.5} /> : <Circle className="size-4 mt-0.5 text-zinc-300 dark:text-zinc-600 shrink-0" />}
                    <span className={clsx("flex-1", !t.done && "text-muted")}>{t.title}</span>
                    {!t.done && t.progress > 0 && <span className="text-xs text-muted tabular-nums">{t.progress}%</span>}
                  </li>
                ))}
              </ul>
            )}
            <div className="px-5 py-3 border-t border-line text-xs text-muted">{done} dari {todos.length} selesai</div>
          </section>

          <section className="card p-5 space-y-4">
            <div>
              <label className="label" htmlFor="notes">Catatan</label>
              <textarea id="notes" className="textarea" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Apa yang dikerjakan, progres penting, rencana besok…" />
            </div>
            <div>
              <label className="label" htmlFor="problems">Problem</label>
              <textarea id="problems" className="textarea" rows={2} value={problems} onChange={(e) => setProblems(e.target.value)} placeholder="Kendala yang perlu dibantu (kosongkan jika tidak ada)" />
            </div>
            {showDesignRef && (
              <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                <input type="checkbox" className="size-4 accent-zinc-900 dark:accent-white" checked={designRef} onChange={(e) => setDesignRef(e.target.checked)} />
                Referensi desain hari ini sudah dikirim ke leader
              </label>
            )}
          </section>

          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn-primary h-11 px-5 text-[15px]" onClick={submit} disabled={saving}>
              <Send className="size-4" />{saving ? "Menyimpan…" : report ? "Simpan & buka WhatsApp" : "Kirim laporan"}
            </button>
            {report && <button className="btn-ghost" onClick={() => setEditing(false)}>Batal</button>}
            <span className="text-xs text-muted">Laporan disimpan, lalu WhatsApp terbuka dengan teks siap kirim. Pilih grup report.</span>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <section className="mt-10">
          <h2 className="text-[13px] font-medium text-muted mb-2">Riwayat</h2>
          <ul className="card divide-y divide-[var(--border)]">
            {history.map((r) => {
              const d = r.todo_summary.filter((t) => t.done).length;
              return (
                <li key={r.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="w-28 shrink-0">{formatDate(r.date, { weekday: "short", day: "numeric", month: "short" })}</span>
                  <span className="text-muted flex-1 tabular-nums">{d}/{r.todo_summary.length} to-do</span>
                  <span className="text-xs text-muted tabular-nums">{formatTime(r.submitted_at)}</span>
                  <span className={clsx("chip", !r.on_time && "!bg-red-50 !text-red-700 dark:!bg-red-950/50 dark:!text-red-300")}>{r.on_time ? "Tepat waktu" : "Terlambat"}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
