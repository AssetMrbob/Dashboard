"use client";
import { useState, useTransition } from "react";
import { metaAudit, metaCompare, metaRegister, metaStatus, metaSync } from "./actions";

type Hasil = { judul: string; data: unknown };

/** Panel uji manual integrasi Meta (Super Admin). Shadow saja: tidak mengubah data Metricool, KPI, atau UI lain. */
export function MetaSyncPanel() {
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [sibuk, mulai] = useTransition();
  const jalan = (judul: string, fn: () => Promise<unknown>) => mulai(async () => {
    setHasil({ judul, data: "Memproses…" });
    try { setHasil({ judul, data: await fn() }); } catch { setHasil({ judul, data: { ok: false, error: "Permintaan gagal atau melewati batas waktu." } }); }
  });
  const tombol = "rounded-md border border-neutral-300 px-3 py-2 text-sm font-medium hover:bg-neutral-100 disabled:opacity-50";
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4">
      <h1 className="text-xl font-semibold">Meta Sync (shadow)</h1>
      <p className="text-sm text-neutral-600">Menarik data Instagram dari Meta ke tabel <code>meta_*</code>. Metricool tetap sumber utama; KPI dan data historis tidak berubah. Sinkron otomatis belum aktif.</p>
      <div className="flex flex-wrap gap-2">
        <button className={tombol} disabled={sibuk} onClick={() => jalan("Status & konfigurasi", metaStatus)}>1. Cek konfigurasi</button>
        <button className={tombol} disabled={sibuk} onClick={() => jalan("Audit kapabilitas API", metaAudit)}>2. Audit kapabilitas</button>
        <button className={tombol} disabled={sibuk} onClick={() => jalan("Validasi & daftarkan akun", metaRegister)}>3. Validasi & daftarkan akun</button>
        <button className={tombol} disabled={sibuk} onClick={() => jalan("Dry-run (tanpa menulis)", () => metaSync(true))}>4. Dry-run</button>
        <button className={tombol} disabled={sibuk} onClick={() => { if (confirm("Tulis data Meta ke tabel shadow meta_*? Data Metricool tidak berubah.")) jalan("Ingestion ke tabel shadow", () => metaSync(false)); }}>5. Sinkron ke shadow</button>
        <button className={tombol} disabled={sibuk} onClick={() => jalan("Perbandingan Meta vs Metricool", metaCompare)}>6. Bandingkan</button>
      </div>
      {hasil && (
        <section>
          <h2 className="mb-1 text-sm font-semibold">{hasil.judul}</h2>
          <pre className="max-h-[70vh] overflow-auto rounded-md bg-neutral-100 p-3 text-xs">{typeof hasil.data === "string" ? hasil.data : JSON.stringify(hasil.data, null, 2)}</pre>
        </section>
      )}
    </div>
  );
}
