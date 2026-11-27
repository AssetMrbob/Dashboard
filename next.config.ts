import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/** Origin Supabase dari env, mis. https://xxxx.supabase.co (kosong bila env belum diisi). */
function supabaseOrigins() {
  try {
    const u = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return { http: u.origin, ws: `wss://${u.host}` };
  } catch {
    return { http: "", ws: "" };
  }
}

function contentSecurityPolicy() {
  const sb = supabaseOrigins();
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // Next.js menyisipkan skrip inline untuk hidrasi; 'unsafe-eval' hanya untuk HMR saat development.
    "script-src": ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])],
    // BlockNote/Mantine memakai style inline.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", sb.http],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", sb.http, sb.ws, ...(isDev ? ["ws:"] : [])],
    // Pratinjau file Google Drive di halaman QC (alamat /file/d/ID/preview). Hanya Drive.
    "frame-src": ["https://drive.google.com"],
    "frame-ancestors": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
  };
  return Object.entries(directives)
    .map(([k, v]) => [k, ...v.filter(Boolean)].join(" "))
    .join("; ");
}

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy() },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  // Thumbnail postingan (halaman Performa): diambil lewat server gambar Next, jadi CSP img-src
  // tetap 'self'. Hanya server gambar Instagram & TikTok. Link aslinya kedaluwarsa, jadi
  // hasilnya disimpan lama di cache.
  images: {
    minimumCacheTTL: 2678400, // 31 hari
    remotePatterns: ["**.cdninstagram.com", "**.fbcdn.net", "**.tiktokcdn.com", "**.tiktokcdn-us.com", "**.tiktokcdn-eu.com"].map(
      (hostname) => ({ protocol: "https" as const, hostname })
    ),
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
