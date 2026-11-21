"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PESAN_UMUM, pesanError } from "@/lib/errors";
import { clientIp, loginIpLimiter } from "@/lib/rate-limit";
import { QUICK_LOGIN_OFF, quickLoginEmail, quickLoginEnabled, quickLoginPassword } from "@/lib/quick-login";

// LOGIN CEPAT (MODE UJI). Menerima NICKNAME (allowlist), bukan email; email dicari di env server. Setiap aksi memeriksa quickLoginEnabled() PERTAMA, sebelum
// menyentuh header, Supabase, atau apa pun. Password dibaca di server saja.
type Hasil = { error: string };

const TIDAK_DIKENAL = "Akun tidak dikenal.";
const TERLALU_BANYAK = "Terlalu banyak percobaan, coba lagi 15 menit lagi.";
const GAGAL = "Login cepat gagal. Pastikan password 10 akun sudah disamakan (lihat SETUP.md).";

async function masuk(nickname: unknown, keluarDulu: boolean): Promise<Hasil> {
  if (!quickLoginEnabled()) return { error: QUICK_LOGIN_OFF };

  const email = quickLoginEmail(nickname);
  if (!email) return { error: TIDAK_DIKENAL };

  const ipKey = `quick:${clientIp(await headers())}`;
  if (loginIpLimiter.blocked(ipKey)) return { error: TERLALU_BANYAK };

  const supabase = await createClient();
  // scope "local": hanya sesi di browser ini yang berakhir, bukan sesi orang lain yang memakai akun yang sama.
  if (keluarDulu) await supabase.auth.signOut({ scope: "local" });

  const { error } = await supabase.auth.signInWithPassword({ email, password: quickLoginPassword() });
  if (error) {
    loginIpLimiter.fail(ipKey);
    const pesan = error.status === 429 ? TERLALU_BANYAK : pesanError(error, "quick-login");
    // Sesi lama sudah dikeluarkan: kembali ke halaman login supaya tidak menggantung.
    if (keluarDulu) redirect("/login");
    return { error: pesan === PESAN_UMUM ? GAGAL : pesan };
  }
  loginIpLimiter.reset(ipKey);
  revalidatePath("/", "layout");
  redirect("/");
}

/** Masuk sebagai akun terpilih (dari halaman login). */
export async function quickLogin(nickname: string): Promise<Hasil> {
  return masuk(nickname, false);
}

/** Ganti ke akun lain (dari dalam aplikasi). */
export async function switchUser(nickname: string): Promise<Hasil> {
  return masuk(nickname, true);
}
