"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import clsx from "clsx";
import { Plus, X, KeyRound, Power, Trash2, Pencil } from "lucide-react";
import type { Profile, Team } from "@/lib/types";
import { Avatar } from "@/components/sidebar";
import { saveMember, resetPassword, setActive, deleteMember } from "./actions";

const ROLE = { super_admin: "Super admin", leader: "Leader", member: "Member" } as const;

export function MemberList({ me, members, teams }: { me: Profile; members: Profile[]; teams: Team[] }) {
  const isAdmin = me.role === "super_admin";
  const [editing, setEditing] = useState<Profile | "new" | null>(null);
  const [notice, setNotice] = useState("");
  const [pending, start] = useTransition();
  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "Semua";

  function run(fn: () => Promise<{ ok: boolean; message: string }>, ok?: (m: string) => string) {
    start(async () => {
      const r = await fn();
      setNotice(r.ok ? (ok ? ok(r.message) : r.message) : `Gagal: ${r.message}`);
    });
  }

  return (
    <div>
      <div className="flex items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Anggota</h1>
          <p className="text-sm text-muted mt-0.5">{isAdmin ? "Tambah, ubah, reset password, atau nonaktifkan akun." : "Anggota tim Anda."}</p>
        </div>
        {isAdmin && <button className="btn-primary" onClick={() => setEditing("new")}><Plus className="size-4" />Tambah akun</button>}
      </div>

      {notice && (
        <div className="mb-4 card px-4 py-3 text-sm flex items-center gap-3">
          <span className="flex-1 select-all">{notice}</span>
          <button className="btn-ghost h-7 px-2" onClick={() => setNotice("")}><X className="size-3.5" /></button>
        </div>
      )}

      <ul className="card divide-y divide-[var(--border)]">
        {members.map((m) => (
          <li key={m.id} className={clsx("flex items-center gap-3 px-4 py-3", !m.active && "opacity-50")}>
            <Avatar name={m.nickname} url={m.avatar_url} size={32} />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">{m.nickname} <span className="text-muted font-normal">· {m.full_name}</span></div>
              <div className="text-xs text-muted truncate">{m.job_title} · {m.email}</div>
            </div>
            <div className="hidden sm:flex gap-1">
              <span className="chip">{teamName(m.team_id)}</span>
              <span className="chip">{ROLE[m.role]}</span>
              {!m.active && <span className="chip">Nonaktif</span>}
            </div>
            {isAdmin && (
              <div className="flex">
                <button className="btn-ghost h-8 px-2" title="Ubah" onClick={() => setEditing(m)}><Pencil className="size-4" /></button>
                <button className="btn-ghost h-8 px-2" title="Reset password" disabled={pending}
                  onClick={() => confirm(`Reset password ${m.nickname}?`) && run(() => resetPassword(m.id), (p) => `Password baru ${m.nickname}: ${p}  (sampaikan langsung, tidak dikirim email)`)}>
                  <KeyRound className="size-4" />
                </button>
                {m.id !== me.id && (
                  <>
                    <button className="btn-ghost h-8 px-2" title={m.active ? "Nonaktifkan" : "Aktifkan"} disabled={pending}
                      onClick={() => run(() => setActive(m.id, !m.active))}><Power className="size-4" /></button>
                    <button className="btn-ghost h-8 px-2 hover:text-red-600" title="Hapus" disabled={pending}
                      onClick={() => confirm(`Hapus akun ${m.nickname} beserta semua datanya? Tidak bisa dibatalkan. Pertimbangkan "Nonaktifkan".`) && run(() => deleteMember(m.id))}>
                      <Trash2 className="size-4" />
                    </button>
                  </>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      {editing && <MemberForm member={editing === "new" ? null : editing} teams={teams} onClose={() => setEditing(null)} onDone={setNotice} />}
    </div>
  );
}

function MemberForm({ member, teams, onClose, onDone }: { member: Profile | null; teams: Team[]; onClose: () => void; onDone: (m: string) => void }) {
  const [state, action, pending] = useActionState(saveMember, { ok: false, message: "" });
  const [role, setRole] = useState(member?.role ?? "member");
  useEffect(() => { if (state.ok) { onDone(state.message); onClose(); } }, [state, onDone, onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <form action={action} className="relative card w-full max-w-md p-6 space-y-4 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{member ? `Ubah ${member.nickname}` : "Tambah akun"}</h2>
          <button type="button" className="btn-ghost h-8 px-2" onClick={onClose}><X className="size-4" /></button>
        </div>
        {member && <input type="hidden" name="id" value={member.id} />}
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><label className="label">Nama lengkap</label><input name="full_name" className="input" defaultValue={member?.full_name} required /></div>
          <div><label className="label">Panggilan</label><input name="nickname" className="input" defaultValue={member?.nickname} required /></div>
          <div><label className="label">Jabatan</label><input name="job_title" className="input" defaultValue={member?.job_title} /></div>
          <div className="col-span-2"><label className="label">Email (untuk login)</label><input name="email" type="email" className="input" defaultValue={member?.email} required /></div>
          <div>
            <label className="label">Role</label>
            <select name="role" className="input" value={role} onChange={(e) => setRole(e.target.value as Profile["role"])}>
              <option value="member">Member</option><option value="leader">Leader</option><option value="super_admin">Super admin</option>
            </select>
          </div>
          <div>
            <label className="label">Tim</label>
            <select name="team_id" className="input" defaultValue={member?.team_id ?? ""} disabled={role === "super_admin"}>
              <option value="">—</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          {!member && <div className="col-span-2"><label className="label">Password awal (kosongkan = dibuat otomatis)</label><input name="password" className="input" minLength={8} /></div>}
          <label className="col-span-2 flex items-center gap-2 text-sm">
            <input type="checkbox" name="fills_daily" defaultChecked={member?.fills_daily ?? true} className="size-4 accent-zinc-900 dark:accent-white" />
            Mengisi to-do &amp; laporan harian
          </label>
        </div>
        {state.message && !state.ok && <p className="text-sm text-red-600">{state.message}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Batal</button>
          <button className="btn-primary" disabled={pending}>{pending ? "Menyimpan…" : "Simpan"}</button>
        </div>
      </form>
    </div>
  );
}
