/**
 * Pemohon request (tim lain) masuk cukup dengan email, tanpa password (keputusan Owner 8 Des 2026).
 * Email disimpan di cookie httpOnly perangkat itu; dipakai mengisi form dan melacak request.
 */
export const PEMOHON_COOKIE = "pemohon_email";
export const PEMOHON_MAX_AGE = 60 * 60 * 24 * 180; // 180 hari

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Email dirapikan (huruf kecil, tanpa spasi); null bila tidak valid. */
export function rapikanEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length < 6 || email.length > 200 || !EMAIL_RE.test(email)) return null;
  return email;
}
