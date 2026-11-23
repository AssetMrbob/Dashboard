import clsx from "clsx";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DailyReport, Profile } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";
import { formatLongDate, formatTime, todayWib, addDays, isWeekend } from "@/lib/date";

/**
 * Rekap laporan harian semua anggota untuk Super admin (HANYA LIHAT).
 * Super admin tidak wajib lapor (fills_daily=false), jadi tidak ada formulir kirim di sini:
 * ia tidak ikut hitungan disiplin tim.
 */
export async function RekapLaporanAdmin({ supabase }: { supabase: SupabaseClient }) {
  const today = todayWib();
  const from = addDays(today, -13);
  const [members, repRes] = await Promise.all([
    visibleMembers(supabase),
    supabase.from("daily_reports").select("*").gte("date", from).lte("date", today)
      .order("date", { ascending: false }).order("submitted_at", { ascending: false }).returns<DailyReport[]>(),
  ]);
  cekError(repRes.error, "rekap laporan");
  const reports = repRes.data ?? [];
  const byId = new Map<string, Profile>(members.map((m) => [m.id, m]));

  const dates: string[] = [];
  for (let d = today; d >= from; d = addDays(d, -1)) if (!isWeekend(d)) dates.push(d);

  return (
    <>
      <PageHeader title="Laporan Tim" subtitle="Rekap 14 hari terakhir. Hanya lihat: Super admin tidak mengisi laporan." />
      <div className="space-y-4">
        {dates.map((date) => {
          const list = reports.filter((r) => r.date === date);
          const sudah = new Set(list.map((r) => r.user_id));
          const belum = members.filter((m) => !sudah.has(m.id));
          return (
            <section key={date} className="card p-4" aria-labelledby={`h-${date}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id={`h-${date}`} className="text-sm font-bold">{formatLongDate(date)}{date === today && " (hari ini)"}</h2>
                <p className="text-sm text-muted">{list.length} dari {members.length} sudah lapor</p>
              </div>
              {list.length > 0 && (
                <ul className="mt-3 divide-y divide-line">
                  {list.map((r) => {
                    const p = byId.get(r.user_id);
                    const selesai = r.todo_summary.filter((t) => t.done).length;
                    return (
                      <li key={r.id} className="py-2.5">
                        <details>
                          <summary className="cursor-pointer flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                            <span className="font-semibold">{p?.nickname ?? "Anggota"}</span>
                            <span className={clsx("text-xs font-semibold", r.on_time ? "text-hijau" : "text-kunyit-text")}>
                              {r.on_time ? "Tepat waktu" : "Lewat 16.30"} · {formatTime(r.submitted_at)}
                            </span>
                            <span className="text-muted">{selesai} dari {r.todo_summary.length} to-do selesai</span>
                          </summary>
                          <div className="mt-2 space-y-2 text-sm pl-1">
                            <p><span className="text-muted">Catatan: </span>{r.notes || "Tidak ada"}</p>
                            <p><span className="text-muted">Problem: </span>{r.problems || "Tidak ada"}</p>
                          </div>
                        </details>
                      </li>
                    );
                  })}
                </ul>
              )}
              {belum.length > 0 && (
                <p className="mt-3 text-sm text-muted">Belum lapor: {belum.map((m) => m.nickname).join(", ")}</p>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
