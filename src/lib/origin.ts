/** Origin ada tapi beda host → permintaan lintas situs (CSRF), tolak. Origin kosong diizinkan. */
export function originDitolak(origin: string | null, host: string | null): boolean {
  if (!origin) return false;
  if (!host) return true;
  try {
    return new URL(origin).host.toLowerCase() !== host.toLowerCase();
  } catch {
    return true;
  }
}
