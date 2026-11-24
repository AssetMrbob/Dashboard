"use client";

import { useState, useTransition } from "react";
import clsx from "clsx";
import { AlertTriangle, ArrowUpRight, CheckCircle2, ExternalLink, Send } from "lucide-react";
import { forwardQc, reviewQc, resubmitQc } from "@/app/(app)/qc/actions";
import { QC_JENIS_CONFIG, QC_KATEGORI, QC_LAYER_LABEL, QC_STATUS_CONFIG, type QcAnnotation, type QcItem } from "@/lib/qc";

const tgl = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

/** Riwayat putaran + form penilaian (leader) atau form kirim ulang (pembuat karya). */
export function QcRevisionPanel({
  item,
  canReview,
  canResubmit,
  canForward,
  annotations,
  onDone,
}: {
  item: QcItem;
  canReview: boolean;
  canResubmit: boolean;
  canForward: boolean;
  annotations: QcAnnotation[];
  onDone: (message: string) => void;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [jenis, setJenis] = useState<"minor" | "major" | "">("");
  const [kategori, setKategori] = useState<string[]>([]);
  const [keterangan, setKeterangan] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");

  const rondeLapis = item.rounds.filter((r) => r.layer === item.layer);
  const terbuka = rondeLapis.find((r) => r.decision === null);
  const jumlahRevisi = rondeLapis.filter((r) => r.decision === "revisi").length;
  const nextNo = (rondeLapis.at(-1)?.round_no ?? 0) + 1;
  const lapisLabel = QC_LAYER_LABEL[item.layer];

  const jalankan = (fn: () => Promise<{ ok: boolean; message: string }>) => {
    setError("");
    start(async () => {
      const r = await fn();
      if (!r.ok) return setError(r.message);
      setJenis("");
      setKategori([]);
      setKeterangan("");
      setUrl("");
      setNote("");
      onDone(r.message);
    });
  };

  const nilai = (decision: "revisi" | "acc" | "ditolak") =>
    jalankan(() =>
      reviewQc({ item: item.id, decision, jenis: jenis || undefined, kategori, keterangan, annotations }),
    );

  return (
    <aside className="w-full lg:w-[420px] shrink-0 border-t lg:border-t-0 lg:border-l border-line bg-[var(--surface)] overflow-y-auto">
      <div className="p-4 space-y-4 text-xs">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-black text-sm text-main">Putaran revisi · lapis {lapisLabel}</h3>
          <span className="text-muted">
            {jumlahRevisi === 0 ? "Belum ada revisi" : `${jumlahRevisi} kali revisi`}
          </span>
        </div>

        <ol className="space-y-3">
          {item.rounds.map((r, idx) => (
            <li key={r.id} className="rounded-2xl border border-line p-3 space-y-1.5">
              {(idx === 0 || item.rounds[idx - 1].layer !== r.layer) && (
                <p className="text-[10px] font-black uppercase tracking-wider text-kobalt">
                  Lapis {QC_LAYER_LABEL[r.layer]}
                  {r.layer === 2 ? " · siklus dimulai dari awal" : ""}
                </p>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-main">Putaran {r.round_no}</span>
                <span className="text-muted">{tgl(r.submitted_at)}</span>
              </div>
              <a
                href={r.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-kobalt font-semibold break-all"
              >
                <ExternalLink className="size-3.5 shrink-0" />
                Buka link karya
              </a>
              {r.note && <p className="text-muted leading-relaxed">Catatan tim: {r.note}</p>}
              {r.decision === null ? (
                <span className={clsx("inline-block px-2 py-0.5 rounded-full border font-bold", QC_STATUS_CONFIG.menunggu.badgeCls)}>
                  Menunggu dinilai
                </span>
              ) : (
                <div className="space-y-1 pt-1 border-t border-[color-mix(in_srgb,var(--border)_60%,transparent)]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={clsx("inline-block px-2 py-0.5 rounded-full border font-bold", QC_STATUS_CONFIG[r.decision].badgeCls)}>
                      {QC_STATUS_CONFIG[r.decision].label}
                    </span>
                    {r.jenis && (
                      <span className={clsx("inline-block px-2 py-0.5 rounded-full border font-bold", QC_JENIS_CONFIG[r.jenis].badgeCls)}>
                        {QC_JENIS_CONFIG[r.jenis].label} · {r.layer === 1 ? "dihitung" : "tidak mengubah nilai tim"}
                      </span>
                    )}
                  </div>
                  {r.kategori.length > 0 && <p className="text-main">Kategori: {r.kategori.join(", ")}</p>}
                  {r.keterangan && <p className="text-muted leading-relaxed">{r.keterangan}</p>}
                </div>
              )}
            </li>
          ))}
        </ol>

        {item.acc_at && item.jenis && (
          <div className={clsx("rounded-2xl border p-3 font-bold", QC_JENIS_CONFIG[item.jenis].badgeCls)}>
            ACC leader: {QC_JENIS_CONFIG[item.jenis].label}
            {item.total_revisi > 0 ? ` · ${item.total_revisi} kali revisi` : ""} · masuk hitungan nilai revisi
          </div>
        )}
        {item.spv_acc_at && item.spv_jenis && (
          <div className={clsx("rounded-2xl border p-3 font-bold", QC_JENIS_CONFIG[item.spv_jenis].badgeCls)}>
            ACC SPV: {QC_JENIS_CONFIG[item.spv_jenis].label}
            {item.spv_total_revisi > 0 ? ` · ${item.spv_total_revisi} kali revisi` : ""} · tidak mengubah nilai tim
          </div>
        )}

        {canForward && item.status === "acc" && item.layer === 1 && !item.forwarded_at && (
          <div className="space-y-2 rounded-2xl border border-kobalt/40 p-3">
            <p className="font-black text-main">Teruskan ke SPV?</p>
            <p className="text-muted leading-relaxed">
              Kalau diteruskan, SPV mendapat notifikasi dan penilaian mulai dari putaran 1 lagi. Kalau tidak, karya selesai di leader.
            </p>
            {error && <p role="alert" className="text-rose-600 font-semibold">{error}</p>}
            <button type="button" disabled={pending} onClick={() => jalankan(() => forwardQc({ item: item.id }))} className="btn-primary">
              <ArrowUpRight className="size-4" />
              Kirim ke SPV
            </button>
          </div>
        )}

        {canReview && item.status === "menunggu" && terbuka && (
          <div className="space-y-3 rounded-2xl border border-line p-3">
            <p className="font-black text-main">Nilai putaran {terbuka.round_no}</p>
            <div className="space-y-1">
              <span className="label !mb-0">Jenis revisi (jika minta revisi)</span>
              <div className="grid grid-cols-2 gap-2">
                {(["minor", "major"] as const).map((j) => (
                  <button
                    key={j}
                    type="button"
                    onClick={() => { setJenis(j); setError(""); }}
                    aria-pressed={jenis === j}
                    className={clsx(
                      "rounded-xl border px-3 py-2 font-bold cursor-pointer",
                      jenis === j ? QC_JENIS_CONFIG[j].badgeCls : "border-line text-muted",
                    )}
                  >
                    {QC_JENIS_CONFIG[j].label}
                  </button>
                ))}
              </div>
              <p className="text-muted">Minor bernilai 0,5 dan Major bernilai 0 pada nilai revisi.</p>
            </div>
            <div className="space-y-1">
              <span className="label !mb-0">Kategori revisi</span>
              <div className="flex flex-wrap gap-1.5">
                {QC_KATEGORI[item.type].map((k) => {
                  const on = kategori.includes(k);
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={on}
                      onClick={() => { setKategori((p) => (on ? p.filter((x) => x !== k) : [...p, k])); setError(""); }}
                      className={clsx(
                        "rounded-full border px-2.5 py-1 cursor-pointer",
                        on ? "border-kobalt bg-kobalt-soft text-kobalt font-bold" : "border-line text-muted",
                      )}
                    >
                      {k}
                    </button>
                  );
                })}
              </div>
            </div>
            <p className="text-muted">
              {annotations.length > 0 ? `${annotations.length} penanda di karya akan ikut terkirim.` : "Bisa juga menandai langsung di karya (tombol Tandai di sebelah kiri)."}
            </p>
            <div>
              <label className="label" htmlFor="qc-ket">Keterangan revisi</label>
              <textarea
                id="qc-ket"
                rows={3}
                maxLength={4000}
                className="textarea w-full"
                placeholder="Tulis bagian yang perlu diperbaiki..."
                value={keterangan}
                onChange={(e) => { setKeterangan(e.target.value); setError(""); }}
              />
            </div>
            {error && <p role="alert" className="text-rose-600 font-semibold">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={pending} onClick={() => nilai("acc")} className="btn bg-emerald-600 text-white hover:brightness-110">
                <CheckCircle2 className="size-4" />
                ACC
              </button>
              <button type="button" disabled={pending} onClick={() => nilai("revisi")} className="btn bg-rose-600 text-white hover:brightness-110">
                <AlertTriangle className="size-4" />
                Minta Revisi
              </button>
              <button type="button" disabled={pending} onClick={() => nilai("ditolak")} className="btn-outline">
                Tolak
              </button>
            </div>
          </div>
        )}

        {canResubmit && (item.status === "revisi" || item.status === "ditolak") && (
          <div className="space-y-3 rounded-2xl border border-kobalt/40 p-3">
            <p className="font-black text-main">{item.status === "ditolak" ? "Kirim ulang setelah ditolak" : "Kirim revisi"} (putaran {nextNo})</p>
            <p className="text-muted">Tempel link Google Drive baru. Kartu ini tetap sama, hanya putarannya bertambah.</p>
            <div>
              <label className="label" htmlFor="qc-url">Link baru *</label>
              <input id="qc-url" type="url" className="input" placeholder="https://drive.google.com/…" value={url} onChange={(e) => { setUrl(e.target.value); setError(""); }} />
            </div>
            <div>
              <label className="label" htmlFor="qc-note">Catatan (opsional)</label>
              <textarea id="qc-note" rows={2} maxLength={2000} className="textarea w-full" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            {error && <p role="alert" className="text-rose-600 font-semibold">{error}</p>}
            <button type="button" disabled={pending} onClick={() => jalankan(() => resubmitQc({ item: item.id, url, note }))} className="btn-primary">
              <Send className="size-4" />
              {item.status === "ditolak" ? "Kirim Ulang" : "Kirim Revisi"}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
