"use client";

import { useState } from "react";
import { ArrowRight, LoaderCircle, Mail } from "lucide-react";

/**
 * Masuk pemohon cukup dengan email (tanpa password). Gaya = halaman login dashboard (login.css).
 * Setelah berhasil, email tersimpan di perangkat ini dan dipakai untuk form + tracking.
 */
export function PemohonEmailGate({ onDone, title = "Masuk dengan email", note }: { onDone: (email: string) => void; title?: string; note?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError("Format email belum benar."); return; }
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/pemohon", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "masuk", email }) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) { setError(out.error || "Belum bisa masuk. Coba lagi."); return; }
      onDone(out.email ?? email);
    } catch { setError("Koneksi terputus. Coba lagi."); }
    finally { setBusy(false); }
  }
  return (
    <section className="login-panel" aria-labelledby="pemohon-heading">
      <div className="login-intro text-center">
        <h1 id="pemohon-heading">{title}</h1>
        <p>{note ?? "Pakai email kantormu. Tidak perlu password. Email ini dipakai untuk mengisi form dan melihat progres request."}</p>
      </div>
      <form onSubmit={submit} className="login-form" aria-busy={busy} noValidate>
        <div>
          <label className="login-label" htmlFor="pemohon-email">Alamat email</label>
          <div className="login-field-wrap">
            <Mail className="login-field-icon" aria-hidden="true" />
            <input id="pemohon-email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required placeholder="nama@email.com"
              className="login-field" aria-invalid={!!error} aria-describedby={error ? "pemohon-error" : undefined} />
          </div>
        </div>
        {error && <p id="pemohon-error" role="alert" className="login-error">{error}</p>}
        <button type="submit" disabled={busy} className="login-submit">
          {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
          {busy ? "Memproses…" : "Lanjut"}
          {!busy && <ArrowRight className="size-4" aria-hidden="true" />}
        </button>
      </form>
    </section>
  );
}
