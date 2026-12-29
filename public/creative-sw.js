/* Halaman dan data dashboard tetap network-only. Satu-satunya yang disimpan: potongan video QC (lihat bawah). */
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
function safeTarget(value) {
  try {
    const target = new URL(typeof value === "string" ? value : "/", self.location.origin);
    if (target.origin === self.location.origin && (target.pathname === "/" || target.pathname.startsWith("/preview-dashboard/"))) return target.href;
  } catch {}
  return self.location.origin + "/";
}
self.addEventListener("push", event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch {}
  const title = typeof data.title === "string" ? data.title.slice(0, 70) : "Notifikasi";
  const body = typeof data.body === "string" ? data.body.slice(0, 200) : "Ada aktivitas baru. Buka dashboard untuk melihat detail.";
  event.waitUntil(self.registration.showNotification(title, {
    body, icon: "/pwa-icon.png", tag: typeof data.id === "string" ? data.id.slice(0, 100) : "creative-update",
    data: { url: safeTarget(data.url) }
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = safeTarget(event.notification.data?.url);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin) {
        try { await client.navigate(target); await client.focus(); return; } catch {}
      }
    }
    await self.clients.openWindow(target);
  })());
});

/*
 * Video QC lokal: pemutar meminta /qc-video-local/play, worker ini mengambil potongan 1 MB dari R2
 * dan menyimpannya di perangkat, sehingga bagian yang sudah termuat tidak diunduh ulang.
 * Izin tetap dicek server: /info selalu memanggil /api/qc/video-url sebelum video dipakai.
 */
const QCV_PATH = "/qc-video-local/";
const QCV_CACHE = "qc-video-v1";
const QCV_CHUNK = 1024 * 1024;
const QCV_MAX_VIDEO = 600 * QCV_CHUNK; // lebih besar dari ini: putar langsung tanpa disimpan
const QCV_MAX_TOTAL = 1024 * QCV_CHUNK; // total simpanan per perangkat
const QCV_MAX_AGE = 7 * 24 * 3600 * 1000;
const qcvLinks = new Map(); // key -> { url, at }
const qcvInflight = new Map(); // key:index -> Promise<ArrayBuffer>

const qcvMetaUrl = key => QCV_PATH + "meta/" + key;
const qcvDataUrl = (key, i) => QCV_PATH + "data/" + key + "/" + i;
function qcvKey(fileUrl) {
  try {
    const key = new URL(fileUrl).searchParams.get("qcv") || "";
    return /^qc\/[0-9a-f-]{36}\/[0-9a-f-]{36}-[A-Za-z0-9._-]{1,110}$/.test(key) ? key : null;
  } catch { return null; }
}
async function qcvLink(fileUrl, key, fresh) {
  const known = qcvLinks.get(key);
  if (!fresh && known && Date.now() - known.at < 5 * 3600 * 1000) return known.url;
  const res = await fetch("/api/qc/video-url?url=" + encodeURIComponent(fileUrl), { cache: "no-store" });
  const url = res.ok ? (await res.json()).url : null;
  if (!url) { qcvLinks.delete(key); throw new Error("qc-video-link"); }
  qcvLinks.set(key, { url, at: Date.now() });
  return url;
}
async function qcvMeta(cache, key) {
  const hit = await cache.match(qcvMetaUrl(key));
  return hit ? hit.json() : null;
}
const qcvSaveMeta = (cache, key, meta) => cache.put(qcvMetaUrl(key), Response.json(meta)).catch(() => {});

/** Buang video lama (7 hari) dan yang paling lama tidak dibuka bila total melewati batas. */
async function qcvTrim(cache, keepKey, needed) {
  const paths = (await cache.keys()).map(r => new URL(r.url).pathname);
  const videos = [];
  for (const path of paths) {
    if (!path.startsWith(QCV_PATH + "meta/")) continue;
    const key = path.slice((QCV_PATH + "meta/").length);
    if (key !== keepKey) videos.push({ key, ...(await qcvMeta(cache, key)) });
  }
  videos.sort((a, b) => b.used - a.used);
  let total = needed;
  for (const v of videos) {
    if (Date.now() - v.used < QCV_MAX_AGE && total + v.size <= QCV_MAX_TOTAL) { total += v.size; continue; }
    const own = QCV_PATH + "data/" + v.key + "/";
    await Promise.all(paths.filter(path => path.startsWith(own)).map(path => cache.delete(path)));
    await cache.delete(qcvMetaUrl(v.key));
  }
  return paths;
}
async function qcvInfo(fileUrl, key) {
  const url = await qcvLink(fileUrl, key, true);
  const cache = await caches.open(QCV_CACHE);
  let meta = await qcvMeta(cache, key);
  if (!meta) {
    // Content-Range tidak dibuka CORS R2, jadi ukuran dibaca dari Content-Length lalu unduhan dihentikan.
    const stop = new AbortController();
    const res = await fetch(url, { signal: stop.signal, cache: "no-store" });
    meta = { size: Number(res.headers.get("content-length")), type: res.headers.get("content-type") || "video/mp4" };
    stop.abort();
    if (!res.ok || !(meta.size > 0)) throw new Error("qc-video-size");
  }
  if (meta.size > QCV_MAX_VIDEO) return Response.json({ local: false });
  meta.used = Date.now();
  const paths = await qcvTrim(cache, key, meta.size);
  await qcvSaveMeta(cache, key, meta);
  const own = QCV_PATH + "data/" + key + "/";
  return Response.json({ local: true, size: meta.size, chunk: QCV_CHUNK, have: paths.filter(p => p.startsWith(own)).map(p => Number(p.slice(own.length))) });
}
function qcvChunk(cache, fileUrl, key, size, i) {
  const id = key + ":" + i;
  const running = qcvInflight.get(id);
  if (running) return running;
  const job = (async () => {
    const hit = await cache.match(qcvDataUrl(key, i));
    if (hit) return hit.arrayBuffer();
    const start = i * QCV_CHUNK;
    const end = Math.min(start + QCV_CHUNK, size) - 1;
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await fetch(await qcvLink(fileUrl, key, attempt > 0), { headers: { Range: `bytes=${start}-${end}` }, cache: "no-store" });
        if (res.status !== 206) throw new Error("qc-video-range");
        const bytes = await res.arrayBuffer();
        if (bytes.byteLength !== end - start + 1) throw new Error("qc-video-length");
        // Penyimpanan penuh tidak boleh menghentikan pemutaran.
        await cache.put(qcvDataUrl(key, i), new Response(bytes.slice(0))).catch(() => {});
        return bytes;
      } catch (error) {
        if (attempt >= 2) throw error;
        await new Promise(done => setTimeout(done, 400 * (attempt + 1)));
      }
    }
  })();
  qcvInflight.set(id, job);
  const clear = () => qcvInflight.delete(id);
  job.then(clear, clear);
  return job;
}
async function qcvPlay(request, fileUrl, key) {
  const cache = await caches.open(QCV_CACHE);
  const meta = await qcvMeta(cache, key);
  if (!meta) return new Response(null, { status: 404 });
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") || "bytes=0-");
  if (!range || (!range[1] && !range[2])) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${meta.size}` } });
  const start = range[1] ? Number(range[1]) : Math.max(0, meta.size - Number(range[2]));
  const wanted = range[1] && range[2] ? Math.min(Number(range[2]), meta.size - 1) : meta.size - 1;
  if (start >= meta.size || wanted < start) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${meta.size}` } });
  const i = Math.floor(start / QCV_CHUNK);
  const end = Math.min(wanted, (i + 1) * QCV_CHUNK - 1);
  const bytes = await qcvChunk(cache, fileUrl, key, meta.size, i);
  const body = bytes.slice(start - i * QCV_CHUNK, end - i * QCV_CHUNK + 1);
  return new Response(body, { status: 206, headers: {
    "Content-Type": meta.type, "Content-Length": String(body.byteLength), "Accept-Ranges": "bytes",
    "Content-Range": `bytes ${start}-${end}/${meta.size}`, "Cache-Control": "no-store"
  } });
}
async function qcvWarm(fileUrl, key, i) {
  const cache = await caches.open(QCV_CACHE);
  const meta = await qcvMeta(cache, key);
  if (!meta || !Number.isInteger(i) || i < 0 || i * QCV_CHUNK >= meta.size) return new Response(null, { status: 404 });
  await qcvChunk(cache, fileUrl, key, meta.size, i);
  return new Response(null, { status: 204 });
}
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(QCV_PATH) || event.request.method !== "GET") return;
  const fileUrl = url.searchParams.get("url") || "";
  const key = qcvKey(fileUrl);
  const action = url.pathname.slice(QCV_PATH.length);
  const run = !key ? null
    : action === "info" ? qcvInfo(fileUrl, key)
    : action === "play" ? qcvPlay(event.request, fileUrl, key)
    : action === "chunk" ? qcvWarm(fileUrl, key, Number(url.searchParams.get("i")))
    : null;
  event.respondWith(run ? run.catch(() => new Response(null, { status: 502 })) : new Response(null, { status: 404 }));
});
