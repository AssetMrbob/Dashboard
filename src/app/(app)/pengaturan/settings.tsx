"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { User, Palette, Lock, Camera } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { uploadAvatar } from "@/lib/upload";
import { pesanError } from "@/lib/errors";
import type { Profile } from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { ThemeSelect } from "@/components/theme-toggle";
import { PageHeader } from "@/components/page-header";

function Section({
  title,
  icon: Icon,
  description,
  children,
}: {
  title: string;
  icon?: React.ElementType;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex items-center gap-2.5 pb-3 border-b border-line">
        {Icon && (
          <div className="size-8 rounded-xl bg-kobalt-soft text-kobalt grid place-items-center shrink-0">
            <Icon className="size-4" />
          </div>
        )}
        <div>
          <h2 className="text-base font-extrabold text-main tracking-tight">{title}</h2>
          {description && <p className="text-xs text-muted mt-0.5">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

export function Settings({
  me,
  teamName,
  role,
}: {
  me: Profile;
  teamName: string;
  role: string;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarMsg, setAvatarMsg] = useState("");
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [pw, setPw] = useState({ a: "", b: "" });
  const [pwMsg, setPwMsg] = useState("");
  const [pwSuccess, setPwSuccess] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);

  async function onAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setAvatarUploading(true);
    setAvatarMsg("Mengompres & mengunggah foto…");
    try {
      const url = await uploadAvatar(f, me.id);
      const { error } = await createClient().rpc("set_my_avatar", { url });
      if (error) throw error;
      setAvatarMsg("Foto profil berhasil diperbarui!");
      router.refresh();
    } catch (err) {
      setAvatarMsg(pesanError(err, "avatar"));
    } finally {
      setAvatarUploading(false);
      e.target.value = "";
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pw.a.length < 8) {
      setPwSuccess(false);
      return setPwMsg("Password minimal 8 karakter.");
    }
    if (pw.a !== pw.b) {
      setPwSuccess(false);
      return setPwMsg("Konfirmasi password tidak sama.");
    }
    if (pwSaving) return;
    setPwSaving(true);
    setPwMsg("");
    setPwSuccess(false);

    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: pw.a });
    if (error) {
      setPwSaving(false);
      return setPwMsg(`Gagal: ${pesanError(error)}`);
    }

    // Keluarkan sesi di perangkat lain; sesi di perangkat ini tetap aktif.
    const { error: outErr } = await supabase.auth.signOut({ scope: "others" });
    setPwSaving(false);
    setPw({ a: "", b: "" });
    setPwSuccess(true);
    setPwMsg(
      outErr
        ? `Password berhasil diganti, namun sesi di perangkat lain belum keluar. ${pesanError(
            outErr,
            "signout.others"
          )}`
        : "Password berhasil diganti. Seluruh sesi di perangkat lain telah otomatis dikeluarkan demi keamanan."
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <PageHeader
        title="Pengaturan Akun"
        subtitle="Kelola profil pribadi, preferensi tema antarmuka, dan keamanan kata sandi akun Anda."
        eyebrow="Preferensi Pengguna"
      />

      <div className="space-y-5">
        {/* Profil */}
        <Section
          title="Profil Pengguna"
          icon={User}
          description="Informasi akun dan identitas kerja Anda di Creative Dashboard"
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-sunken border border-line">
            <div className="relative size-16 shrink-0 group">
              <Avatar name={me.nickname} url={me.avatar_url} size={64} className="ring-2 ring-line" />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={avatarUploading}
                aria-label="Ganti foto profil"
                className="absolute inset-0 rounded-full bg-black/40 text-white grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <Camera className="size-5" />
              </button>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-black text-base text-main">{me.full_name}</span>
                <span className="text-xs font-bold text-kobalt">({me.nickname})</span>
              </div>
              <div className="text-xs text-muted mt-0.5">
                {me.job_title || "Anggota Tim"} • <strong className="text-main">{teamName}</strong> • {role}
              </div>
              <div className="text-xs font-mono text-muted mt-1">{me.email}</div>
            </div>
          </div>

          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onAvatar} />

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              className="btn-outline text-xs h-9"
              onClick={() => fileRef.current?.click()}
              disabled={avatarUploading}
            >
              <Camera className="size-3.5" />
              {avatarUploading ? "Mengunggah..." : "Ganti Foto Profil"}
            </button>
            <span className="text-xs text-muted">
              {avatarMsg || "Format JPG/PNG/WebP, otomatis dikompres maks 2 MB."}
            </span>
          </div>
        </Section>

        {/* Tampilan / Tema */}
        <Section
          title="Tema Tampilan"
          icon={Palette}
          description="Pilih preferensi mode warna yang paling nyaman di mata Anda"
        >
          <ThemeSelect />
        </Section>

        {/* Ganti Password */}
        <Section
          title="Keamanan & Ganti Password"
          icon={Lock}
          description="Perbarui kata sandi secara berkala untuk menjaga keamanan akun"
        >
          <form onSubmit={changePassword} className="space-y-4">
            <div>
              <label className="label" htmlFor="pw-baru">
                Password Baru
              </label>
              <input
                id="pw-baru"
                type="password"
                className="input"
                placeholder="Minimal 8 karakter"
                value={pw.a}
                onChange={(e) => setPw({ ...pw, a: e.target.value })}
                autoComplete="new-password"
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="pw-ulang">
                Ulangi Password Baru
              </label>
              <input
                id="pw-ulang"
                type="password"
                className="input"
                placeholder="Ketik ulang password baru Anda"
                value={pw.b}
                onChange={(e) => setPw({ ...pw, b: e.target.value })}
                autoComplete="new-password"
                required
              />
            </div>

            {pwMsg && (
              <div
                role="status"
                aria-live="polite"
                className={`p-3 rounded-xl text-xs font-medium border ${
                  pwSuccess
                    ? "bg-hijau-soft/40 border-hijau/20 text-hijau"
                    : "bg-merah-soft/40 border-merah/20 text-merah"
                }`}
              >
                {pwMsg}
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              <button className="btn-primary text-xs h-9 px-4" disabled={pwSaving}>
                {pwSaving ? "Menyimpan Kata Sandi…" : "Perbarui Password"}
              </button>
            </div>
          </form>
        </Section>
      </div>
    </div>
  );
}
