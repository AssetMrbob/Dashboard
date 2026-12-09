"use client";
import { useState } from "react";
import { metaAudit, metaCompare, metaRegister, metaStatus, metaSync, metaSyncSecretHash } from "./actions";

type Hasil = { judul: string; data: unknown };

/** Panel uji manual integrasi Meta (Super Admin). Shadow saja: tidak mengubah data Metricool, KPI, atau UI lain. */
export function MetaSyncPanel() {
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [yakin, setYakin] = useState(false);
  const jalan = async (judul: string, fn: () => Promise<unknown>) => {
    setSibuk(true); setYakin(false);
    setHasil({ judul, data: "Memproses… (audit dan dry-run bisa 30–60 detik)" });
    try { setHasil({ judul, data: await fn() }); } catch { setHasil({ judul, data: { ok: false, error: "Permintaan gagal. Muat ulang halaman lalu coba lagi." } }); }
    setSibuk(false);
  };
  const tombol = "rounded-md border border-current/40 px-3 py-2 text-sm font-medium hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-50";
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4">
      <h1 className="text-xl font-semibold">Meta Sync (shadow)</h1>
      <p className="text-sm opacity-70">Menarik data Instagram dari API Meta ke tabel <code>meta_*</code> dan tabel dashboard (<code>social_*</code>). Sinkron otomatis harian 03:30 WIB. Kolom yang tidak disediakan Meta dibiarkan kosong.</p>
      <div className="flex flex-wrap gap-2">
        <button className={tombol} disabled={sibuk} onClick={() => jalan("Status & konfigurasi", metaStatus)}>1. Cek konfigurasi</button>
        <button className={tombol} disabled={sibuk} onClick={() => jalan("Audit kapabilitas API", metaAudit)}>2. Audit kapabilitas</button>
        <button className={tombol} disabled={sibuk} onClick={() => jalan("Validasi & daftarkan akun", metaRegister)}>3. Validasi & daftarkan akun</button>
        <button className={tombol} disabled={sibuk} onClick={() => jalan("Dry-run (tanpa menulis)", () => metaSync(true))}>4. Dry-run</button>
        <button className={tombol} disabled={sibuk} onClick={() => jalan("Samakan hash secret ingestion", metaSyncSecretHash)}>4b. Samakan hash secret</button>
        {yakin ? (
          <button className={tombol} disabled={sibuk} onClick={() => jalan("Sinkron Meta (shadow + dashboard)", () => metaSync(false))}>Ya, tulis data Meta</button>
        ) : (
          <button className={tombol} disabled={sibuk} onClick={() => setYakin(true)}>5. Sinkron ke shadow</button>
        )}
        <button className={tombol} disabled={sibuk} onClick={() => jalan("Perbandingan Meta vs Metricool", metaCompare)}>6. Bandingkan</button>
      </div>
      {yakin && <p className="text-xs opacity-70">Klik tombol konfirmasi untuk menulis data Meta ke tabel shadow dan tabel dashboard (angka Instagram yang ada akan diperbarui dengan nilai Meta; kolom tanpa data tidak ditimpa).</p>}
      {hasil && (
        <section>
          <h2 className="mb-1 text-sm font-semibold">{hasil.judul}</h2>
          <pre className="max-h-[70vh] overflow-auto rounded-md bg-black/10 p-3 text-xs text-inherit dark:bg-white/10">{typeof hasil.data === "string" ? hasil.data : JSON.stringify(hasil.data, null, 2)}</pre>
        </section>
      )}
    </div>
  );
}
