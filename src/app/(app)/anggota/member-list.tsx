"use client";
import { useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import clsx from "clsx";
import { Plus, KeyRound, Power, Trash2, Pencil } from "lucide-react";
import type { Profile, Team } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { PageHeader } from "@/components/page-header";
import { Dialog } from "@/components/dialog";
import { ActionMenu } from "@/components/action-menu";
import { StatusMessage } from "@/components/status-message";
import { saveMember, resetPassword, setActive, deleteMember } from "./actions";

const ROLE = { super_admin: "Super admin", leader: "Leader", member: "Member" } as const;

export function MemberList({ me, members, teams }: { me: Profile; members: Profile[]; teams: Team[] }) {
  const isAdmin = me.role === "super_admin";
  const [editing, setEditing] = useState<Profile | "new" | null>(null);
  const [notice, setNotice] = useState<{ text: string; ok: boolean }>({ text: "", ok: true });
  const [pending, start] = useTransition();
  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "Semua";

  function run(fn: () => Promise<{ ok: boolean; message: string }>, ok?: (m: string) => string) {
    start(async () => {
      try {
        const r = await fn();
        setNotice({ ok: r.ok, text: r.ok ? (ok ? ok(r.message) : r.message) : `Gagal: ${r.message}` });
      } catch {
        setNotice({ ok: false, text: "Gagal: koneksi terputus. Coba lagi." });
      }
    });
  }

  const actionsFor = (m: Profile) => {
    const self = m.id === me.id;
    return {
      edit: () => setEditing(m),
      reset: () => confirm(`Reset password ${m.nickname}?`) && run(() => resetPassword(m.id), (p) => `Password baru ${m.nickname}: ${p}  (sampaikan langsung, tidak dikirim email)`),
      toggle: self ? null : () => run(() => setActive(m.id, !m.active)),
      remove: self ? null : () => confirm(`Hapus akun ${m.nickname} beserta semua datanya? Tidak bisa dibatalkan. Pertimbangkan "Nonaktifkan".`) && run(() => deleteMember(m.id)),
    };
  };

  return (
    <div>
      <PageHeader title="Anggota" subtitle={isAdmin ? "Tambah, ubah, reset password, atau nonaktifkan akun." : "Anggota tim Anda."}
        action={isAdmin && <button className="btn-primary" onClick={() => setEditing("new")}><Plus className="size-4" />Tambah akun</button>} />

      <StatusMessage message={notice.text} tone={notice.ok ? "info" : "error"} onClose={() => setNotice({ text: "", ok: true })} className="mb-4 select-all" />

      <ul className={clsx("card divide-y divide-[var(--border)] transition-opacity", pending && "opacity-60")} aria-busy={pending}>
        {members.map((m) => {
          const a = actionsFor(m);
          return (
            <li key={m.id} className="flex items-center gap-3 px-4 py-3">
              <div className={clsx("flex items-center gap-3 min-w-0 flex-1", !m.active && "opacity-60")}>
                <Avatar name={m.nickname} url={m.avatar_url} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{m.nickname} <span className="text-muted font-normal">· {m.full_name}</span></div>
                  <div className="text-xs text-muted truncate">{m.job_title} · {m.email}</div>
                  {!m.active && <div className="sm:hidden text-xs font-semibold text-muted mt-0.5">Nonaktif</div>}
                </div>
                <div className="hidden sm:flex gap-1">
                  <span className="chip">{teamName(m.team_id)}</span>
                  <span className="chip">{ROLE[m.role]}</span>
                  {!m.active && <span className="chip">Nonaktif</span>}
                </div>
              </div>
              {isAdmin && (
                <>
                  {/* Laptop: tombol ikon berlabel */}
                  <div className="hidden sm:flex">
                    <button className="btn-ghost h-8 px-2" title="Ubah" aria-label={`Ubah ${m.nickname}`} onClick={a.edit}><Pencil className="size-4" /></button>
                    <button className="btn-ghost h-8 px-2" title="Reset password" aria-label={`Reset password ${m.nickname}`} disabled={pending} onClick={a.reset}>
                      <KeyRound className="size-4" />
                    </button>
                    {a.toggle && (
                      <button className="btn-ghost h-8 px-2" title={m.active ? "Nonaktifkan" : "Aktifkan"} aria-label={`${m.active ? "Nonaktifkan" : "Aktifkan"} ${m.nickname}`} disabled={pending} onClick={a.toggle}>
                        <Power className="size-4" />
                      </button>
                    )}
                    {a.remove && (
                      <button className="btn-ghost h-8 px-2 hover:text-merah" title="Hapus" aria-label={`Hapus akun ${m.nickname}`} disabled={pending} onClick={a.remove}>
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </div>
                  {/* HP: menu ⋯ berisi teks */}
                  <ActionMenu className="sm:hidden" label={`Aksi untuk ${m.nickname}`} actions={[
                    { label: "Ubah", onSelect: a.edit },
                    { label: "Reset password", onSelect: a.reset, disabled: pending },
                    ...(a.toggle ? [{ label: m.active ? "Nonaktifkan" : "Aktifkan", onSelect: a.toggle, disabled: pending }] : []),
                    ...(a.remove ? [{ label: "Hapus", onSelect: a.remove, danger: true, disabled: pending }] : []),
                  ]} />
                </>
              )}
            </li>
          );
        })}
      </ul>

      <Dialog open={editing !== null} onClose={() => setEditing(null)}
        title={editing && editing !== "new" ? `Ubah ${editing.nickname}` : "Tambah akun"}>
        {editing && (
          <MemberForm key={editing === "new" ? "new" : editing.id} member={editing === "new" ? null : editing} teams={teams}
            onClose={() => setEditing(null)} onDone={(text) => setNotice({ text, ok: true })} />
        )}
      </Dialog>
    </div>
  );
}

function MemberForm({ member, teams, onClose, onDone }: { member: Profile | null; teams: Team[]; onClose: () => void; onDone: (m: string) => void }) {
  const [state, action, pending] = useActionState(saveMember, { ok: false, message: "" });
  const [role, setRole] = useState(member?.role ?? "member");
  const id = useId();
  const cb = useRef({ onDone, onClose });
  cb.current = { onDone, onClose };
  useEffect(() => { if (state.ok) { cb.current.onDone(state.message); cb.current.onClose(); } }, [state]);

  return (
    <form action={action} className="px-5 pb-5 pt-3 space-y-4">
      {member && <input type="hidden" name="id" value={member.id} />}
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><label className="label" htmlFor={`${id}-full`}>Nama lengkap</label><input id={`${id}-full`} name="full_name" className="input" defaultValue={member?.full_name} required data-autofocus /></div>
        <div><label className="label" htmlFor={`${id}-nick`}>Panggilan</label><input id={`${id}-nick`} name="nickname" className="input" defaultValue={member?.nickname} required /></div>
        <div><label className="label" htmlFor={`${id}-job`}>Jabatan</label><input id={`${id}-job`} name="job_title" className="input" defaultValue={member?.job_title} /></div>
        <div className="col-span-2"><label className="label" htmlFor={`${id}-email`}>Email (untuk login)</label><input id={`${id}-email`} name="email" type="email" className="input" defaultValue={member?.email} required /></div>
        <div>
          <label className="label" htmlFor={`${id}-role`}>Role</label>
          <select id={`${id}-role`} name="role" className="input" value={role} onChange={(e) => setRole(e.target.value as Profile["role"])}>
            <option value="member">Member</option><option value="leader">Leader</option><option value="super_admin">Super admin</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor={`${id}-team`}>Tim</label>
          <select id={`${id}-team`} name="team_id" className="input" defaultValue={member?.team_id ?? ""} disabled={role === "super_admin"}>
            <option value="">—</option>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        {!member && (
          <div className="col-span-2">
            <label className="label" htmlFor={`${id}-pw`}>Password awal (kosongkan = dibuat otomatis)</label>
            <input id={`${id}-pw`} name="password" className="input" minLength={8} autoComplete="new-password" />
          </div>
        )}
        <label className="col-span-2 flex items-center gap-2 text-sm min-h-11 md:min-h-0 cursor-pointer">
          <input type="checkbox" name="fills_daily" defaultChecked={member?.fills_daily ?? true} className="size-5 md:size-4 accent-[var(--color-kobalt)]" />
          Mengisi to-do &amp; laporan harian
        </label>
      </div>
      <p role="status" aria-live="polite" className="text-sm text-merah empty:hidden">{state.message && !state.ok ? state.message : ""}</p>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onClose}>Batal</button>
        <button className="btn-primary" disabled={pending}>{pending ? "Menyimpan…" : "Simpan"}</button>
      </div>
    </form>
  );
}
