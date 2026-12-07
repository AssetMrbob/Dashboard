"use client";
import { useEffect } from "react";

const KEY = "mrbob:chunk-reload";

/** Versi baru baru saja di-deploy dan file lama sudah hilang: muat ulang halaman sekali. */
function isChunkError(error: Error) {
  return error?.name === "ChunkLoadError" || /Loading chunk [\w-]+ failed|Failed to fetch dynamically imported module/i.test(error?.message ?? "");
}

// Tampil bila tata letak utama ikut gagal. Tidak memakai CSS aplikasi (bisa jadi belum termuat).
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (!isChunkError(error)) return;
    try {
      const last = Number(sessionStorage.getItem(KEY) ?? 0);
      if (Date.now() - last < 60_000) return; // cegah muat ulang berulang
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch { /* tetap muat ulang */ }
    window.location.reload();
  }, [error]);
  return (
    <html lang="id">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", fontFamily: "system-ui, sans-serif", background: "#ffffff", color: "#0f1b2d", padding: 16 }}>
        <div role="alert" style={{ textAlign: "center", maxWidth: 420 }}>
          <h1 style={{ fontSize: 18, margin: 0 }}>Aplikasi gagal dimuat</h1>
          <p style={{ fontSize: 14, color: "#5f6e84", marginTop: 8 }}>Periksa koneksi internet lalu coba lagi.</p>
          <button onClick={() => (isChunkError(error) ? window.location.reload() : reset())} style={{ marginTop: 16, height: 44, padding: "0 20px", borderRadius: 12, border: 0, background: "#0b6bcb", color: "#ffffff", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
            Coba lagi
          </button>
        </div>
      </body>
    </html>
  );
}
