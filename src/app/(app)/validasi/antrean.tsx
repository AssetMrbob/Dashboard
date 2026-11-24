"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  Check,
  X,
  ExternalLink,
  AlertCircle,
  Clock,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { KpiIndicator, KpiRealisasi } from "@/lib/types";
import { pesanError } from "@/lib/errors";
import { PageHeader } from "@/components/page-header";
import { StatusMessage } from "@/components/status-message";
import { Avatar } from "@/components/avatar";

export type ItemValidasi = {
  r: KpiRealisasi;
  ind: KpiIndicator;
  nama: string;
  avatar?: string | null;
  jobTitle?: string | null;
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
  const selesai = items.filter((x) => x.r.status !== "diajukan").slice(0, 30);
  const totalValid = items.filter((x) => x.r.status === "valid").length;
  const totalDitolak = items.filter((x) => x.r.status === "ditolak").length;

  async function putuskan(x: ItemValidasi, status: "valid" | "ditolak") {
    const catatan = (alasan[x.r.id] ?? "").trim();
    if (status === "ditolak" && !catatan) {
      return setMsg("Tulis alasan penolakan terlebih dahulu agar anggota paham poin perbaikannya.");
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
        subtitle="Verifikasi capaian dan bukti realisasi KPI yang diajukan anggota tim."
      />

      <StatusMessage message={msg} onClose={() => setMsg("")} className="mb-2" />

      {/* Ringkasan Metrik Validasi */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="card p-4 rounded-2xl border border-line bg-[var(--surface)] flex items-center justify-between shadow-xs">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted">
              Menunggu Tinjauan
            </div>
            <div className="text-2xl font-black text-amber-500 dark:text-amber-400 mt-1 tabular-nums">
              {menunggu.length}
            </div>
          </div>
          <div className="size-10 rounded-xl bg-amber-500/10 text-amber-500 grid place-items-center">
            <Clock className="size-5" />
          </div>
        </div>

        <div className="card p-4 rounded-2xl border border-line bg-[var(--surface)] flex items-center justify-between shadow-xs">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted">
              Telah Divalidasi
            </div>
            <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
              {totalValid}
            </div>
          </div>
          <div className="size-10 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 grid place-items-center">
            <CheckCircle2 className="size-5" />
          </div>
        </div>

        <div className="card p-4 rounded-2xl border border-line bg-[var(--surface)] flex items-center justify-between shadow-xs">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted">
              Perlu Perbaikan (Ditolak)
            </div>
            <div className="text-2xl font-black text-rose-500 dark:text-rose-400 mt-1 tabular-nums">
              {totalDitolak}
            </div>
          </div>
          <div className="size-10 rounded-xl bg-rose-500/10 text-rose-500 grid place-items-center">
            <XCircle className="size-5" />
          </div>
        </div>
      </div>

      {/* Antrean Menunggu Validasi */}
      <div
        className={clsx(
          "card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs transition-opacity space-y-4",
          isPending && "opacity-60"
        )}
        aria-busy={isPending}
      >
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div className="flex items-center gap-2.5">
            <span className="size-2.5 rounded-full bg-amber-500 animate-pulse" />
            <h2 className="text-base font-black text-main">Pengajuan Menunggu Validasi</h2>
          </div>
          <span className="text-xs font-black px-3 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 tabular-nums">
            {menunggu.length} antrean
          </span>
        </div>

        {menunggu.length === 0 ? (
          <div className="text-center py-12 px-4 space-y-2">
            <CheckCircle2 className="size-12 text-emerald-700 dark:text-emerald-400 mx-auto opacity-90" />
            <p className="text-sm font-black text-main">Semua Pengajuan Selesai Divalidasi</p>
            <p className="text-xs text-muted max-w-sm mx-auto">
              Tidak ada realisasi KPI yang menunggu keputusan saat ini. Semua capaian tim telah diproses.
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            {menunggu.map((x) => {
              const tidakBoleh = x.milikSendiri && !adalahAdmin;
              const targetNum = Number(x.ind.target) || 1;
              const realisasiNum = Number(x.r.nilai) || 0;
              const pctAchieved = Math.round((realisasiNum / targetNum) * 100);

              return (
                <div
                  key={x.r.id}
                  className="rounded-2xl border border-line bg-sunken/40 hover:bg-sunken/70 p-4 sm:p-5 transition-all duration-200 space-y-4"
                >
                  {/* Header Item: Anggota & Target */}
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={x.nama}
                        url={x.avatar ?? null}
                        size={44}
                        className="ring-2 ring-emerald-500/30 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-base font-black text-main tracking-tight truncate">
                          {x.nama}
                        </div>
                        <div className="text-xs text-muted truncate">
                          {x.jobTitle || "Anggota Tim"} {x.periode && `· ${x.periode}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-3 py-1 rounded-full text-xs font-black bg-kobalt-soft text-kobalt border border-kobalt/30">
                        {x.ind.name}
                      </span>
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-sunken border border-line text-muted">
                        Bobot {fmt(Number(x.ind.weight))}%
                      </span>
                    </div>
                  </div>

                  {/* 3 Kotak Metrik: Target, Realisasi, Capaian */}
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="rounded-xl bg-sunken/90 border border-line p-3">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted">
                        Target KPI
                      </div>
                      <div className="text-lg font-black text-main mt-1 tabular-nums">
                        {fmt(targetNum)} <span className="text-xs font-bold text-muted">{x.ind.unit}</span>
                      </div>
                    </div>

                    <div className="rounded-xl bg-sunken/90 border border-line p-3">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted">
                        Realisasi Diajukan
                      </div>
                      <div className="text-lg font-black text-kobalt mt-1 tabular-nums">
                        {fmt(realisasiNum)} <span className="text-xs font-bold text-muted">{x.ind.unit}</span>
                      </div>
                    </div>

                    <div className="rounded-xl bg-sunken/90 border border-line p-3">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted">
                        Skor Capaian
                      </div>
                      <div
                        className={clsx(
                          "text-lg font-black mt-1 tabular-nums",
                          pctAchieved >= 100
                            ? "text-emerald-700 dark:text-emerald-400"
                            : pctAchieved >= 80
                            ? "text-kobalt"
                            : "text-amber-500"
                        )}
                      >
                        {pctAchieved}%
                      </div>
                    </div>
                  </div>

                  {/* Catatan Anggota & Tautan Bukti */}
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1">
                    <div className="text-muted leading-relaxed flex-1 min-w-[220px]">
                      {x.r.catatan ? (
                        <>
                          <span className="font-bold text-main">Catatan:</span> {x.r.catatan}
                        </>
                      ) : (
                        <span className="italic text-muted/70">Tidak ada catatan pengajuan.</span>
                      )}
                    </div>

                    <div>
                      {x.r.bukti_url ? (
                        <a
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 font-bold border border-emerald-500/30 transition-colors"
                          href={x.r.bukti_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <ExternalLink className="size-3.5" /> Buka Bukti Tautan
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-500 font-bold bg-amber-500/10 px-2.5 py-1 rounded-lg text-[11px] border border-amber-500/20">
                          <AlertCircle className="size-3" /> Tanpa link bukti
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Baris Tindakan Keputusan */}
                  {tidakBoleh ? (
                    <div className="p-3 rounded-xl bg-sunken text-xs text-muted border border-line">
                      Pengajuan ini adalah realisasi Anda sendiri. Validasi akan diproses oleh Super Admin.
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-[color-mix(in_srgb,var(--border)_70%,transparent)]">
                      <input
                        className="input flex-1 min-w-[200px] text-xs h-9 bg-[var(--surface)]"
                        placeholder="Tulis alasan jika ditolak (wajib diisi bila menolak)..."
                        aria-label={`Alasan penolakan untuk ${x.nama}`}
                        value={alasan[x.r.id] ?? ""}
                        onChange={(e) =>
                          setAlasan((a) => ({ ...a, [x.r.id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="btn bg-emerald-500 hover:bg-emerald-600 text-white font-black h-9 px-4 text-xs rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5"
                        disabled={busy === x.r.id}
                        onClick={() => putuskan(x, "valid")}
                      >
                        <Check className="size-3.5" strokeWidth={3} />
                        Validasi
                      </button>
                      <button
                        type="button"
                        className="btn border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 font-bold h-9 px-3.5 text-xs rounded-xl cursor-pointer flex items-center gap-1.5"
                        disabled={busy === x.r.id}
                        onClick={() => putuskan(x, "ditolak")}
                      >
                        <X className="size-3.5" strokeWidth={3} />
                        Tolak
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Riwayat Keputusan Terakhir */}
      {selesai.length > 0 && (
        <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <h2 className="text-base font-black text-main">Riwayat Keputusan Terakhir</h2>
            <span className="text-xs text-muted font-bold">{selesai.length} diproses</span>
          </div>

          {/* Setiap Keputusan Terakhir Dipisahkan Menjadi Pill Container */}
          <div className="space-y-2.5">
            {selesai.map((x) => {
              const isValid = x.r.status === "valid";
              return (
                <div
                  key={x.r.id}
                  className="p-3.5 sm:p-4 rounded-2xl sm:rounded-full border border-line bg-sunken/50 hover:bg-sunken flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 transition-colors shadow-xs"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <Avatar
                      name={x.nama}
                      url={x.avatar ?? null}
                      size={36}
                      className="shrink-0 ring-1 ring-emerald-500/20"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-sm text-main">{x.nama}</span>
                        <span className="text-muted text-xs">·</span>
                        <span className="text-xs text-kobalt font-bold truncate">{x.ind.name}</span>
                        <span className="text-muted text-xs">·</span>
                        <span className="font-mono font-bold text-xs text-main tabular-nums bg-[var(--surface)] px-2 py-0.5 rounded-full border border-line">
                          {fmt(Number(x.r.nilai))} {x.ind.unit}
                        </span>
                      </div>
                      {x.r.catatan_validasi && (
                        <div className="text-muted mt-1 text-[11px] truncate">
                          Catatan: <span className="text-main font-medium">{x.r.catatan_validasi}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <span
                    className={clsx(
                      "inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider shrink-0 border shadow-xs",
                      isValid
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                        : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30"
                    )}
                  >
                    {isValid ? (
                      <Check className="size-3.5" strokeWidth={3} />
                    ) : (
                      <X className="size-3.5" strokeWidth={3} />
                    )}
                    {isValid ? "VALID" : "DITOLAK"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
