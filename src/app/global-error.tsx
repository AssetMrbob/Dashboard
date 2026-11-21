"use client";

// Tampil bila tata letak utama ikut gagal. Tidak memakai CSS aplikasi (bisa jadi belum termuat).
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="id">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", fontFamily: "system-ui, sans-serif", background: "#ffffff", color: "#0f1b2d", padding: 16 }}>
        <div role="alert" style={{ textAlign: "center", maxWidth: 420 }}>
          <h1 style={{ fontSize: 18, margin: 0 }}>Aplikasi gagal dimuat</h1>
          <p style={{ fontSize: 14, color: "#5f6e84", marginTop: 8 }}>Periksa koneksi internet lalu coba lagi.</p>
          <button onClick={() => reset()} style={{ marginTop: 16, height: 44, padding: "0 20px", borderRadius: 12, border: 0, background: "#0b6bcb", color: "#ffffff", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
            Coba lagi
          </button>
        </div>
      </body>
    </html>
  );
}
