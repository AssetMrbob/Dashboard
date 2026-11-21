"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { uploadAvatar } from "@/lib/upload";
import { pesanError } from "@/lib/errors";
import type { Profile } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { ThemeSelect } from "@/components/theme-toggle";
import { PageHeader } from "@/components/page-header";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="text-[13px] font-medium mb-4">{title}</h2>
      {children}
    </section>
  );
}

export function Settings({ me, teamName, role }: { me: Profile; teamName: string; role: string }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarMsg, setAvatarMsg] = useState("");
  const [pw, setPw] = useState({ a: "", b: "" });
  const [pwMsg, setPwMsg] = useState("");
  const [pwSaving, setPwSaving] = useState(false);

  async function onAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setAvatarMsg("Mengunggah…");
    try {
      const url = await uploadAvatar(f, me.id);
      const { error } = await createClient().rpc("set_my_avatar", { url });
      if (error) throw error;
      setAvatarMsg("Foto diperbarui.");
      router.refresh();
    } catch (err) {
      setAvatarMsg(pesanError(err, "avatar"));
    } finally {
      e.target.value = "";
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pw.a.length < 8) return setPwMsg("Minimal 8 karakter.");
    if (pw.a !== pw.b) return setPwMsg("Konfirmasi tidak sama.");
    if (pwSaving) return;
    setPwSaving(true);
    setPwMsg("");
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: pw.a });
    if (error) {
      setPwSaving(false);
      return setPwMsg(`Gagal: ${pesanError(error)}`);
    }
    // Keluarkan sesi di perangkat lain; sesi di perangkat ini tetap.
    const { error: outErr } = await supabase.auth.signOut({ scope: "others" });
    setPwSaving(false);
    setPw({ a: "", b: "" });
    setPwMsg(outErr ? `Password diganti, tetapi sesi di perangkat lain belum keluar. ${pesanError(outErr, "signout.others")}` : "Password diganti. Perangkat lain sudah dikeluarkan.");
  }

  return (
    <div className="max-w-xl">
      <PageHeader title="Pengaturan" />
      <div className="space-y-4">
        <Section title="Profil">
          <div className="flex items-center gap-4">
            <Avatar name={me.nickname} url={me.avatar_url} size={56} />
            <div className="flex-1 min-w-0">
              <div className="font-medium">{me.full_name}</div>
              <div className="text-sm text-muted">{me.job_title} · {teamName} · {role}</div>
              <div className="text-sm text-muted">{me.email}</div>
            </div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onAvatar} />
          <div className="flex items-center gap-3 mt-4">
            <button className="btn-outline" onClick={() => fileRef.current?.click()}>Ganti foto</button>
            <span className="text-xs text-muted">{avatarMsg || "Gambar dikompres otomatis, maks 2 MB."}</span>
          </div>
        </Section>
        <Section title="Tampilan">
          <ThemeSelect />
        </Section>
        <Section title="Ganti password">
          <form onSubmit={changePassword} className="space-y-3">
            <div>
              <label className="label" htmlFor="pw-baru">Password baru</label>
              <input id="pw-baru" type="password" className="input" placeholder="Minimal 8 karakter" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} autoComplete="new-password" />
            </div>
            <div>
              <label className="label" htmlFor="pw-ulang">Ulangi password baru</label>
              <input id="pw-ulang" type="password" className="input" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} autoComplete="new-password" />
            </div>
            <div className="flex items-center gap-3">
              <button className="btn-primary" disabled={pwSaving}>{pwSaving ? "Menyimpan…" : "Simpan"}</button>
              <span role="status" aria-live="polite" className="text-sm text-muted">{pwMsg}</span>
            </div>
          </form>
        </Section>
      </div>
    </div>
  );
}
