"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { uploadAvatar } from "@/lib/upload";
import { pesanError } from "@/lib/errors";
import type { Profile } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { ThemeSelect } from "@/components/theme-toggle";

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
    const { error } = await createClient().auth.updateUser({ password: pw.a });
    setPwMsg(error ? `Gagal: ${error.message}` : "Password diganti.");
    if (!error) setPw({ a: "", b: "" });
  }

  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-semibold tracking-tight mb-6">Pengaturan</h1>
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
            <input type="password" className="input" placeholder="Password baru" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} autoComplete="new-password" />
            <input type="password" className="input" placeholder="Ulangi password baru" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} autoComplete="new-password" />
            <div className="flex items-center gap-3">
              <button className="btn-primary">Simpan</button>
              {pwMsg && <span className="text-sm text-muted">{pwMsg}</span>}
            </div>
          </form>
        </Section>
      </div>
    </div>
  );
}
