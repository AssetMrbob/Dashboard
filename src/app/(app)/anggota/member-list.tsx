"use client";

import { useActionState, useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import clsx from "clsx";
import {
  Plus,
  KeyRound,
  Power,
  Trash2,
  Pencil,
  Search,
  Users,
  Shield,
  UserCheck,
  LayoutGrid,
  Table2,
  Check,
  Circle,
  AlertCircle,
} from "lucide-react";
import Link from "next/link";
import type { Profile, Team } from "@/lib/types";
import type { MemberStat } from "@/lib/dashboard";
import { formatTime } from "@/lib/date";
import { Avatar } from "@/components/avatar";
import { PageHeader } from "@/components/page-header";
import { Dialog } from "@/components/dialog";
import { ActionMenu } from "@/components/action-menu";
import { StatusMessage } from "@/components/status-message";
import { CustomDropdown } from "@/components/custom-dropdown";
import { saveMember, resetPassword, setActive, deleteMember } from "./actions";

const ROLE = { super_admin: "Super Admin", leader: "Leader", member: "Member" } as const;

export function MemberList({
  me,
  members,
  teams,
  kpiScores = {},
  stats = [],
}: {
  me: Profile;
  members: Profile[];
  teams: Team[];
  kpiScores?: Record<string, number>;
  stats?: MemberStat[];
}) {
  const isAdmin = me.role === "super_admin";
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<Profile | "new" | null>(null);
  const [notice, setNotice] = useState<{ text: string; ok: boolean }>({ text: "", ok: true });
  const [pending, start] = useTransition();
  const [search, setSearch] = useState("");
  const [teamFilter, setTeamFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid"); // Default ke Card Grid!

  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "Semua";

  function run(fn: () => Promise<{ ok: boolean; message: string }>, ok?: (m: string) => string) {
    start(async () => {
      try {
        const r = await fn();
        setNotice({
          ok: r.ok,
          text: r.ok ? (ok ? ok(r.message) : r.message) : `Gagal: ${r.message}`,
        });
      } catch {
        setNotice({ ok: false, text: "Gagal: koneksi terputus. Silakan coba lagi." });
      }
    });
  }

  const actionsFor = (m: Profile) => {
    const self = m.id === me.id;
    return {
      edit: () => setEditing(m),
      reset: () =>
        confirm(`Reset password ${m.nickname}?`) &&
        run(
          () => resetPassword(m.id),
          (p) => `Password baru ${m.nickname}: ${p} (sampaikan langsung kepada yang bersangkutan, tidak dikirim email)`
        ),
      toggle: self ? null : () => run(() => setActive(m.id, !m.active)),
      remove: self
        ? null
        : () =>
            confirm(
              `Hapus akun ${m.nickname} beserta seluruh datanya? Tindakan ini permanen. Pertimbangkan opsi "Nonaktifkan".`
            ) && run(() => deleteMember(m.id)),
    };
  };

  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      const matchTeam =
        teamFilter === "all" ||
        (teamFilter === "none" ? !m.team_id : teams.find((t) => t.id === m.team_id)?.slug === teamFilter);
      const matchSearch =
        !search.trim() ||
        m.nickname.toLowerCase().includes(search.toLowerCase()) ||
        m.full_name.toLowerCase().includes(search.toLowerCase()) ||
        m.email.toLowerCase().includes(search.toLowerCase()) ||
        m.job_title.toLowerCase().includes(search.toLowerCase());
      return matchTeam && matchSearch;
    });
  }, [members, teamFilter, search, teams]);

  const activeCount = members.filter((m) => m.active).length;
  const dailyCount = members.filter((m) => m.fills_daily && m.active).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daftar Anggota Tim"
        subtitle={
          isAdmin
            ? "Kelola akun pengguna, tim kerja, peran akses (role), reset password, atau aktivasi anggota."
            : "Daftar rekan kerja dalam tim Creative Marketing Mr. Bob."
        }
        eyebrow="Manajemen Tim & Pengguna"
        action={
          isAdmin && (
            <button className="btn-primary" onClick={() => setEditing("new")}>
              <Plus className="size-4" /> Tambah Akun
            </button>
          )
        }
      />

      <StatusMessage
        message={notice.text}
        tone={notice.ok ? "info" : "error"}
        onClose={() => setNotice({ text: "", ok: true })}
        className="mb-4 select-all"
      />

      {/* Ringkasan Jumlah Anggota */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="card p-4 flex items-center gap-3">
          <div className="size-10 rounded-xl bg-kobalt-soft text-kobalt grid place-items-center shrink-0">
            <Users className="size-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Total Anggota</div>
            <div className="text-xl font-black text-main mt-0.5 tabular-nums">{members.length} Orang</div>
          </div>
        </div>

        <div className="card p-4 flex items-center gap-3">
          <div className="size-10 rounded-xl bg-hijau-soft text-hijau grid place-items-center shrink-0">
            <UserCheck className="size-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Akun Aktif</div>
            <div className="text-xl font-black text-hijau mt-0.5 tabular-nums">{activeCount} Aktif</div>
          </div>
        </div>

        <div className="card p-4 flex items-center gap-3 col-span-2 sm:col-span-1">
          <div className="size-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 grid place-items-center shrink-0">
            <Shield className="size-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Wajib Lapor Harian</div>
            <div className="text-xl font-black text-main mt-0.5 tabular-nums">{dailyCount} Orang</div>
          </div>
        </div>
      </div>

      {/* Filter Tim, Toggle Tampilan, & Kolom Pencarian */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Filter Tim */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-sunken border border-line text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTeamFilter("all")}
              className={clsx(
                "px-3 py-1 rounded-lg transition-colors cursor-pointer",
                teamFilter === "all" ? "bg-[var(--surface)] text-main font-bold shadow-xs" : "text-muted hover:text-main"
              )}
            >
              Semua ({members.length})
            </button>
            {teams.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTeamFilter(t.slug)}
                className={clsx(
                  "px-3 py-1 rounded-lg transition-colors cursor-pointer",
                  teamFilter === t.slug ? "bg-[var(--surface)] text-kobalt font-bold shadow-xs" : "text-muted hover:text-main"
                )}
              >
                {t.name} ({members.filter((m) => m.team_id === t.id).length})
              </button>
            ))}
          </div>

          {/* Toggle View: Kartu vs Tabel */}
          <div className="inline-flex p-1 rounded-xl bg-sunken border border-line items-center gap-1">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={clsx(
                "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                viewMode === "grid"
                  ? "bg-[var(--surface)] text-kobalt font-black shadow-xs"
                  : "text-muted hover:text-main"
              )}
            >
              <LayoutGrid className="size-3.5" /> Kartu
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={clsx(
                "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                viewMode === "table"
                  ? "bg-[var(--surface)] text-kobalt font-black shadow-xs"
                  : "text-muted hover:text-main"
              )}
            >
              <Table2 className="size-3.5" /> Tabel
            </button>
          </div>
        </div>

        {/* Kolom Pencarian */}
        <div className="relative min-w-56 flex-1 sm:max-w-xs ml-auto">
          <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted pointer-events-none" />
          <input
            type="text"
            placeholder="Cari nama, panggilan, atau email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8 pl-8 pr-3 rounded-lg border border-line bg-[var(--surface)] text-xs outline-none focus:border-kobalt transition-colors"
          />
        </div>
      </div>

      {/* ========================================================
          1. TAMPILAN KARTU (GRID OF MEMBER CARDS) - DEFAULT
          ======================================================== */}
      {viewMode === "grid" ? (
        <div
          className={clsx(
            "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 transition-opacity",
            pending && "opacity-60"
          )}
          aria-busy={pending}
        >
          {filteredMembers.map((m) => {
            const a = actionsFor(m);
            const stat = stats.find((s) => s.id === m.id);
            const isExpanded = open === m.id;
            const score = kpiScores[m.id] ?? stat?.discipline ?? 0;
            const displayScore = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(score);
            const isBagus = score >= 90;
            const isDisiplin = score >= 75;

            return (
              <div
                key={m.id}
                className={clsx(
                  "card p-5 sm:p-6 rounded-3xl border transition-all duration-300 hover:border-emerald-500/50 hover:shadow-[0_4px_24px_rgba(16,185,129,0.08)] flex flex-col justify-between gap-4 relative overflow-hidden group bg-[var(--surface)]",
                  !m.active ? "opacity-60 border-line" : isExpanded ? "border-emerald-500/50 ring-2 ring-emerald-500/20" : "border-line"
                )}
              >
                {/* 1. Header: Nama & Avatar Bulat (Sesuai Desain Rujukan) */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xl sm:text-2xl font-black text-main tracking-tight leading-none truncate">
                        {m.nickname}
                      </h3>
                      {m.id === me.id && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-kobalt text-white dark:text-black shrink-0">
                          Saya
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-bold text-muted truncate mt-1.5">
                      {m.job_title || (m.role === "super_admin" ? "Super Admin" : m.role === "leader" ? "Leader" : "Anggota Tim")} · {teamName(m.team_id)}
                    </div>
                  </div>

                  <Avatar
                    name={m.nickname}
                    url={m.avatar_url}
                    size={48}
                    className="ring-2 ring-emerald-500/30 shrink-0"
                  />
                </div>

                {/* 2. Skor KPI Sementara (Kotak Tengah Sesuai Desain Rujukan) */}
                <div className="rounded-2xl bg-sunken/80 border border-line p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted">
                        SKOR KPI SEMENTARA
                      </div>
                      <div className="flex items-baseline gap-1 mt-1">
                        <span className="text-3xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {displayScore}
                        </span>
                        <span className="text-muted font-bold text-sm">/ 100</span>
                      </div>
                    </div>

                    <span
                      className={clsx(
                        "px-3 py-1 rounded-full text-[11px] font-black tracking-wider uppercase border",
                        isBagus
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                          : isDisiplin
                          ? "bg-kobalt-soft text-kobalt border-kobalt/30"
                          : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                      )}
                    >
                      {isBagus ? "BAGUS" : isDisiplin ? "DISIPLIN" : "CUKUP"}
                    </span>
                  </div>

                  {/* Satu Progress Bar Halus */}
                  <div className="mt-3">
                    <div className="h-2 rounded-full bg-sunken overflow-hidden border border-[color-mix(in_srgb,var(--border)_40%,transparent)]">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                        style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Ringkasan Kinerja Esensial: TO-DO TUNTAS & OUTPUT ACC */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-sunken/60 border border-[color-mix(in_srgb,var(--border)_80%,transparent)] p-2.5">
                    <div className="text-[10px] font-bold text-muted uppercase tracking-wider">
                      TO-DO TUNTAS
                    </div>
                    <div className="font-black text-main mt-0.5 tabular-nums">
                      <span className="text-emerald-700 dark:text-emerald-400 font-black">
                        {stat?.periodDone ?? 0}
                      </span>
                      <span className="text-muted font-medium ml-1">
                        / {stat?.periodTotal || stat?.periodDone || 0}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-sunken/60 border border-[color-mix(in_srgb,var(--border)_80%,transparent)] p-2.5">
                    <div className="text-[10px] font-bold text-muted uppercase tracking-wider">
                      OUTPUT ACC
                    </div>
                    <div className="font-black text-amber-500 dark:text-amber-400 mt-0.5 tabular-nums">
                      {stat?.approved ?? 0} <span className="text-muted font-medium text-[11px]">revisi</span>
                    </div>
                  </div>
                </div>

                {/* 4. Footer: Alert Status Laporan & Aksi */}
                <div className="pt-2 border-t border-[color-mix(in_srgb,var(--border)_60%,transparent)] space-y-2">
                  <div className="text-xs text-muted truncate">
                    {stat?.todayReport?.problems ? (
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="text-merah font-bold shrink-0">⚠ Kendala:</span>
                        <span className="text-merah font-medium truncate">{stat.todayReport.problems}</span>
                      </div>
                    ) : stat?.todayReport ? (
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold shrink-0">✓</span>
                        <span className="truncate">
                          Lapor: <strong className="text-main font-semibold">{formatTime(stat.todayReport.submitted_at)} WIB</strong> ({stat.todayReport.on_time ? "Tepat" : "Telat"})
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span className="text-amber-500 font-bold shrink-0">⚠</span>
                        <span>Belum lapor hari ini</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-0.5 gap-2">
                    <button
                      type="button"
                      onClick={() => setOpen(isExpanded ? null : m.id)}
                      className="text-amber-500 dark:text-amber-400 font-bold text-xs hover:underline cursor-pointer flex items-center gap-1 shrink-0"
                    >
                      {isExpanded ? "Tutup detail ←" : "Lihat detail →"}
                    </button>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/todo?u=${m.id}`}
                        className="text-xs text-muted hover:text-main font-semibold"
                      >
                        Buka to-do →
                      </Link>

                      {isAdmin && (
                        <div className="flex items-center gap-1.5 pl-2 border-l border-line shrink-0">
                          <button
                            type="button"
                            onClick={a.edit}
                            className="text-amber-500 dark:text-amber-400 font-bold text-xs hover:underline cursor-pointer"
                          >
                            Ubah →
                          </button>
                          <button
                            type="button"
                            onClick={a.reset}
                            disabled={pending}
                            className="btn-ghost size-6 p-0 rounded-lg hover:bg-sunken text-muted hover:text-main"
                            title="Reset Password"
                          >
                            <KeyRound className="size-3" />
                          </button>
                          {a.toggle && (
                            <button
                              type="button"
                              onClick={a.toggle}
                              disabled={pending}
                              className={clsx(
                                "btn-ghost size-6 p-0 rounded-lg hover:bg-sunken",
                                m.active ? "text-muted hover:text-amber-500" : "text-emerald-700 dark:text-emerald-400"
                              )}
                              title={m.active ? "Nonaktifkan Akun" : "Aktifkan Akun"}
                            >
                              <Power className="size-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 5. Drawer Detail Laporan Hari Ini (Muncul saat Lihat Detail Diklik) */}
                {isExpanded && (
                  <div className="pt-3 border-t border-line space-y-3 animate-in fade-in duration-200">
                    {stat?.todayReport ? (
                      <div className="space-y-3 text-xs">
                        <div className="font-extrabold text-main pb-1 border-b border-line flex items-center justify-between">
                          <span>Detail Laporan Hari Ini</span>
                          <span className="text-muted font-normal">{formatTime(stat.todayReport.submitted_at)} WIB</span>
                        </div>

                        <div>
                          <div className="text-[11px] font-bold text-muted mb-1.5">
                            To-do Saat Lapor ({stat.todayReport.todo_summary.length})
                          </div>
                          <ul className="space-y-1 max-h-32 overflow-y-auto pr-1">
                            {stat.todayReport.todo_summary.map((t, idx) => (
                              <li
                                key={idx}
                                className={clsx(
                                  "flex items-start gap-1.5 text-[11px] leading-snug",
                                  !t.done && "text-muted"
                                )}
                              >
                                {t.done ? (
                                  <Check className="size-3 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" strokeWidth={3} />
                                ) : (
                                  <Circle className="size-3 text-muted shrink-0 mt-0.5" />
                                )}
                                <span className={clsx(t.done && "font-semibold")}>{t.title}</span>
                              </li>
                            ))}
                            {!stat.todayReport.todo_summary.length && (
                              <li className="text-muted italic">Tidak ada to-do terdata saat lapor.</li>
                            )}
                          </ul>
                        </div>

                        {stat.todayReport.notes && (
                          <div className="p-2.5 rounded-xl bg-sunken border border-line">
                            <div className="text-[10px] font-bold text-muted mb-0.5">Catatan Laporan</div>
                            <p className="text-[11px] text-main whitespace-pre-line leading-relaxed">
                              {stat.todayReport.notes}
                            </p>
                          </div>
                        )}

                        {stat.todayReport.problems && (
                          <div className="p-2.5 rounded-xl bg-merah-soft/30 border border-merah/20">
                            <div className="text-[10px] font-bold text-merah mb-0.5 flex items-center gap-1">
                              <AlertCircle className="size-3" /> Kendala / Problem
                            </div>
                            <p className="text-[11px] text-merah font-medium whitespace-pre-line leading-relaxed">
                              {stat.todayReport.problems}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-xs text-muted py-2 text-center">
                        {m.nickname} belum mengirim laporan hari ini.
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {filteredMembers.length === 0 && (
            <div className="col-span-full py-12 text-center text-sm text-muted card">
              Tidak ada anggota yang sesuai dengan kriteria pencarian atau filter.
            </div>
          )}
        </div>
      ) : (
        /* ========================================================
            2. TAMPILAN TABEL (OPTIONAL VIA TOGGLE)
            ======================================================== */
        <ul
          className={clsx("card divide-y divide-line overflow-hidden shadow-xs transition-opacity", pending && "opacity-60")}
          aria-busy={pending}
        >
          {filteredMembers.map((m) => {
            const a = actionsFor(m);
            return (
              <li key={m.id} className="flex items-center gap-3 px-5 py-4 hover:bg-sunken/40 transition-colors">
                <div className={clsx("flex items-center gap-3.5 min-w-0 flex-1", !m.active && "opacity-60")}>
                  <Avatar name={m.nickname} url={m.avatar_url} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-main">{m.nickname}</span>
                      <span className="text-xs text-muted font-normal truncate">({m.full_name})</span>
                      {m.id === me.id && (
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-kobalt-soft text-kobalt">
                          Saya
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted truncate mt-0.5">
                      {m.job_title || "Anggota"} • <span className="font-mono">{m.email}</span>
                    </div>
                  </div>

                  <div className="hidden sm:flex items-center gap-1.5">
                    <span className="chip font-bold">{teamName(m.team_id)}</span>
                    <span
                      className={clsx(
                        "chip font-bold",
                        m.role === "super_admin"
                          ? "!bg-purple-500/10 !text-purple-600 dark:!text-purple-400 !border-purple-500/20"
                          : m.role === "leader"
                          ? "!bg-kobalt-soft !text-kobalt !border-kobalt/20"
                          : ""
                      )}
                    >
                      {ROLE[m.role]}
                    </span>
                    {!m.active ? (
                      <span className="chip !bg-merah-soft !text-merah !border-merah/20 font-bold">Nonaktif</span>
                    ) : (
                      <span className="chip !bg-hijau-soft !text-hijau !border-hijau/20 font-bold">Aktif</span>
                    )}
                  </div>
                </div>

                {isAdmin && (
                  <>
                    {/* Tampilan Desktop: Tombol Aksi */}
                    <div className="hidden sm:flex items-center gap-1">
                      <button
                        className="btn-ghost size-8 p-0 rounded-lg hover:bg-sunken"
                        title="Ubah profil akun"
                        aria-label={`Ubah ${m.nickname}`}
                        onClick={a.edit}
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        className="btn-ghost size-8 p-0 rounded-lg hover:bg-sunken"
                        title="Reset password"
                        aria-label={`Reset password ${m.nickname}`}
                        disabled={pending}
                        onClick={a.reset}
                      >
                        <KeyRound className="size-4" />
                      </button>
                      {a.toggle && (
                        <button
                          className={clsx(
                            "btn-ghost size-8 p-0 rounded-lg hover:bg-sunken",
                            m.active ? "hover:text-kunyit-text" : "hover:text-hijau"
                          )}
                          title={m.active ? "Nonaktifkan akun" : "Aktifkan akun"}
                          aria-label={`${m.active ? "Nonaktifkan" : "Aktifkan"} ${m.nickname}`}
                          disabled={pending}
                          onClick={a.toggle}
                        >
                          <Power className="size-4" />
                        </button>
                      )}
                      {a.remove && (
                        <button
                          className="btn-ghost size-8 p-0 rounded-lg hover:text-merah hover:bg-merah-soft"
                          title="Hapus akun"
                          aria-label={`Hapus akun ${m.nickname}`}
                          disabled={pending}
                          onClick={a.remove}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </div>

                    {/* Tampilan HP: Menu Titik Tiga */}
                    <ActionMenu
                      className="sm:hidden"
                      label={`Aksi untuk ${m.nickname}`}
                      actions={[
                        { label: "Ubah Profil", onSelect: a.edit },
                        { label: "Reset Password", onSelect: a.reset, disabled: pending },
                        ...(a.toggle
                          ? [
                              {
                                label: m.active ? "Nonaktifkan Akun" : "Aktifkan Akun",
                                onSelect: a.toggle,
                                disabled: pending,
                              },
                            ]
                          : []),
                        ...(a.remove
                          ? [{ label: "Hapus Akun", onSelect: a.remove, danger: true, disabled: pending }]
                          : []),
                      ]}
                    />
                  </>
                )}
              </li>
            );
          })}
          {filteredMembers.length === 0 && (
            <li className="py-12 text-center text-sm text-muted">
              Tidak ada anggota yang sesuai dengan kriteria pencarian atau filter.
            </li>
          )}
        </ul>
      )}

      {/* Modal Dialog Form Tambah / Ubah Anggota */}
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing && editing !== "new" ? `Ubah Akun ${editing.nickname}` : "Tambah Akun Baru"}
      >
        {editing && (
          <MemberForm
            key={editing === "new" ? "new" : editing.id}
            member={editing === "new" ? null : editing}
            teams={teams}
            onClose={() => setEditing(null)}
            onDone={(text) => setNotice({ text, ok: true })}
          />
        )}
      </Dialog>
    </div>
  );
}

function MemberForm({
  member,
  teams,
  onClose,
  onDone,
}: {
  member: Profile | null;
  teams: Team[];
  onClose: () => void;
  onDone: (m: string) => void;
}) {
  const [state, action, pending] = useActionState(saveMember, { ok: false, message: "" });
  const [role, setRole] = useState(member?.role ?? "member");
  const [teamId, setTeamId] = useState(member?.team_id ?? "");
  const id = useId();
  const cb = useRef({ onDone, onClose });
  cb.current = { onDone, onClose };

  useEffect(() => {
    if (state.ok) {
      cb.current.onDone(state.message);
      cb.current.onClose();
    }
  }, [state]);

  return (
    <form action={action} className="px-5 pb-5 pt-3 space-y-4">
      {member && <input type="hidden" name="id" value={member.id} />}
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="label" htmlFor={`${id}-full`}>
            Nama Lengkap
          </label>
          <input
            id={`${id}-full`}
            name="full_name"
            className="input"
            defaultValue={member?.full_name}
            required
            data-autofocus
            placeholder="Contoh: Muhammad Mario"
          />
        </div>
        <div>
          <label className="label" htmlFor={`${id}-nick`}>
            Nama Panggilan
          </label>
          <input
            id={`${id}-nick`}
            name="nickname"
            className="input"
            defaultValue={member?.nickname}
            required
            placeholder="Mario"
          />
        </div>
        <div>
          <label className="label" htmlFor={`${id}-job`}>
            Jabatan
          </label>
          <input
            id={`${id}-job`}
            name="job_title"
            className="input"
            defaultValue={member?.job_title}
            placeholder="Social Media Officer"
          />
        </div>
        <div className="col-span-2">
          <label className="label" htmlFor={`${id}-email`}>
            Email Login
          </label>
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            className="input"
            defaultValue={member?.email}
            required
            placeholder="mario@mrbob.id"
          />
        </div>
        <div>
          <label className="label">
            Role Akses
          </label>
          <input type="hidden" name="role" value={role} />
          <CustomDropdown
            value={role}
            onChange={(val) => val && setRole(val as Profile["role"])}
            options={[
              { value: "member", label: "Member" },
              { value: "leader", label: "Leader Tim" },
              { value: "super_admin", label: "Super Admin" },
            ]}
            clearable={false}
            size="sm"
            triggerClassName="h-9 font-semibold"
          />
        </div>
        <div>
          <label className="label">
            Tim
          </label>
          <input type="hidden" name="team_id" value={role === "super_admin" ? "" : teamId} />
          <CustomDropdown
            value={role === "super_admin" ? "" : teamId}
            disabled={role === "super_admin"}
            onChange={(val) => setTeamId(val ?? "")}
            options={[
              { value: "", label: "— (Semua Tim)" },
              ...teams.map((t) => ({ value: t.id, label: t.name })),
            ]}
            clearable={false}
            size="sm"
            triggerClassName="h-9 font-semibold"
          />
        </div>
        {!member && (
          <div className="col-span-2">
            <label className="label" htmlFor={`${id}-pw`}>
              Password Awal (Kosongkan = otomatis di-generate)
            </label>
            <input
              id={`${id}-pw`}
              name="password"
              className="input"
              minLength={8}
              autoComplete="new-password"
              placeholder="Minimal 8 karakter"
            />
          </div>
        )}
        <label className="col-span-2 flex items-center gap-2 text-sm min-h-11 md:min-h-0 cursor-pointer p-2.5 rounded-xl bg-sunken border border-line">
          <input
            type="checkbox"
            name="fills_daily"
            defaultChecked={member?.fills_daily ?? true}
            className="size-4 accent-[var(--color-kobalt)]"
          />
          <span className="font-semibold text-main text-xs">
            Wajib mengisi To-do & Laporan Harian (Dihitung dalam disiplin tim)
          </span>
        </label>
      </div>

      <p role="status" aria-live="polite" className="text-sm text-merah empty:hidden">
        {state.message && !state.ok ? state.message : ""}
      </p>

      <div className="flex justify-end gap-2 pt-2 border-t border-line">
        <button type="button" className="btn-ghost" onClick={onClose}>
          Batal
        </button>
        <button className="btn-primary" disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan Anggota"}
        </button>
      </div>
    </form>
  );
}
