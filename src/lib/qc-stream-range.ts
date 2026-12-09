export const QC_STREAM_CHUNK = 8 * 1024 * 1024; // 8 MB

/** Ubah Range dari browser menjadi range berbatas maksimal QC_STREAM_CHUNK byte. */
export function boundedRange(range: string | null): string | null {
  if (!range) return `bytes=0-${QC_STREAM_CHUNK - 1}`;
  const m = range.trim().match(/^bytes=(\d*)-(\d*)$/);
  if (!m) return null;
  const [, startRaw, endRaw] = m;
  if (startRaw === "") {
    // Suffix range: N byte terakhir.
    const n = Number(endRaw);
    if (!Number.isSafeInteger(n) || n <= 0) return null;
    return `bytes=-${Math.min(n, QC_STREAM_CHUNK)}`;
  }
  const start = Number(startRaw);
  if (!Number.isSafeInteger(start)) return null;
  const maxEnd = start + QC_STREAM_CHUNK - 1;
  if (endRaw === "") return `bytes=${start}-${maxEnd}`;
  const end = Number(endRaw);
  if (!Number.isSafeInteger(end) || end < start) return null;
  return `bytes=${start}-${Math.min(end, maxEnd)}`;
}
