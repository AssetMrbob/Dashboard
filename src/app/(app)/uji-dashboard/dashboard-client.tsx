"use client";

import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowUpRight,
  TrendingUp,
  Layers,
  Calendar,
  Check,
  FileCode2,
  LayoutDashboard,
  ShieldAlert,
  Users,
  Eye,
  Info,
  Maximize2,
  Sparkles,
} from "lucide-react";
import type { MemberStat, Activity, DayPoint } from "@/lib/dashboard";
import { formatTime, formatDate, formatLongDate, nowWib, REPORT_DEADLINE_MIN } from "@/lib/date";
import { Avatar, Pill } from "@/components/avatar";
import { TrendChart } from "@/components/charts";
import { TeamTable } from "../team-table";
import { TaskDasherView } from "@/components/task-dasher-view";

type Props = {
  profile: { id: string; nickname: string; full_name: string; role: string; avatar_url: string | null };
  isAdmin: boolean;
  today: string;
  period: { id: string; start_date: string; end_date: string } | null;
  elapsedDays: number;
  totalWorkdays: number;
  stats: MemberStat[];
  pendingCount: number;
  trend: DayPoint[];
  activity: Activity[];
  names: [string, { nickname: string; avatar: string | null }][];
};

export function AntiSlopDashboardClient({
  profile,
  isAdmin,
  today,
  period,
  elapsedDays,
  totalWorkdays,
  stats,
  pendingCount,
  trend,
  activity,
  names,
}: Props) {
  const [activeTab, setActiveTab] = useState<"taskdasher" | "dashboard" | "breakdown">("taskdasher");

  const namesMap = new Map(names);

  // Perhitungan Data Operasional Riil
  const totalMembers = stats.length;
  const sentReports = stats.filter((s) => s.todayReport);
  const sentOnTime = stats.filter((s) => s.todayReport?.on_time).length;
  const sentLate = stats.filter((s) => s.todayReport && !s.todayReport.on_time).length;
  const unsubmitted = stats.filter((s) => !s.todayReport);

  const doneToday = stats.reduce((acc, s) => acc + s.todayDone, 0);
  const totalToday = stats.reduce((acc, s) => acc + s.todayTotal, 0);
  const totalOutputs = stats.reduce((acc, s) => acc + s.outputs, 0);
  const totalApproved = stats.reduce((acc, s) => acc + s.approved, 0);
  const avgDiscipline = totalMembers
    ? Math.round(stats.reduce((acc, s) => acc + s.discipline, 0) / totalMembers)
    : 0;

  // Hitung sisa waktu batas laporan 16.30 WIB
  const { minutes: currentMinutes } = nowWib();
  const diffMinutes = REPORT_DEADLINE_MIN - currentMinutes;
  const isPastDeadline = diffMinutes <= 0;
  const hoursLeft = Math.floor(Math.abs(diffMinutes) / 60);
  const minsLeft = Math.abs(diffMinutes) % 60;

  return (
    <div className="space-y-6 w-full pb-16">
      
      {/* 1. Header Kontrol & Pengantar Lab */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 rounded-2xl border border-line bg-surface">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-[#2979ff]/10 text-[#2979ff] mb-2">
            <Sparkles className="size-3.5" />
            <span>Playful Soft-Bento Style (Task Dasher)</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-main">
            Uji Coba Dashboard Kreatif (Style Task Dasher)
          </h1>
          <p className="text-sm text-muted mt-1 max-w-3xl leading-relaxed">
            Sesuai referensi <strong>task-dasher.webflow.io</strong>: visual dashboard ceria, penuh warna, bento grid dinamis, dan 3 gauge melingkar yang diadaptasi khusus untuk operasional produksi tim kreatif Mr. Bob Kampung Inggris.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/preview-dashboard"
            target="_blank"
            className="btn-primary text-xs font-bold flex items-center gap-1.5 px-4 h-10 shadow-sm shadow-blue-500/20"
          >
            <Maximize2 className="size-4" />
            <span>Buka Layar Penuh</span>
          </Link>
          <Link
            href="/"
            className="px-4 h-10 rounded-xl border border-line bg-surface hover:bg-sunken text-main text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            ← Dashboard Asli
          </Link>
        </div>
      </div>

      {/* 2. Switcher Tab: Tampilan vs Bedah Analisis */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("taskdasher")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === "taskdasher"
                ? "bg-[#2979ff] text-white shadow-sm shadow-blue-500/25 ring-2 ring-blue-400/20"
                : "bg-surface hover:bg-sunken text-muted hover:text-main border border-line"
            }`}
          >
            <Layers className="size-4" />
            <span>Task Dasher (Fun & Colorful)</span>
            <span className="rounded-full bg-blue-100 px-1.5 py-0.2 text-[10px] font-black text-blue-700">
              NEW
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("dashboard")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 ${
              activeTab === "dashboard"
                ? "bg-kobalt text-white dark:text-black shadow-xs"
                : "bg-surface hover:bg-sunken text-muted hover:text-main border border-line"
            }`}
          >
            <LayoutDashboard className="size-4" />
            <span>Dashboard Operasional Standar</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("breakdown")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 ${
              activeTab === "breakdown"
                ? "bg-kobalt text-white dark:text-black shadow-xs"
                : "bg-surface hover:bg-sunken text-muted hover:text-main border border-line"
            }`}
          >
            <FileCode2 className="size-4" />
            <span>Bedah Perbedaan (Sebelum vs Sesudah)</span>
          </button>
        </div>

        <Link
          href="/preview-dashboard"
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
        >
          <span>Buka Layar Penuh (Preview)</span>
          <ArrowUpRight className="size-3.5" />
        </Link>
      </div>

      {/* ===================================================================== */}
      {/* TAB 0: TAMPILAN STYLE TASK DASHER                                     */}
      {/* ===================================================================== */}
      {activeTab === "taskdasher" && (
        <div className="rounded-3xl overflow-hidden border border-slate-200/80 shadow-xs">
          <TaskDasherView isStandalone={false} />
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: TAMPILAN DASHBOARD ANTI-SLOP                                   */}
      {/* ===================================================================== */}
      {activeTab === "dashboard" && (
        <div className="space-y-6">
          
          {/* Masthead Eksekutif: Keputusan Operasional Hari Ini */}
          <div className="p-6 rounded-2xl border border-line bg-surface shadow-xs">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 border-b border-line pb-5">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-muted">
                  Mr. Bob Kampung Inggris • Pare, Kediri
                </div>
                <h2 className="text-2xl font-black tracking-tight text-main mt-1">
                  Creative Marketing Operational Center
                </h2>
                <p className="text-xs text-muted font-medium mt-1">
                  {formatLongDate(today)} • Periode Kerja: {period ? `${period.start_date} s.d. ${period.end_date} (Hari ke-${elapsedDays} dari ${totalWorkdays})` : "Aktif"}
                </p>
              </div>

              {/* Status Validasi Mendesak (Bila ada to-do menunggu ACC) */}
              <div className="flex flex-wrap items-center gap-3">
                {pendingCount > 0 ? (
                  <div className="p-3 rounded-xl border border-kunyit/40 bg-kunyit-soft text-kunyit-text flex items-center gap-3">
                    <AlertTriangle className="size-5 shrink-0" />
                    <div>
                      <div className="text-xs font-extrabold">{pendingCount} To-do Menunggu ACC</div>
                      <div className="text-[11px] opacity-90">Memerlukan validasi pimpinan hari ini</div>
                    </div>
                    <Link
                      href="/todo"
                      className="ml-2 px-3 py-1.5 rounded-lg bg-surface text-main text-xs font-extrabold border border-line hover:bg-sunken"
                    >
                      Periksa
                    </Link>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl border border-line bg-sunken text-muted flex items-center gap-2.5 text-xs font-semibold">
                    <CheckCircle2 className="size-4 text-hijau shrink-0" />
                    <span>Semua pengajuan to-do telah divalidasi</span>
                  </div>
                )}
              </div>
            </div>

            {/* 3 Indikator Utama Berpijak Riil (Bukan 5 kotak warna-warni pelangi) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-5">
              
              {/* 1. Kepatuhan Laporan Hari Ini */}
              <div className="p-4 rounded-xl border border-line bg-sunken/60 flex flex-col justify-between space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-main">Laporan Harian Anggota</span>
                  <span className="text-[11px] font-bold text-muted">Batas 16.30 WIB</span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-main tabular-nums">
                    {sentReports.length}
                    <span className="text-sm font-bold text-muted">/{totalMembers}</span>
                  </span>
                  <span className="text-xs font-bold text-muted">anggota lapor</span>
                </div>
                <div className="text-[11px] text-muted flex items-center gap-1.5">
                  <Clock className="size-3.5 text-kobalt" />
                  <span>
                    {isPastDeadline
                      ? `Sudah lewat ${hoursLeft}j ${minsLeft}m (terlambat)`
                      : `${hoursLeft} jam ${minsLeft} menit tersisa`}
                  </span>
                </div>
              </div>

              {/* 2. Tugas To-do Hari Ini */}
              <div className="p-4 rounded-xl border border-line bg-sunken/60 flex flex-col justify-between space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-main">Progres To-do Hari Ini</span>
                  <span className="text-[11px] font-bold text-muted">
                    {totalToday ? Math.round((doneToday / totalToday) * 100) : 0}% tuntas
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-main tabular-nums">
                    {doneToday}
                    <span className="text-sm font-bold text-muted">/{totalToday}</span>
                  </span>
                  <span className="text-xs font-bold text-muted">pekerjaan selesai</span>
                </div>
                <div className="text-[11px] text-muted flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 text-hijau" />
                  <span>Tugas belum selesai dialihkan otomatis ke besok</span>
                </div>
              </div>

              {/* 3. Output & Kedisiplinan Periode */}
              <div className="p-4 rounded-xl border border-line bg-sunken/60 flex flex-col justify-between space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-main">Output & Disiplin Periode</span>
                  <span className="text-[11px] font-bold text-muted">Rata-rata tim</span>
                </div>
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-black text-main tabular-nums">
                    {totalOutputs}
                    <span className="text-xs font-bold text-muted ml-1">output</span>
                  </span>
                  <span className="text-muted">•</span>
                  <span className="text-xl font-black text-hijau tabular-nums">
                    {avgDiscipline}% <span className="text-xs font-bold text-muted">disiplin</span>
                  </span>
                </div>
                <div className="text-[11px] text-muted flex items-center gap-1.5">
                  <Check className="size-3.5 text-kobalt" />
                  <span>{totalApproved} karya telah resmi di-ACC pimpinan</span>
                </div>
              </div>

            </div>
          </div>

          {/* 3. Status Anggota Hari Ini (Roster Langsung Scannable) */}
          <div className="p-6 rounded-2xl border border-line bg-surface shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-line pb-4">
              <div>
                <h3 className="text-base font-extrabold text-main">
                  Status Anggota Hari Ini ({today})
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Pantau langsung anggota yang sudah mengirim laporan harian dan to-do yang sedang berjalan.
                </p>
              </div>
              <div className="text-xs font-bold text-muted">
                {unsubmitted.length === 0 ? (
                  <span className="text-hijau flex items-center gap-1">
                    <CheckCircle2 className="size-3.5" /> Seluruh anggota telah lapor
                  </span>
                ) : (
                  <span className="text-kunyit-text">
                    {unsubmitted.length} anggota belum mengirim laporan
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
              {stats.map((s) => {
                const rep = s.todayReport;
                return (
                  <div
                    key={s.id}
                    className="p-3.5 rounded-xl border border-line bg-sunken/40 flex flex-col justify-between space-y-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <Avatar name={s.nickname} url={s.avatar} size={36} dim={!rep} />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-main truncate">{s.nickname}</div>
                        <div className="text-[11px] text-muted truncate">{s.job || "Anggota Tim"}</div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-line text-[11px] flex items-center justify-between">
                      <span className="text-muted">To-do: <strong className="text-main">{s.todayDone}/{s.todayTotal}</strong></span>
                      {rep ? (
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          rep.on_time ? "bg-hijau-soft text-hijau" : "bg-kunyit-soft text-kunyit-text"
                        }`}>
                          {rep.on_time ? "Tepat Waktu" : "Terlambat"}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-sunken text-muted border border-line">
                          Belum lapor
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4. Ritme Beban Harian & Log Karya Terbaru */}
          <div className="grid gap-6 xl:grid-cols-12">
            
            {/* Kiri: Grafik Ritme Kerja Tanpa Ornamen AI */}
            <div className="xl:col-span-8 p-6 rounded-2xl border border-line bg-surface shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <div>
                  <h3 className="text-base font-extrabold text-main">
                    Ritme Kerja Periode Berjalan
                  </h3>
                  <p className="text-xs text-muted mt-0.5">
                    Jumlah to-do tuntas dan pengiriman laporan harian per tanggal kerja.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted font-semibold">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-kobalt inline-block" />
                    <span>To-do Selesai</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-hijau inline-block" />
                    <span>Laporan</span>
                  </span>
                </div>
              </div>

              <div className="pt-2">
                <TrendChart points={trend} today={today} />
              </div>
            </div>

            {/* Kanan: Feed Aktivitas Tim */}
            <div className="xl:col-span-4 p-6 rounded-2xl border border-line bg-surface shadow-xs space-y-4">
              <div className="border-b border-line pb-4">
                <h3 className="text-base font-extrabold text-main">
                  Aktivitas Terbaru Tim
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Catatan penyelesaian tugas & laporan harian.
                </p>
              </div>

              <div className="max-h-[360px] overflow-y-auto pr-1 space-y-3">
                {activity.length === 0 ? (
                  <div className="text-xs text-muted py-8 text-center">
                    Belum ada aktivitas tercatat hari ini.
                  </div>
                ) : (
                  activity.slice(0, 8).map((a, idx) => {
                    const who = namesMap.get(a.user_id);
                    return (
                      <div
                        key={`${a.user_id}-${a.at}-${idx}`}
                        className="p-3 rounded-xl border border-line bg-sunken/50 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-main">{who?.nickname ?? "Anggota"}</span>
                          <span className="text-[10px] text-muted">{formatTime(a.at)} WIB</span>
                        </div>
                        <div className="text-muted leading-snug">
                          {a.kind === "laporan" ? (
                            <span>Telah mengirimkan <strong className="text-main">Laporan Harian</strong></span>
                          ) : (
                            <span>Menyelesaikan: <strong className="text-main">{a.title}</strong></span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

          </div>

          {/* 5. Tabel Kontribusi & Produktivitas Anggota */}
          <div className="p-6 rounded-2xl border border-line bg-surface shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-line pb-4">
              <div>
                <h3 className="text-base font-extrabold text-main">
                  Tabel Rincian Kinerja Anggota
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Data capaian tugas, rekam jejak laporan, dan skor kontribusi tim.
                </p>
              </div>
            </div>

            <TeamTable rows={stats} elapsed={elapsedDays} showTeam={isAdmin} />
          </div>

        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: BEDAH PERBEDAAN (SEBELUM VS SESUDAH)                            */}
      {/* ===================================================================== */}
      {activeTab === "breakdown" && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl border border-line bg-surface space-y-2">
            <h2 className="text-lg font-black text-main">
              Bedah Desain: Mengapa Dashboard Asli Dikategorikan &quot;AI Slop&quot;?
            </h2>
            <p className="text-xs text-muted leading-relaxed">
              Berdasarkan pedoman repositori <a href="https://github.com/miqdadbadjuber/anti-slop" target="_blank" rel="noreferrer" className="text-kobalt font-bold underline">miqdadbadjuber/anti-slop</a>, hampir semua model AI (Claude, GPT, Gemini) secara bawaan menghasilkan dashboard yang memiliki pola <strong>&quot;SaaS Bento Box Template&quot;</strong> yang seragam dan tidak mempertimbangkan keputusan nyata pengguna.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            
            {/* Sebelum */}
            <div className="p-6 rounded-2xl border border-merah/25 bg-merah-soft/20 space-y-4">
              <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-merah text-white">
                Dashboard Saat Ini (Sebelum Anti-Slop)
              </span>
              <h3 className="text-base font-bold text-main">
                Ciri Khas Template AI Slop yang Ditemukan:
              </h3>
              <ul className="space-y-3 text-xs text-muted leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-merah font-bold shrink-0">1.</span>
                  <span>
                    <strong className="text-main">5 Kotak Metrik Pelangi (Rainbow Accents):</strong> Terdapat baris stat tile dengan aksen warna acak: kobalt, hijau, kobalt lagi, ungu (dengan ikon Sparkles), dan kuning. Ini melanggar aturan <strong>R-01 & R-29</strong> (maksimal 2–3 warna inti tanpa gradasi acak).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-merah font-bold shrink-0">2.</span>
                  <span>
                    <strong className="text-main">Donut Chart Raksasa Tanpa Fungsi Utama:</strong> Menggunakan Donut Chart besar hanya untuk menampilkan angka laporan &quot;0/9&quot;, menghabiskan banyak ruang layar tanpa memberikan informasi yang dapat ditindaklanjuti.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-merah font-bold shrink-0">3.</span>
                  <span>
                    <strong className="text-main">Pola Bento Box AI (R-05 & C-3):</strong> Tata letak berupa kumpulan kotak berulang-ulang yang dipaksakan mengisi ruang kosong (bahkan di kode ada komentar: <em>&quot;2 Kartu Metrik Ringkas Pengisi Ruang agar Tidak Ada Ruang Kosong&quot;</em>).
                  </span>
                </li>
              </ul>
            </div>

            {/* Sesudah */}
            <div className="p-6 rounded-2xl border border-hijau/30 bg-hijau-soft/25 space-y-4">
              <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-hijau text-white">
                Dashboard Anti-Slop (Sesudah Redesign)
              </span>
              <h3 className="text-base font-bold text-main">
                Kaidah Craftsmanship yang Diterapkan:
              </h3>
              <ul className="space-y-3 text-xs text-muted leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-hijau font-bold shrink-0">1.</span>
                  <span>
                    <strong className="text-main">Decision-First Layout (C-3):</strong> Layout disusun berdasarkan apa yang harus diputuskan oleh SPV (Bayu) / Leader saat membuka dashboard: Apakah ada to-do yang butuh ACC? Siapa yang belum lapor sebelum 16.30?
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-hijau font-bold shrink-0">2.</span>
                  <span>
                    <strong className="text-main">Roster Anggota Langsung Scannable:</strong> Setiap anggota tim langsung terlihat progres to-do dan status laporannya tanpa harus mengklik atau melihat animasi berputar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-hijau font-bold shrink-0">3.</span>
                  <span>
                    <strong className="text-main">Disiplin Warna (R-29):</strong> Menghapus aksen ungu dan ikon sparkles. Hanya memakai warna brand Kobalt dan status semantik (Hijau untuk aman, Kunyit untuk peringatan).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-hijau font-bold shrink-0">4.</span>
                  <span>
                    <strong className="text-main">Layar Penuh Sejati:</strong> Menghilangkan kotak-kotak kaku yang membatasi lebar layar, sehingga data terbentang lega dan nyaman dibaca di monitor desktop.
                  </span>
                </li>
              </ul>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
