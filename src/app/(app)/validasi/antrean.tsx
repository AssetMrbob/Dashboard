"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Check, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { KpiIndicator, KpiRealisasi } from "@/lib/types";
import { pesanError } from "@/lib/errors";
import { PageHeader } from "@/components/page-header";
import { StatusMessage } from "@/components/status-message";

export type ItemValidasi = { r: KpiRealisasi; ind: KpiIndicator; nama: string; periode: string; milikSendiri: boolean };
const fmt = (n: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(n);

export function AntreanValidasi({ items, adalahAdmin }: { items: ItemValidasi[]; adalahAdmin: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [alasan, setAlasan] = useState<Record<string, string>>({});

  const menunggu = items.filter((x) => x.r.status === "diajukan");
  const selesai = items.filter((x) => x.r.status !== "diajukan").slice(0, 20);

  async function putuskan(x: ItemValidasi, status: "valid" | "ditolak") {
    const catatan = (alasan[x.r.id] ?? "").trim();
    if (status === "ditolak" && !catatan) return setMsg("Tulis alasan penolakan dulu.");
    setMsg(""); setBusy(x.r.id);
    const { error } = await supabase.from("kpi_realisasi").update({ status, catatan_validasi: catatan }).eq("id", x.r.id);
    setBusy(null);
    if (error) return setMsg(`Keputusan belum tersimpan. ${pesanError(error)}`);
    startTransition(() => router.refresh());
  }

  return (
    <div>
      <PageHeader title="Validasi KPI" subtitle="Periksa realisasi yang diajukan: cek angka dan bukti, lalu validasi atau tolak." />
      <StatusMessage message={msg} onClose={() => setMsg("")} className="mb-3" />

      <div className={clsx("card overflow-hidden mb-6 transition-opacity", isPending && "opacity-60")} aria-busy={isPending}>
        <div className="px-5 py-3 border-b border-line font-medium">Menunggu validasi ({menunggu.length})</div>
        {menunggu.length === 0 ? (
          <p className="text-sm text-muted text-center py-10">Tidak ada yang menunggu. Semua sudah diperiksa.</p>
        ) : (
          <ul className="divide-y divide-line">
            {menunggu.map((x) => {
              const tidakBoleh = x.milikSendiri && !adalahAdmin;
              return (
                <li key={x.r.id} className="px-5 py-4 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div><b>{x.nama}</b> · {x.ind.name}</div>
                    <div className="text-xs text-muted">{x.periode}</div>
                  </div>
                  <div className="text-sm">
                    Realisasi <b>{fmt(Number(x.r.nilai))}</b> dari target {fmt(Number(x.ind.target))} · bobot {fmt(Number(x.ind.weight))}%
                  </div>
                  {x.r.catatan && <div className="text-sm text-muted">Catatan: {x.r.catatan}</div>}
                  {x.r.bukti_url
                    ? <a className="text-sm text-kobalt underline break-all" href={x.r.bukti_url} target="_blank" rel="noopener noreferrer">Lihat bukti</a>
                    : <div className="text-sm text-kunyit">Tanpa link bukti.</div>}
                  {tidakBoleh ? (
                    <p className="text-sm text-muted">Realisasi milikmu sendiri; divalidasi oleh Bayu.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <input className="input flex-1 min-w-[180px]" placeholder="Alasan (wajib bila ditolak)" aria-label={`Alasan untuk ${x.nama}`}
                        value={alasan[x.r.id] ?? ""} onChange={(e) => setAlasan((a) => ({ ...a, [x.r.id]: e.target.value }))} />
                      <button className="btn-outline h-10 px-3 text-sm" disabled={busy === x.r.id} onClick={() => putuskan(x, "valid")}><Check className="size-4" />Validasi</button>
                      <button className="btn-outline h-10 px-3 text-sm" disabled={busy === x.r.id} onClick={() => putuskan(x, "ditolak")}><X className="size-4" />Tolak</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {selesai.length > 0 && (
        <div className="card overflow-hidden">
          <div className="px-5 py-3 border-b border-line font-medium">Keputusan terakhir</div>
          <ul className="divide-y divide-line">
            {selesai.map((x) => (
              <li key={x.r.id} className="px-5 py-3 text-sm flex flex-wrap items-center justify-between gap-2">
                <span><b>{x.nama}</b> · {x.ind.name} · {fmt(Number(x.r.nilai))}</span>
                <span className={clsx("text-xs px-2 py-0.5 rounded-full", x.r.status === "valid" ? "bg-hijau-soft text-hijau" : "bg-merah-soft text-merah")}>
                  {x.r.status === "valid" ? "Valid" : "Ditolak"}
                </span>
                {x.r.catatan_validasi && <span className="basis-full text-muted">Alasan: {x.r.catatan_validasi}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
