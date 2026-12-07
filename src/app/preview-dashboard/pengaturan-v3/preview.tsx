"use client";

import { useId, useRef, useState } from "react";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { createClient } from "@/lib/supabase/client";
import { uploadAvatar } from "@/lib/upload";
import { AvatarCropper } from "@/components/spv3/avatar-cropper";
import { pesanError } from "@/lib/errors";
import { validNewPassword } from "@/lib/account-operational";
import Link from "next/link";
import { Camera, Sun, Moon, Lock, Eye, EyeOff, CheckCircle2, Circle, ShieldCheck, Check } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { useAppShellTheme } from "@/components/spv3/app-shell";

type Account = { name: string; nickname: string; job: string; avatar: string | null; email: string; team: string; role: string };

function ThemeThumbnail({ theme }: { theme: "light" | "dark" }) {
  return <div aria-hidden data-spv3={theme} className="flex h-[76px] min-w-0 gap-1.5 rounded-lg border border-[var(--s3-border)] bg-[var(--s3-canvas)] p-2">
    <div className="flex w-5 shrink-0 flex-col items-center gap-1.5 rounded-md bg-[var(--s3-card)] p-1">
      <span className="size-2.5 rounded-sm bg-[var(--s3-brand)]"/>
      <span className="h-1 w-full rounded-full bg-[var(--s3-border)]"/>
      <span className="h-1 w-full rounded-full bg-[var(--s3-border)]"/>
    </div>
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span className="h-2.5 w-2/3 rounded-sm bg-[var(--s3-card)]"/>
      <div className="grid flex-1 grid-cols-2 gap-1.5">
        <span className="flex items-end rounded-md bg-[var(--s3-card)] p-1.5"><span className="h-1 w-3/4 rounded-full bg-[var(--s3-brand)]"/></span>
        <span className="rounded-md bg-[var(--s3-card)]"/>
      </div>
    </div>
  </div>;
}

function PasswordPreview({operational,userId}:{operational:boolean;userId:string}) {
  const id = useId();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const busy=useRef(false);
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState("");
  async function changePassword(){
    if(!operational||busy.current||!validNewPassword(password,confirm))return;
    if(!await askConfirm("Perbarui password akun aktual dan keluarkan sesi perangkat lain?"))return;
    busy.current=true;setSaving(true);setNotice("");let updated=false;
    try{
      const db=createClient();const {data,error}=await db.auth.getUser();
      if(error||data.user?.id!==userId)throw new Error("Sesi akun berubah. Muat ulang halaman.");
      const result=await db.auth.updateUser({password});
      if(result.error)throw result.error;
      updated=true;setPassword("");setConfirm("");setShow(false);
      const out=await db.auth.signOut({scope:"others"});
      setNotice(out.error?"Password berhasil diganti, tetapi pencabutan sesi lain gagal.":"Password berhasil diganti. Sesi refresh perangkat lain dicabut; token akses lama dapat berlaku hingga kedaluwarsa.");
    }catch(err){setNotice(updated?"Password sudah diganti, tetapi status pencabutan sesi lain belum terkonfirmasi.":"Perubahan password belum dapat dikonfirmasi. "+pesanError(err));}
    finally{busy.current=false;setSaving(false);}
  }
  const checks = [{ label: "Minimal 8 karakter", valid: password.length >= 8 }, { label: "Konfirmasi password sama", valid: password.length > 0 && password === confirm }];
  return <section className="s3-surface flex min-w-0 flex-col gap-3 p-3 sm:p-4">
    <h2 className="flex items-center gap-2 border-b border-[var(--s3-border)] pb-3 text-[16px] font-semibold"><Lock className="size-4 text-[var(--s3-muted)]" aria-hidden/>Keamanan akun</h2>
    <p className="text-[12px] text-[var(--s3-muted)]">{operational?"Password baru digunakan pada login berikutnya.":"Gunakan password contoh untuk menguji validasi. Tidak ada perubahan kata sandi di preview."}</p>
    <div className="space-y-1.5">
      <label htmlFor={id+"password"} className="block text-[13px] font-medium">Password baru</label>
      <div className="relative">
        <Input id={id+"password"} type={show?"text":"password"} autoComplete={operational?"new-password":"off"} disabled={saving} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Minimal 8 karakter" className="pr-12"/>
        <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 size-10" onClick={()=>setShow(v=>!v)} aria-label={show?"Sembunyikan password":"Tampilkan password"} aria-pressed={show}>{show?<EyeOff className="size-4"/>:<Eye className="size-4"/>}</Button>
      </div>
    </div>
    <div className="space-y-1.5">
      <label htmlFor={id+"confirm"} className="block text-[13px] font-medium">Konfirmasi password</label>
      <Input id={id+"confirm"} type={show?"text":"password"} autoComplete={operational?"new-password":"off"} disabled={saving} value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Ulangi password baru"/>
    </div>
    <div className="space-y-1.5" aria-live="polite">
      {checks.map(c=><div key={c.label} className="flex items-center gap-2 text-[12px] text-[var(--s3-muted)]">{c.valid?<CheckCircle2 className="size-4 shrink-0 text-[var(--s3-ok)]" aria-hidden/>:<Circle className="size-4 shrink-0" aria-hidden/>}<span>{c.label}</span><span className="sr-only">{c.valid?"Terpenuhi":"Belum terpenuhi"}</span></div>)}
    </div>
    <div className="s3-nested flex items-start gap-2.5 p-3">
      <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-[var(--s3-action-text)]"/>
      <div className="space-y-1"><h3 className="text-[13px] font-semibold">Keamanan sesi</h3><p className="text-[12px] leading-relaxed text-[var(--s3-muted)]">Saat password asli diperbarui, sistem akan mencoba mengeluarkan sesi di perangkat lain.</p></div>
    </div>
    {notice&&<p role="status" className="text-xs">{notice}</p>}
    <Button type="button" disabled={!operational||saving||!validNewPassword(password,confirm)} onClick={changePassword} className="w-full">{saving?"Menyimpan…":"Perbarui password"}</Button>
  </section>;
}

export function SettingsPreview({ account,userId,operational=false }: { account: Account;userId:string;operational?:boolean }) {
  const { theme, setTheme } = useAppShellTheme();
  const {setTheme:setStoredTheme}=useTheme();
  const router=useRouter();
  const fileRef=useRef<HTMLInputElement>(null);
  const uploadBusy=useRef(false);
  const [uploading,setUploading]=useState(false);
  const [avatarNotice,setAvatarNotice]=useState("");
  const [pendingFile,setPendingFile]=useState<File|null>(null);
  const [avatarSrc,setAvatarSrc]=useState(account.avatar);
  function onAvatar(e:React.ChangeEvent<HTMLInputElement>){
    const file=e.target.files?.[0];e.target.value="";
    if(!operational||!file||uploadBusy.current)return;
    if(!/^image\/(jpeg|png|webp|gif)$/.test(file.type)){setAvatarNotice("Hanya gambar JPG, PNG, WebP, atau GIF.");return;}
    setAvatarNotice("");setPendingFile(file);
  }
  /** Foto hasil crop diunggah ke storage lalu disimpan di profiles.avatar_url (set_my_avatar). */
  async function saveCropped(blob:Blob){
    if(uploadBusy.current)return;
    uploadBusy.current=true;setUploading(true);setAvatarNotice("");
    try{
      const db=createClient();const {data,error}=await db.auth.getUser();
      if(error||data.user?.id!==userId)throw new Error("Sesi akun berubah. Muat ulang halaman.");
      const url=await uploadAvatar(new File([blob],"avatar.webp",{type:"image/webp"}),userId);
      const result=await db.rpc("set_my_avatar",{url});
      if(result.error)throw result.error;
      // Pastikan benar-benar tersimpan di database, bukan hanya tampil di browser.
      const check=await db.from("profiles").select("avatar_url").eq("id",userId).single();
      if(check.error||check.data?.avatar_url!==url)throw new Error("Foto belum tersimpan di database.");
      setAvatarSrc(url);setPendingFile(null);
      window.dispatchEvent(new Event("mrbob:profile-changed"));
      setAvatarNotice("Foto profil tersimpan.");router.refresh();
    }catch(err){setAvatarNotice("Foto profil belum tersimpan. "+pesanError(err,"avatar"));}
    finally{uploadBusy.current=false;setUploading(false);}
  }
  return <div className="mx-auto w-full max-w-[640px] min-w-0 space-y-3 pb-3">
    <PageHeader title="Pengaturan" date="Preferensi dan keamanan akun" indicator={<PreviewIndicator>{operational?"OPERASIONAL":"PRATINJAU"}</PreviewIndicator>}/>
    <div className="flex min-w-0 flex-col gap-3">
        <section className="s3-surface min-w-0 space-y-3 p-3 sm:p-4">
          <h2 className="text-[16px] font-semibold">Profil pengguna</h2>
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={account.nickname} src={avatarSrc} size={56}/>
            <div className="min-w-0 flex-1 space-y-0.5"><h3 className="break-words text-[15px] font-semibold">{account.name || account.nickname}</h3><p className="break-words text-[12px] text-[var(--s3-muted)]">{account.job || "Anggota Tim"}</p><p className="break-all text-[12px] text-[var(--s3-muted)]">{account.email}</p></div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={onAvatar}/>
            <Button type="button" variant="secondary" size="sm" disabled={!operational||uploading} onClick={()=>fileRef.current?.click()}><Camera className="size-4"/>{uploading?"Mengunggah…":"Ganti foto profil"}</Button>
            <AvatarCropper file={pendingFile} busy={uploading} onCancel={()=>setPendingFile(null)} onDone={b=>void saveCropped(b)}/>{avatarNotice&&<p role="status" className="w-full text-xs">{avatarNotice}</p>}
          </div>
          <div className="space-y-2 border-t border-[var(--s3-border)] pt-3 text-[13px]">
            { [{label:"Tim",value:account.team},{label:"Role",value:account.role}].map(r=><div key={r.label} className="flex flex-wrap items-baseline justify-between gap-2"><span className="text-[var(--s3-muted)]">{r.label}</span><span className="break-words font-medium">{r.value}</span></div>) }
          </div>
        </section>
        <section className="s3-surface min-w-0 space-y-3 p-3 sm:p-4">
          <h2 className="text-[16px] font-semibold">Tema tampilan</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {(["light","dark"] as const).map(t=>{
              const active=theme===t;
              const Icon=t==="light"?Sun:Moon;
              return <button key={t} type="button" aria-pressed={active} onClick={()=>{setTheme(t);if(operational)setStoredTheme(t);}} className={"s3-focus min-w-0 cursor-pointer space-y-2 rounded-xl border p-2 text-left transition-colors "+(active?"border-[var(--s3-brand)] bg-[var(--s3-soft)]":"border-[var(--s3-border)] hover:bg-[var(--s3-nested)]")}>
                <ThemeThumbnail theme={t}/>
                <span className="flex items-center justify-center gap-1.5 text-[12px] font-medium"><Icon className="size-3.5 shrink-0" aria-hidden/>{t==="light"?"Light":"Dark"}{active&&<Check className="size-3.5 shrink-0 text-[var(--s3-action-text)]" aria-hidden/>}</span>
              </button>;
            })}
          </div>
          <p className="text-[11px] text-[var(--s3-muted)]">{operational?"Tema disimpan sebagai preferensi browser ini.":"Tema berlaku pada sesi preview, bukan preferensi akun aktif."}</p>
        </section>
      <PasswordPreview operational={operational} userId={userId}/>
    </div>
  </div>;
}
