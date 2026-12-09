import { NextRequest, NextResponse } from "next/server";
import { extractDriveId } from "@/lib/qc";
import { boundedRange } from "@/lib/qc-stream-range";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Proxy video Google Drive untuk pemutar QC Auto-Sync.
 *
 * Kenapa range dibatasi per potongan:
 * - Chrome/Edge membuka video dengan `Range: bytes=0-` (tanpa batas akhir).
 *   Untuk file besar (>100 MB) Google Drive membalas permintaan seperti itu
 *   dengan halaman HTML "tidak dapat memindai virus", bukan byte video,
 *   sehingga pemutar gagal dan jatuh ke Mode Drive. Safari meminta potongan
 *   kecil sejak awal, makanya di Safari tetap lancar.
 * - Dengan selalu meminta potongan berukuran tetap, Google mengirim byte video
 *   langsung dan browser otomatis meminta potongan berikutnya. Setiap fungsi
 *   serverless juga selesai cepat, jadi tidak kena batas waktu Vercel.
 */
const MAX_ATTEMPTS = 3;
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function downloadUrl(fileUrl: string | null, id: string): URL {
  const url = new URL("https://drive.usercontent.google.com/download");
  url.searchParams.set("id", id);
  url.searchParams.set("export", "download");
  url.searchParams.set("authuser", "0");
  if (fileUrl) {
    try {
      const key = new URL(fileUrl).searchParams.get("resourcekey");
      if (key && /^[A-Za-z0-9_-]{1,200}$/.test(key)) url.searchParams.set("resourcekey", key);
    } catch {
      /* abaikan */
    }
  }
  return url;
}

/** Ambil parameter konfirmasi dari halaman peringatan virus Google Drive. */
function confirmUrl(html: string, original: URL): URL | null {
  const fields = new Map<string, string>();
  for (const tag of html.match(/<input\b[^>]*>/gi) ?? []) {
    const name = tag.match(/\bname\s*=\s*["']([^"']+)["']/i)?.[1];
    const value = tag.match(/\bvalue\s*=\s*["']([^"']*)["']/i)?.[1];
    if (name && value && /^(id|confirm|uuid|at|resourcekey)$/.test(name) && /^[A-Za-z0-9_\-:.]{1,400}$/.test(value)) {
      fields.set(name, value);
    }
  }
  const confirm = fields.get("confirm") ?? html.match(/[?&]confirm=([0-9A-Za-z_-]+)/)?.[1];
  if (!confirm) return null;
  if (fields.has("id") && fields.get("id") !== original.searchParams.get("id")) return null;
  const url = new URL(original);
  url.searchParams.set("confirm", confirm);
  for (const key of ["uuid", "at", "resourcekey"]) {
    const v = fields.get(key);
    if (v) url.searchParams.set(key, v);
  }
  return url;
}

function isHtml(res: Response) {
  return (res.headers.get("content-type") || "").includes("text/html");
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchVideo(base: URL, range: string, signal: AbortSignal): Promise<Response | { error: string; status: number }> {
  let lastError = { error: "Google Drive tidak mengirim video.", status: 502 };
  let target = base;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    if (attempt > 0) await sleep(300 * attempt);
    const res = await fetch(target, {
      headers: { "User-Agent": UA, Range: range, "Accept-Encoding": "identity", Accept: "*/*" },
      redirect: "follow",
      cache: "no-store",
      signal,
    });

    if (isHtml(res)) {
      const html = (await res.text()).slice(0, 300_000);
      const next = confirmUrl(html, base);
      if (next) {
        target = next; // coba lagi dengan token konfirmasi
      } else {
        target = base;
        lastError = {
          error: "Google Drive mengirim halaman, bukan video. Pastikan file dibagikan 'Siapa saja yang memiliki link'.",
          status: 415,
        };
      }
      continue;
    }

    if (res.status === 429 || res.status >= 500) {
      await res.body?.cancel();
      lastError = { error: `Google Drive sedang membatasi unduhan (${res.status}).`, status: res.status === 429 ? 429 : 502 };
      continue;
    }

    return res;
  }
  return lastError;
}

export async function GET(req: NextRequest) {
  const urlParam = req.nextUrl.searchParams.get("url");
  const idParam = req.nextUrl.searchParams.get("id");
  if (!urlParam && !idParam) {
    return new NextResponse("Missing url or id parameter", { status: 400 });
  }

  const driveId = (urlParam && extractDriveId(urlParam)) || (idParam && /^[A-Za-z0-9_-]{10,}$/.test(idParam) ? idParam : null);
  if (!driveId) {
    return new NextResponse("Link bukan file Google Drive", { status: 400 });
  }

  const range = boundedRange(req.headers.get("range"));
  if (!range) {
    return new NextResponse("Range tidak valid", { status: 416 });
  }

  try {
    const result = await fetchVideo(downloadUrl(urlParam, driveId), range, req.signal);
    if (!(result instanceof Response)) {
      console.warn("qc-stream", result.status, result.error);
      return new NextResponse(result.error, { status: result.status, headers: { "Cache-Control": "no-store" } });
    }
    const res = result;

    if (res.status === 416) {
      const headers = new Headers({ "Cache-Control": "no-store" });
      const cr = res.headers.get("content-range");
      if (cr) headers.set("Content-Range", cr);
      await res.body?.cancel();
      return new NextResponse(null, { status: 416, headers });
    }

    if (!res.ok) {
      await res.body?.cancel();
      const msg =
        res.status === 401 || res.status === 403
          ? "Google Drive menolak akses. Pastikan file dibagikan 'Siapa saja yang memiliki link'."
          : `Google Drive gagal mengirim video (${res.status}).`;
      console.warn("qc-stream", res.status);
      return new NextResponse(msg, { status: res.status === 404 ? 404 : res.status === 401 || res.status === 403 ? 403 : 502 });
    }

    let contentType = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!contentType.startsWith("video/")) {
      const disposition = res.headers.get("content-disposition") || "";
      const ext = disposition.match(/\.(mp4|m4v|mov|webm|ogg)(?=["';\s]|$)/i)?.[1]?.toLowerCase();
      contentType =
        ({ mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", ogg: "video/ogg" } as Record<string, string>)[
          ext ?? ""
        ] ?? "video/mp4";
    }

    const headers = new Headers({
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    });
    const contentRange = res.headers.get("content-range");
    if (contentRange) headers.set("Content-Range", contentRange);
    const contentLength = res.headers.get("content-length");
    if (contentLength) headers.set("Content-Length", contentLength);

    return new NextResponse(res.body, { status: res.status === 206 || contentRange ? 206 : res.status, headers });
  } catch {
    if (req.signal.aborted) return new NextResponse(null, { status: 499 });
    return new NextResponse("Failed to stream video", { status: 502 });
  }
}
