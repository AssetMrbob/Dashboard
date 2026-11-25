"use client";

import { useState, useEffect } from "react";
import clsx from "clsx";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  ArrowRight,
} from "lucide-react";
import { Dialog } from "@/components/dialog";
import { formatDate, todayWib } from "@/lib/date";
import type { Todo } from "@/lib/types";
import { getArchiveMonthTodosAction } from "@/app/(app)/todo/actions";

type Props = {
  open: boolean;
  onClose: () => void;
  userId: string;
  userName: string;
  currentDate: string;
  onSelectDate: (date: string) => void;
};

const DAYS_HEADER = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export function TodoCalendarArchive({
  open,
  onClose,
  userId,
  userName,
  currentDate,
  onSelectDate,
}: Props) {
  const today = todayWib();
  // State bulan yang sedang dilihat: YYYY-MM
  const [yearMonth, setYearMonth] = useState(() => currentDate.slice(0, 7) || today.slice(0, 7));
  const [selectedDay, setSelectedDay] = useState(() => currentDate || today);
  const [monthTodos, setMonthTodos] = useState<Todo[]>([]);
  const [loading, setLoading] = useState(false);

  // Ambil to-do bulan ini setiap kali yearMonth atau userId berubah
  useEffect(() => {
    if (!open) return;
    let active = true;
    async function load() {
      setLoading(true);
      const res = await getArchiveMonthTodosAction(userId, yearMonth);
      if (active && res.ok) {
        setMonthTodos(res.data);
      }
      if (active) setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [open, userId, yearMonth]);

  // Parsing tahun dan bulan
  const [year, month] = yearMonth.split("-").map(Number);
  const monthDate = new Date(year, month - 1, 1);
  const monthName = monthDate.toLocaleDateString("id-ID", { month: "long", year: "numeric" });

  const prevMonth = () => {
    const d = new Date(year, month - 2, 1);
    setYearMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };

  const nextMonth = () => {
    const d = new Date(year, month, 1);
    setYearMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };

  const jumpToday = () => {
    const t = todayWib();
    setYearMonth(t.slice(0, 7));
    setSelectedDay(t);
  };

  // Buat grid kalender: hari pertama di hari apa (0 = Minggu, 1 = Senin)
  // Konversi ke format Senin = 0, Minggu = 6
  let firstDayIndex = monthDate.getDay() - 1;
  if (firstDayIndex === -1) firstDayIndex = 6;

  const totalDays = new Date(year, month, 0).getDate();

  // Kelompokkan to-do per tanggal
  const todosByDate = monthTodos.reduce<Record<string, Todo[]>>((acc, t) => {
    if (!acc[t.date]) acc[t.date] = [];
    acc[t.date].push(t);
    return acc;
  }, {});

  const selectedDayTodos = todosByDate[selectedDay] ?? [];
  const selectedDoneCount = selectedDayTodos.filter((t) => t.done).length;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Arsip Kalender To-Do"
      variant="center"
      className="!max-w-4xl w-full"
    >
      <div className="p-4 sm:p-6 space-y-5">
        
        {/* Header Modal & Navigasi Bulan */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-line pb-4">
          <div>
            <div className="text-xs font-bold text-kobalt flex items-center gap-1.5">
              <CalendarIcon className="size-3.5" />
              <span>Arsip Pekerjaan: {userName}</span>
            </div>
            <h3 className="text-lg font-black text-main mt-0.5">
              Pilih Tanggal untuk Cek Riwayat To-Do
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={jumpToday}
              className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-line bg-surface hover:bg-sunken text-main cursor-pointer"
            >
              Bulan Ini
            </button>
            <div className="flex items-center rounded-lg border border-line bg-surface p-0.5">
              <button
                type="button"
                onClick={prevMonth}
                className="btn-ghost size-7 p-0 cursor-pointer"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="px-2.5 text-xs font-extrabold text-main min-w-[120px] text-center capitalize">
                {monthName}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                className="btn-ghost size-7 p-0 cursor-pointer"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Konten 2-Kolom: Kalender di Kiri, Rincian To-Do di Kanan */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          
          {/* Kolom Kiri: Grid Kalender Bulan */}
          <div className="lg:col-span-7 bg-sunken/50 p-4 rounded-2xl border border-line space-y-3">
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-extrabold uppercase text-muted tracking-wider pb-1 border-b border-line">
              {DAYS_HEADER.map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {/* Slot kosong sebelum tanggal 1 */}
              {Array.from({ length: firstDayIndex }).map((_, i) => (
                <div key={`empty-${i}`} className="h-14 rounded-xl opacity-0 pointer-events-none" />
              ))}

              {/* Tanggal 1 s.d. akhir bulan */}
              {Array.from({ length: totalDays }).map((_, i) => {
                const dayNum = i + 1;
                const dateStr = `${yearMonth}-${String(dayNum).padStart(2, "0")}`;
                const isSelected = dateStr === selectedDay;
                const isCurrentToday = dateStr === today;
                const dayTasks = todosByDate[dateStr] ?? [];
                const dayCount = dayTasks.length;
                const doneCount = dayTasks.filter((t) => t.done).length;
                const allDone = dayCount > 0 && doneCount === dayCount;

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => setSelectedDay(dateStr)}
                    className={clsx(
                      "h-14 p-1.5 rounded-xl border flex flex-col justify-between text-left transition-all cursor-pointer relative",
                      isSelected
                        ? "border-kobalt bg-kobalt-soft text-kobalt ring-2 ring-kobalt/30 font-black shadow-xs"
                        : "border-line bg-surface hover:bg-sunken text-main hover:border-control/50",
                      isCurrentToday && !isSelected && "border-kobalt/40 bg-kobalt-soft/20"
                    )}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={clsx(
                          "text-xs font-bold leading-none",
                          isCurrentToday && "text-kobalt font-extrabold"
                        )}
                      >
                        {dayNum}
                      </span>
                      {isCurrentToday && (
                        <span className="size-1.5 rounded-full bg-kobalt" title="Hari ini" />
                      )}
                    </div>

                    {dayCount > 0 ? (
                      <div className="flex items-center justify-between w-full mt-1">
                        <span
                          className={clsx(
                            "text-[10px] font-extrabold tabular-nums px-1 rounded",
                            allDone
                              ? "bg-hijau-soft text-hijau"
                              : doneCount > 0
                              ? "bg-kobalt-soft text-kobalt"
                              : "bg-sunken text-muted"
                          )}
                        >
                          {doneCount}/{dayCount}
                        </span>
                        {allDone && <CheckCircle2 className="size-2.5 text-hijau shrink-0" />}
                      </div>
                    ) : (
                      <span className="text-[10px] text-muted opacity-30">—</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-line flex items-center justify-between text-[11px] text-muted">
              <span>{loading ? "Memuat arsip bulan…" : `${monthTodos.length} to-do tercatat di ${monthName}`}</span>
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="size-2 rounded-full bg-hijau inline-block" /> Selesai
                </span>
                <span className="flex items-center gap-1">
                  <span className="size-2 rounded-full bg-kobalt inline-block" /> Berjalan
                </span>
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Rincian To-Do pada Tanggal yang Dipilih */}
          <div className="lg:col-span-5 bg-surface p-4 sm:p-5 rounded-2xl border border-line space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-line pb-3">
              <div>
                <div className="text-[11px] font-bold uppercase text-muted tracking-wider">
                  Daftar Tugas Arsip
                </div>
                <h4 className="text-sm font-extrabold text-main mt-0.5">
                  {formatDate(selectedDay, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                </h4>
              </div>

              {selectedDayTodos.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-sunken text-muted text-xs font-black tabular-nums border border-line">
                  {selectedDoneCount}/{selectedDayTodos.length}
                </span>
              )}
            </div>

            {/* List Tugas */}
            <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
              {selectedDayTodos.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted">
                  <CalendarIcon className="size-8 mx-auto mb-2 opacity-30 text-muted" />
                  <p className="font-semibold text-main">Tidak ada to-do</p>
                  <p className="mt-0.5">Tidak ada daftar tugas tercatat pada tanggal ini.</p>
                </div>
              ) : (
                selectedDayTodos.map((t) => (
                  <div
                    key={t.id}
                    className={clsx(
                      "p-3 rounded-xl border text-xs space-y-1.5 transition-colors",
                      t.done
                        ? "bg-sunken/40 border-line text-muted"
                        : "bg-surface border-line text-main shadow-xs"
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 shrink-0">
                        {t.done ? (
                          <CheckCircle2 className="size-4 text-hijau" />
                        ) : (
                          <span className="size-4 rounded-full border-2 border-control block" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span
                          className={clsx(
                            "font-bold leading-snug block",
                            t.done && "line-through opacity-75"
                          )}
                        >
                          {t.title}
                        </span>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-muted">
                          {t.start_time && (
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Clock className="size-3" />
                              {t.start_time.slice(0, 5)}
                            </span>
                          )}
                          {t.category && (
                            <span className="px-1.5 py-0.5 rounded bg-sunken text-muted font-medium border border-line">
                              {t.category}
                            </span>
                          )}
                          {t.output_type && (
                            <span className="px-1.5 py-0.5 rounded bg-kobalt-soft text-kobalt font-semibold">
                              {t.output_type}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Tombol Aksi: Buka Tanggal ini di Board Utama */}
            <div className="pt-3 border-t border-line">
              <button
                type="button"
                onClick={() => {
                  onSelectDate(selectedDay);
                  onClose();
                }}
                className="btn-primary w-full h-10 text-xs font-bold rounded-xl flex items-center justify-center gap-2"
              >
                <span>Buka Tanggal Ini di Papan To-Do</span>
                <ArrowRight className="size-3.5" />
              </button>
            </div>

          </div>

        </div>

      </div>
    </Dialog>
  );
}
