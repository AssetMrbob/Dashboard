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
  Mail,
  Briefcase,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import type { Profile, Team } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { PageHeader } from "@/components/page-header";
import { Dialog } from "@/components/dialog";
import { ActionMenu } from "@/components/action-menu";
import { StatusMessage } from "@/components/status-message";
import { saveMember, resetPassword, setActive, deleteMember } from "./actions";

const ROLE = { super_admin: "Super Admin", leader: "Leader", member: "Member" } as const;

export function MemberList({ me, members, teams }: { me: Profile; members: Profile[]; teams: Team[] }) {
  const isAdmin = me.role === "super_admin";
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
            const team = teams.find((t) => t.id === m.team_id);
            const isSosmed = team?.slug === "sosmed";
            const isMarketing = team?.slug === "marketing";

            return (
              <div
                key={m.id}
                className={clsx(
                  "card p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-1 hover:shadow-md relative overflow-hidden group border",
                  !m.active && "opacity-65",
                  isSosmed
                    ? "border-sosmed/30 hover:border-sosmed/60 bg-gradient-to-br from-sosmed/[0.04] via-[var(--surface)] to-[var(--surface)]"
                    : isMarketing
                    ? "border-marketing/30 hover:border-marketing/60 bg-gradient-to-br from-marketing/[0.04] via-[var(--surface)] to-[var(--surface)]"
                    : "border-purple-500/20 hover:border-purple-500/50 bg-gradient-to-br from-purple-500/[0.03] via-[var(--surface)] to-[var(--surface)]"
                )}
              >
                {/* Header: Avatar, Nama, Tim, Role Badge */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="relative shrink-0">
                      <Avatar name={m.nickname} url={m.avatar_url} size={48} />
                      <span
                        className={clsx(
                          "absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full ring-2 ring-[var(--surface)]",
                          m.active ? "bg-hijau" : "bg-muted"
                        )}
                        title={m.active ? "Akun Aktif" : "Akun Nonaktif"}
                      />
                    </div>

                    <div className="flex flex-col items-end gap-1.5">
                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <span
                          className={clsx(
                            "chip font-extrabold text-[11px]",
                            m.role === "super_admin"
                              ? "!bg-purple-500/10 !text-purple-600 dark:!text-purple-400 !border-purple-500/20"
                              : m.role === "leader"
                              ? "!bg-kobalt-soft !text-kobalt !border-kobalt/20"
                              : "!bg-sunken !text-muted"
                          )}
                        >
                          {ROLE[m.role]}
                        </span>
                        {m.id === me.id && (
                          <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-kobalt text-white dark:text-black">
                            Saya
                          </span>
                        )}
                      </div>
                      <span
                        className={clsx(
                          "chip font-bold text-[11px]",
                          isSosmed
                            ? "!bg-sosmed-soft !text-sosmed !border-sosmed/20"
                            : isMarketing
                            ? "!bg-marketing-soft !text-marketing !border-marketing/20"
                            : "!bg-sunken text-muted"
                        )}
                      >
                        {teamName(m.team_id)}
                      </span>
                    </div>
                  </div>

                  {/* Informasi Nama & Jabatan */}
                  <div>
                    <h3 className="font-extrabold text-base text-main truncate tracking-tight group-hover:text-kobalt transition-colors">
                      {m.nickname}
                    </h3>
                    <p className="text-xs text-muted truncate mt-0.5 font-medium">{m.full_name}</p>
                    <div className="flex items-center gap-1.5 text-xs text-muted mt-2">
                      <Briefcase className="size-3.5 text-kobalt shrink-0" />
                      <span className="truncate">{m.job_title || "Anggota Tim"}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted mt-1 font-mono">
                      <Mail className="size-3.5 text-muted shrink-0" />
                      <span className="truncate">{m.email}</span>
                    </div>
                  </div>
                </div>

                {/* Badge Status Wajib Lapor & Status Akun */}
                <div className="pt-3 border-t border-line/60 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted font-medium">Laporan:</span>
                    {m.fills_daily ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-kobalt">
                        <ShieldCheck className="size-3.5" /> Wajib Lapor
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted">
                        <ShieldAlert className="size-3.5" /> Bebas Lapor
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted font-medium">Status Akun:</span>
                    {m.active ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-hijau">
                        <CheckCircle2 className="size-3.5" /> Aktif
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-merah">
                        <XCircle className="size-3.5" /> Nonaktif
                      </span>
                    )}
                  </div>
                </div>

                {/* Aksi Admin: Tombol Aksi Rapih di Bawah Kartu */}
                {isAdmin && (
                  <div className="pt-2 border-t border-line flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={a.edit}
                      className="btn-outline h-7 px-2.5 text-xs font-bold flex-1 flex items-center justify-center gap-1.5"
                      title="Ubah profil akun"
                    >
                      <Pencil className="size-3" /> Ubah
                    </button>
                    <button
                      type="button"
                      onClick={a.reset}
                      disabled={pending}
                      className="btn-ghost size-7 p-0 rounded-lg hover:bg-sunken shrink-0"
                      title="Reset Password"
                      aria-label={`Reset password ${m.nickname}`}
                    >
                      <KeyRound className="size-3.5" />
                    </button>
                    {a.toggle && (
                      <button
                        type="button"
                        onClick={a.toggle}
                        disabled={pending}
                        className={clsx(
                          "btn-ghost size-7 p-0 rounded-lg hover:bg-sunken shrink-0",
                          m.active ? "hover:text-kunyit-text" : "hover:text-hijau"
                        )}
                        title={m.active ? "Nonaktifkan Akun" : "Aktifkan Akun"}
                        aria-label={`${m.active ? "Nonaktifkan" : "Aktifkan"} ${m.nickname}`}
                      >
                        <Power className="size-3.5" />
                      </button>
                    )}
                    {a.remove && (
                      <button
                        type="button"
                        onClick={a.remove}
                        disabled={pending}
                        className="btn-ghost size-7 p-0 rounded-lg hover:text-merah hover:bg-merah-soft shrink-0"
                        title="Hapus Akun"
                        aria-label={`Hapus akun ${m.nickname}`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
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
          <label className="label" htmlFor={`${id}-role`}>
            Role Akses
          </label>
          <select
            id={`${id}-role`}
            name="role"
            className="input"
            value={role}
            onChange={(e) => setRole(e.target.value as Profile["role"])}
          >
            <option value="member">Member</option>
            <option value="leader">Leader Tim</option>
            <option value="super_admin">Super Admin</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor={`${id}-team`}>
            Tim
          </label>
          <select
            id={`${id}-team`}
            name="team_id"
            className="input"
            defaultValue={member?.team_id ?? ""}
            disabled={role === "super_admin"}
          >
            <option value="">— (Semua Tim)</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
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
