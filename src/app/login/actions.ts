"use server";
import { redirect } from "next/navigation";
import { previewRoleHome } from "@/lib/preview-navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { loginSchema } from "@/lib/validasi/login";
import { clientIp, loginEmailLimiter, loginIpLimiter } from "@/lib/rate-limit";

const SALAH = "Email atau password salah.";
const TERLALU_BANYAK = "Terlalu banyak percobaan, coba lagi 15 menit lagi.";

// Login lewat server action, jadi Supabase melihat IP server (Vercel), bukan IP pengguna.
// Karena itu ada pembatas tambahan di sini: 5 gagal / 15 menit per email dan
// 20 gagal / 15 menit per IP (disimpan di memori, per instance; lihat src/lib/rate-limit.ts).
export async function login(_: { error: string }, form: FormData) {
  const ip = clientIp(await headers());
  const ipKey = `ip:${ip}`;
  if (loginIpLimiter.blocked(ipKey)) return { error: TERLALU_BANYAK };

  const parsed = loginSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) {
    loginIpLimiter.fail(ipKey);
    return { error: SALAH };
  }
  const { email, password } = parsed.data;
  const emailKey = `email:${email}`;
  if (loginEmailLimiter.blocked(emailKey)) return { error: TERLALU_BANYAK };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.status === 429) {
      console.error("[login] rate limit Supabase", error.code);
      return { error: TERLALU_BANYAK };
    }
    loginEmailLimiter.fail(emailKey);
    loginIpLimiter.fail(ipKey);
    return { error: SALAH };
  }
  loginEmailLimiter.reset(emailKey);
  if (data.user) {
    const { data: profile } = await supabase.from("profiles").select("role,active,qa_only").eq("id",data.user.id).maybeSingle();
    if(profile?.active&&profile.qa_only)redirect("/preview-dashboard/qc-v3?mode=operasional");
    if (profile?.active && ["super_admin","leader","member"].includes(profile.role)) redirect(previewRoleHome(profile.role));
  }
  redirect("/");
}
