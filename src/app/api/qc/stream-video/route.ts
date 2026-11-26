import { NextRequest, NextResponse } from "next/server";
import { extractDriveId } from "@/lib/qc";

export async function GET(req: NextRequest) {
  const urlParam = req.nextUrl.searchParams.get("url");
  const idParam = req.nextUrl.searchParams.get("id");

  if (!urlParam && !idParam) {
    return new NextResponse("Missing url or id parameter", { status: 400 });
  }

  let targetUrl = urlParam || "";
  let driveId = idParam;

  if (targetUrl) {
    const extracted = extractDriveId(targetUrl);
    if (extracted) {
      driveId = extracted;
    }
  }

  if (driveId) {
    targetUrl = `https://drive.usercontent.google.com/download?id=${driveId}&export=download`;
  }

  const range = req.headers.get("range");
  const fetchHeaders: HeadersInit = {
    "User-Agent":
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  };
  if (range) {
    fetchHeaders["Range"] = range;
  }

  try {
    let res = await fetch(targetUrl, {
      headers: fetchHeaders,
      redirect: "follow",
    });

    // Check if Google Drive returned a confirmation warning page for large files
    const cType = res.headers.get("content-type") || "";
    if (driveId && cType.includes("text/html")) {
      const html = await res.text();
      const confirmMatch =
        html.match(/name="confirm"\s+value="([^"]+)"/) ||
        html.match(/confirm=([0-9A-Za-z_]+)/) ||
        html.match(/confirm=([0-9A-Za-z_]+)&/);
      if (confirmMatch) {
        const confirmToken = confirmMatch[1];
        const confirmUrl = `https://drive.usercontent.google.com/download?id=${driveId}&export=download&confirm=${confirmToken}`;
        res = await fetch(confirmUrl, {
          headers: fetchHeaders,
          redirect: "follow",
        });
      } else {
        return new NextResponse("Not a direct streamable file", { status: 415 });
      }
    }

    if (!res.ok && res.status !== 206) {
      return new NextResponse(res.statusText, { status: res.status });
    }

    const contentType = res.headers.get("content-type") || "video/mp4";
    if (contentType.includes("text/html")) {
      return new NextResponse("Not a direct video stream", { status: 415 });
    }

    const responseHeaders = new Headers();
    responseHeaders.set("Content-Type", contentType.includes("video") ? contentType : "video/mp4");
    responseHeaders.set("Accept-Ranges", "bytes");
    responseHeaders.set("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");

    const contentRange = res.headers.get("content-range");
    if (contentRange) responseHeaders.set("Content-Range", contentRange);

    const contentLength = res.headers.get("content-length");
    if (contentLength) responseHeaders.set("Content-Length", contentLength);

    return new NextResponse(res.body, {
      status: contentRange || res.status === 206 ? 206 : res.status,
      headers: responseHeaders,
    });
  } catch (err) {
    return new NextResponse("Failed to stream video", { status: 500 });
  }
}
