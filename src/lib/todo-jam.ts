/** "10", "10.00", "10:30", "1030", "9.5" → "HH:mm". null = kosong, undefined = tidak valid. */
export function parseJam(s: string): string | null | undefined {
  const v = s.trim();
  if (!v) return null;
  const m = /^\d{3,4}$/.test(v)
    ? [v, v.slice(0, -2), v.slice(-2)]
    : v.match(/^(\d{1,2})(?:[.:,\s](\d{1,2}))?$/);
  if (!m) return undefined;
  const h = Number(m[1]);
  const mi = m[2] === undefined ? 0 : m[2].length === 1 ? Number(m[2]) * 10 : Number(m[2]);
  if (h > 23 || mi > 59) return undefined;
  return `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`;
}

/** "10:00:00" → "10.00" (tampilan ala Indonesia). */
export const jamLabel = (t: string | null | undefined) => (t ? t.slice(0, 5).replace(":", ".") : "");
