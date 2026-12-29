/**
 * Video QC yang disimpan di perangkat lewat service worker (public/creative-sw.js).
 * Semua fungsi di sini boleh gagal: pemanggil memutar langsung dari R2 seperti biasa.
 */
export type LocalVideo = { src: string; fileUrl: string; size: number; chunk: number; have: number[] };

const PATH = "/qc-video-local/";
const localUrl = (action: string, fileUrl: string) => `${PATH}${action}?url=${encodeURIComponent(fileUrl)}`;

/** Potongan berikutnya: dari posisi putar ke depan dulu, lalu bagian awal yang belum ada. */
export function nextChunk(done: ReadonlySet<number>, total: number, playhead: number, ahead = Infinity): number | null {
  const start = Math.max(0, Math.min(playhead, total - 1));
  for (let i = start; i < total && i - start < ahead; i++) if (!done.has(i)) return i;
  if (ahead !== Infinity) return null;
  for (let i = 0; i < start; i++) if (!done.has(i)) return i;
  return null;
}

async function workerControls(): Promise<boolean> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || !window.isSecureContext) return false;
  const sw = navigator.serviceWorker;
  if (sw.controller) return true;
  await sw.register("/creative-sw.js", { scope: "/", updateViaCache: "none" });
  if (sw.controller) return true;
  return new Promise((resolve) => {
    const finish = () => { clearTimeout(timer); sw.removeEventListener("controllerchange", finish); resolve(Boolean(sw.controller)); };
    const timer = setTimeout(finish, 2000);
    sw.addEventListener("controllerchange", finish);
  });
}

export async function prepareLocalVideo(fileUrl: string): Promise<LocalVideo | null> {
  try {
    if (!(await workerControls())) return null;
    const res = await fetch(localUrl("info", fileUrl), { cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const j = (await res.json()) as { local?: boolean; size?: number; chunk?: number; have?: number[] };
    if (!j.local || !j.size || !j.chunk) return null;
    return { src: localUrl("play", fileUrl), fileUrl, size: j.size, chunk: j.chunk, have: j.have ?? [] };
  } catch {
    return null;
  }
}

/** Satu koneksi ke R2 jauh lebih lambat dari internet pengguna, jadi beberapa potongan diambil bersamaan. */
const PARALLEL = 4;
/** Di HP/mode hemat data hanya beberapa detik ke depan yang diambil, bukan seluruh video. */
const MOBILE_AHEAD = 16;

/** Unduh video di latar belakang, mendahului posisi putar. Mengembalikan fungsi untuk berhenti. */
export function prefetchLocalVideo(video: LocalVideo, progress: () => number): () => void {
  const stop = new AbortController();
  const total = Math.ceil(video.size / video.chunk);
  const taken = new Set(video.have);
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const ahead = saveData || window.matchMedia("(pointer: coarse)").matches ? MOBILE_AHEAD : Infinity;
  let failures = 0;
  const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
  const run = async () => {
    while (!stop.signal.aborted && failures < 8 && taken.size < total) {
      const i = nextChunk(taken, total, Math.floor(progress() * total), ahead);
      if (i === null) { await pause(500); continue; }
      taken.add(i);
      try {
        const res = await fetch(`${localUrl("chunk", video.fileUrl)}&i=${i}`, { cache: "no-store", signal: stop.signal });
        if (!res.ok) throw new Error("chunk");
        failures = 0;
      } catch {
        taken.delete(i);
        if (stop.signal.aborted) return;
        failures += 1;
        await pause(1000);
      }
    }
  };
  for (let n = 0; n < PARALLEL; n++) void run();
  return () => stop.abort();
}
