import "server-only";
import { QUICK_USERS, findQuickUser, type QuickUser } from "@/lib/quick-login-users";

// LOGIN CEPAT (MODE UJI): masuk tanpa password lewat klik nama, ke akun yang SUDAH ADA.
// Env flag = saklar mati-hidup. Tanpa env, fitur mati total dan tidak ada jejak di halaman.
// Hanya untuk Preview/lokal; production selalu ditolak, termasuk flag lama ALLOW_PRODUCTION.

export const QUICK_LOGIN_MIN_PASSWORD = 16;
export const QUICK_LOGIN_OFF = "Login cepat tidak aktif";

/** nickname (huruf kecil) -> email, dari env server-only QUICK_LOGIN_ACCOUNTS (JSON). Rusak/kosong = {}. */
function parseAccounts(): Record<string, string> {
  const raw = process.env.QUICK_LOGIN_ACCOUNTS;
  if (!raw) return {};
  try {
    const obj: unknown = JSON.parse(raw);
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v !== "string") return {}; // satu entri rusak = seluruh peta dianggap rusak
      const email = v.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return {};
      out[k.trim().toLowerCase()] = email;
    }
    return out;
  } catch {
    return {};
  }
}

export function quickLoginEnabled(): boolean {
  const env = process.env;
  if (env.ENABLE_QUICK_LOGIN !== "true") return false;
  if ((env.QUICK_LOGIN_PASSWORD ?? "").length < QUICK_LOGIN_MIN_PASSWORD) return false;
  // Fail closed untuk production, termasuk build self-hosted tanpa metadata Vercel.
  const prod = env.VERCEL_ENV === "production" || env.VERCEL_TARGET_ENV === "production" ||
    (env.NODE_ENV === "production" && env.VERCEL_ENV !== "preview");
  if (prod) return false;
  // Harus ada minimal satu akun yang dikenal di peta.
  return QUICK_USERS.some((u) => parseAccounts()[u.nickname.toLowerCase()]);
}

/** Akun yang boleh ditampilkan: hanya yang nickname-nya ada di QUICK_LOGIN_ACCOUNTS. Kosong bila fitur nonaktif. */
export function quickLoginUsers(): QuickUser[] {
  if (!quickLoginEnabled()) return [];
  const acc = parseAccounts();
  return QUICK_USERS.filter((u) => acc[u.nickname.toLowerCase()]);
}

/** Email untuk nickname yang ada di allowlist DAN di env; selain itu undefined. */
export function quickLoginEmail(nickname: unknown): string | undefined {
  const u = findQuickUser(nickname);
  return u ? parseAccounts()[u.nickname.toLowerCase()] : undefined;
}

/** Password bersama. Hanya dipanggil dari server action setelah quickLoginEnabled() true. */
export function quickLoginPassword(): string {
  return process.env.QUICK_LOGIN_PASSWORD ?? "";
}
