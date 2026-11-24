"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Check, X, ExternalLink, ShieldCheck, AlertCircle, Clock, CheckCircle2, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { KpiIndicator, KpiRealisasi } from "@/lib/types";
import { pesanError } from "@/lib/errors";
import { PageHeader } from "@/components/page-header";
import { StatusMessage } from "@/components/status-message";

export type ItemValidasi = {
  r: KpiRealisasi;
  ind: KpiIndicator;
  nama: string;
  periode: string;
  milikSendiri: boolean;
};

const fmt = (n: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(n);

export function AntreanValidasi({
  items,
  adalahAdmin,
}: {
  items: ItemValidasi[];
  adalahAdmin: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [alasan, setAlasan] = useState<Record<string, string>>({});

  const menunggu = items.filter((x) => x.r.status === "diajukan");
  const selesai = items.filter((x) => x.r.status !== "diajukan").slice(0, 25);

  async function putuskan(x: ItemValidasi, status: "valid" | "ditolak") {
    const catatan = (alasan[x.r.id] ?? "").trim();
    if (status === "ditolak" && !catatan) {
      return setMsg("Tulis alasan penolakan terlebih dahulu agar anggota paham perbaikannya.");
    }
    setMsg("");
    setBusy(x.r.id);
    const { error } = await supabase
      .from("kpi_realisasi")
      .update({ status, catatan_validasi: catatan })
      .eq("id", x.r.id);
    setBusy(null);
    if (error) return setMsg(`Keputusan belum tersimpan. ${pesanError(error)}`);
    startTransition(() => router.refresh());
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Validasi KPI"
        subtitle="Periksa capaian realisasi yang diajukan anggota: verifikasi angka dan bukti tautan, lalu validasi atau tolak dengan alasan yang jelas."
        eyebrow="Penilaian & Pengawasan Kinerja"
      />

      <StatusMessage message={msg} onClose={() => setMsg("")} className="mb-3" />

      {/* Bagian Antrean Menunggu Validasi */}
      <div
        className={clsx("card overflow-hidden shadow-xs transition-opacity", isPending && "opacity-60")}
        aria-busy={isPending}
      >
        <div className="px-5 py-3.5 border-b border-line flex items-center justify-between bg-sunken/40">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-kunyit" />
            <h2 className="text-sm font-extrabold text-main">Menunggu Validasi</h2>
          </div>
          <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-kunyit-soft text-kunyit-text tabular-nums">
            {menunggu.length} pengajuan
          </span>
        </div>

        {menunggu.length === 0 ? (
          <div className="text-center py-12 px-4">
            <CheckCircle2 className="size-10 text-hijau mx-auto mb-2 opacity-80" />
            <p className="text-sm font-bold text-main">Semua Pengajuan Sudah Divalidasi</p>
            <p className="text-xs text-muted mt-1">
              Tidak ada realisasi yang menunggu tinjauan saat ini.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {menunggu.map((x) => {
              const tidakBoleh = x.milikSendiri && !adalahAdmin;
              const targetNum = Number(x.ind.target) || 1;
              const realisasiNum = Number(x.r.nilai) || 0;
              const pctAchieved = Math.round((realisasiNum / targetNum) * 100);

              return (
                <li key={x.r.id} className="p-5 space-y-3.5 hover:bg-sunken/30 transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-sm text-main">{x.nama}</span>
                      <span className="text-muted">•</span>
                      <span className="text-xs font-bold text-kobalt">{x.ind.name}</span>
                    </div>
                    <span className="text-[11px] font-semibold text-muted bg-sunken px-2 py-0.5 rounded-md border border-line">
                      Periode {x.periode}
                    </span>
                  </div>

                  {/* Metrik Target vs Realisasi */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-sunken border border-line">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-muted">
                        Target
                      </div>
                      <div className="text-base font-extrabold text-main mt-0.5 tabular-nums">
                        {fmt(targetNum)} {x.ind.unit}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-muted">
                        Realisasi Diajukan
                      </div>
                      <div className="text-base font-black text-kobalt mt-0.5 tabular-nums">
                        {fmt(realisasiNum)} {x.ind.unit}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-muted">
                        Capaian
                      </div>
                      <div
                        className={clsx(
                          "text-base font-black mt-0.5 tabular-nums",
                          pctAchieved >= 100
                            ? "text-hijau"
                            : pctAchieved >= 80
                            ? "text-kobalt"
                            : "text-kunyit-text"
                        )}
                      >
                        {pctAchieved}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-muted">
                        Bobot KPI
                      </div>
                      <div className="text-base font-extrabold text-main mt-0.5 tabular-nums">
                        {fmt(Number(x.ind.weight))}%
                      </div>
                    </div>
                  </div>

                  {/* Catatan Anggota & Link Bukti */}
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                    {x.r.catatan ? (
                      <div className="text-muted leading-relaxed flex-1 min-w-[200px]">
                        <strong className="text-main">Catatan anggota:</strong> {x.r.catatan}
                      </div>
                    ) : (
                      <div className="text-muted italic">Tidak ada catatan dari anggota.</div>
                    )}

                    <div>
                      {x.r.bukti_url ? (
                        <a
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-kobalt-soft text-kobalt hover:brightness-110 font-bold transition-all"
                          href={x.r.bukti_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <ExternalLink className="size-3.5" /> Buka Link Bukti
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-kunyit-text font-bold bg-kunyit-soft px-2.5 py-1 rounded-md text-[11px]">
                          <AlertCircle className="size-3" /> Tanpa link bukti
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Aksi Keputusan */}
                  {tidakBoleh ? (
                    <div className="p-3 rounded-lg bg-sunken text-xs text-muted">
                      Ini adalah pengajuan realisasi Anda sendiri; validasi akan diproses oleh Bayu.
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-line/60">
                      <input
                        className="input flex-1 min-w-[200px] text-xs h-9"
                        placeholder="Tulis alasan jika ditolak (wajib untuk penolakan)..."
                        aria-label={`Alasan untuk ${x.nama}`}
                        value={alasan[x.r.id] ?? ""}
                        onChange={(e) =>
                          setAlasan((a) => ({ ...a, [x.r.id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="btn bg-hijau text-white hover:brightness-110 h-9 px-3.5 text-xs font-bold"
                        disabled={busy === x.r.id}
                        onClick={() => putuskan(x, "valid")}
                      >
                        <Check className="size-3.5" strokeWidth={3} />
                        Validasi
                      </button>
                      <button
                        type="button"
                        className="btn border border-merah/40 text-merah hover:bg-merah-soft h-9 px-3.5 text-xs font-bold"
                        disabled={busy === x.r.id}
                        onClick={() => putuskan(x, "ditolak")}
                      >
                        <X className="size-3.5" strokeWidth={3} />
                        Tolak
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Bagian Riwayat Keputusan Terakhir */}
      {selesai.length > 0 && (
        <div className="card overflow-hidden shadow-xs">
          <div className="px-5 py-3 border-b border-line flex items-center justify-between bg-sunken/40">
            <h2 className="text-sm font-extrabold text-main">Keputusan Terakhir ({selesai.length})</h2>
            <span className="text-xs text-muted font-medium">Telah diproses</span>
          </div>
          <ul className="divide-y divide-line text-xs">
            {selesai.map((x) => {
              const isValid = x.r.status === "valid";
              return (
                <li
                  key={x.r.id}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-sunken/30 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-main">{x.nama}</span>
                      <span className="text-muted">•</span>
                      <span className="text-muted">{x.ind.name}</span>
                      <span className="text-muted">•</span>
                      <span className="font-mono font-bold text-main tabular-nums">
                        {fmt(Number(x.r.nilai))} {x.ind.unit}
                      </span>
                    </div>
                    {x.r.catatan_validasi && (
                      <div className="text-muted mt-1 text-[11px]">
                        Catatan validasi: {x.r.catatan_validasi}
                      </div>
                    )}
                  </div>
                  <span
                    className={clsx(
                      "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black shrink-0",
                      isValid
                        ? "bg-hijau-soft text-hijau"
                        : "bg-merah-soft text-merah"
                    )}
                  >
                    {isValid ? (
                      <Check className="size-3" strokeWidth={3} />
                    ) : (
                      <X className="size-3" strokeWidth={3} />
                    )}
                    {isValid ? "Valid" : "Ditolak"}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
