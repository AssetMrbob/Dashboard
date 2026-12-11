"use client";

import { useState, useTransition } from "react";
import clsx from "clsx";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageSquare,
  Send,
  Trash2,
  ChevronDown,
  ChevronUp,
  Pencil,
} from "lucide-react";
import { changeQcAnnotation, forwardQc, reviewQc, resubmitQc } from "@/app/(app)/qc/actions";
import {
  QC_JENIS_CONFIG,
  QC_KATEGORI,
  QC_LAYER_LABEL,
  QC_STATUS_CONFIG,
  type QcAnnotation,
  type QcItem,
  type QcRound,
} from "@/lib/qc";

const tgl = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export function QcRevisionPanel({
  item,
  shownRound,
  canReview,
  canResubmit,
  canForward,
  annotations,
  onDone,
  activeAnnotationId,
  onSelectAnnotation,
  onDeleteAnnotation,
  onSelectRound,
  viewerId,
}: {
  item: QcItem;
  shownRound?: QcRound | null;
  canReview: boolean;
  canResubmit: boolean;
  canForward: boolean;
  annotations: QcAnnotation[];
  onDone: (message: string) => void;
  activeAnnotationId?: string | null;
  onSelectAnnotation?: (ann: QcAnnotation | null) => void;
  onDeleteAnnotation?: (id: string) => void;
  onSelectRound?: (roundId: string) => void;
  viewerId: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [jenis, setJenis] = useState<"minor" | "major" | "">("");
  const [kategori, setKategori] = useState<string[]>([]);
  const [keterangan, setKeterangan] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  const rondeLapis = item.rounds.filter((r) => r.layer === item.layer);
  const terbuka = rondeLapis.find((r) => r.decision === null);
  const isViewingOpenRound = !shownRound || shownRound.id === terbuka?.id;
  const listAnnotations = isViewingOpenRound ? annotations : shownRound?.annotations ?? [];
  const jumlahRevisi = rondeLapis.filter((r) => r.decision === "revisi").length;
  const nextNo = (rondeLapis.at(-1)?.round_no ?? 0) + 1;
  const lapisLabel = QC_LAYER_LABEL[item.layer];
  const changeAnnotation = (id: string, text: string | null) => {
    if (!shownRound) return;
    jalankan(() => changeQcAnnotation({ round: shownRound.id, annotation: id, text }));
    setEditingId(null);
  };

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
      reviewQc({
        item: item.id,
        decision,
        jenis: jenis || undefined,
        kategori,
        keterangan,
        annotations,
      })
    );

  return (
    <aside className="w-full lg:w-80 xl:w-96 shrink-0 border-t lg:border-t-0 lg:border-l border-line bg-[var(--surface)] flex flex-col h-full overflow-hidden text-xs">
      {/* Panel Header */}
      <div className="p-3 border-b border-line flex items-center justify-between gap-2 shrink-0 bg-[var(--surface)]">
        <div>
          <h3 className="font-black text-sm text-main">Daftar Revisi & Penilaian</h3>
          <p className="text-[11px] text-muted">
            Lapis {lapisLabel} · {jumlahRevisi === 0 ? "Belum ada revisi" : `${jumlahRevisi}x revisi`}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {item.rounds.length > 1 && (
            <select
              value={shownRound?.id ?? ""}
              onChange={(e) => onSelectRound?.(e.target.value)}
              className="rounded-lg border border-line bg-surface text-main text-[10px] font-bold px-2 py-1 focus:outline-none"
            >
              {item.rounds.map((r) => (
                <option key={r.id} value={r.id}>
                  Putaran {r.round_no} ({QC_LAYER_LABEL[r.layer]})
                </option>
              ))}
            </select>
          )}
          <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-bold text-xs border border-blue-500/20">
            {listAnnotations.length}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* LIST OF REVISION NOTES (TIMESTAMPS & PINS) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="label !mb-0 font-bold text-main">Catatan Revisi Detik / Titik</span>
            {isViewingOpenRound && canReview && listAnnotations.length > 0 && (
              <span className="text-[10px] text-muted">Klik kartu untuk loncat ke detik video</span>
            )}
          </div>

          {listAnnotations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line p-4 text-center text-muted space-y-1">
              <MessageSquare className="size-5 mx-auto opacity-40 mb-1" />
              <p className="font-semibold text-main text-xs">Belum ada catatan revisi</p>
              <p className="text-[11px]">
                {canReview && isViewingOpenRound
                  ? "Pause video di detik yang salah, klik di layar atau ketik di kolom bawah untuk menambah poin revisi."
                  : "Tidak ada catatan koreksi pada putaran ini."}
              </p>
            </div>
          ) : (
            <ol className="space-y-2">
              {listAnnotations.map((ann, idx) => {
                const isSelected = activeAnnotationId === ann.id;
                const isPinned = ann.x >= 0 && ann.y >= 0;
                return (
                  <li
                    key={ann.id}
                    onClick={() => onSelectAnnotation?.(ann)}
                    className={clsx(
                      "group rounded-xl border p-2.5 transition-all cursor-pointer relative",
                      isSelected
                        ? "border-blue-500 bg-blue-500/5 shadow-sm ring-1 ring-blue-500/30"
                        : "border-line hover:border-blue-400/50 hover:bg-sunken"
                    )}
                  >
                    <div className="flex items-start gap-2">
                      {/* Pin index number OR Footage icon */}
                      {isPinned ? (
                        <span
                          className="size-5 shrink-0 rounded-full text-white text-[10px] font-black flex items-center justify-center shadow-xs mt-0.5"
                          style={{ backgroundColor: ann.color || "#2563eb" }}
                          title="Titik spesifik di frame"
                        >
                          {idx + 1}
                        </span>
                      ) : (
                        <span
                          className="size-5 shrink-0 rounded-md bg-blue-500/15 text-blue-500 text-[10px] font-black flex items-center justify-center mt-0.5"
                          title="Catatan footage di detik ini"
                        >
                          🎬
                        </span>
                      )}

                      {/* Content */}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {ann.timestampFormatted && (
                            <span className="inline-flex items-center gap-1 font-bold text-blue-600 dark:text-blue-400 bg-blue-500/10 border border-blue-500/20 px-1.5 py-0.2 rounded-md text-[10px]">
                              <Clock className="size-2.5" />
                              {ann.timestampFormatted}
                            </span>
                          )}
                          <span className="text-[10px] font-medium text-muted">
                            {isPinned ? `Titik #${idx + 1}` : "Catatan Footage"} · {ann.author}
                          </span>
                        </div>
                        {editingId === ann.id ? <div className="space-y-1"><textarea aria-label="Edit komentar QC" value={editingText} onClick={(e) => e.stopPropagation()} onChange={(e) => setEditingText(e.target.value)} maxLength={500} className="input w-full p-2 text-xs"/><div className="flex gap-2"><button type="button" disabled={pending || !editingText.trim()} onClick={(e) => { e.stopPropagation(); changeAnnotation(ann.id, editingText.trim()); }}>Simpan</button><button type="button" onClick={(e) => { e.stopPropagation(); setEditingId(null); }}>Batal</button></div></div> : <p className="text-main leading-relaxed break-words font-medium text-xs">{ann.text}</p>}
                      </div>

                      {/* Delete button (if reviewing this open round) */}
                      {shownRound?.decision && (ann.authorId ?? shownRound.reviewed_by) === viewerId && (
                        <div className="flex"><button type="button" title="Edit komentar" onClick={(e) => { e.stopPropagation(); setEditingId(ann.id); setEditingText(ann.text ?? ""); }} className="p-1 text-muted"><Pencil className="size-3.5"/></button><button type="button" title="Hapus komentar" disabled={pending} onClick={(e) => { e.stopPropagation(); changeAnnotation(ann.id, null); }} className="p-1 text-muted"><Trash2 className="size-3.5"/></button></div>
                      )}
                      {canReview && isViewingOpenRound && onDeleteAnnotation && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteAnnotation(ann.id);
                          }}
                          title="Hapus catatan ini"
                          className="text-muted hover:text-rose-600 p-1 rounded-md opacity-60 hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* REVIEW FORM (FOR LEADER) */}
        {canReview && item.status === "menunggu" && terbuka && isViewingOpenRound && (
          <div className="space-y-3 rounded-2xl border border-blue-500/30 bg-blue-500/[0.02] p-3.5 shadow-xs">
            <p className="font-black text-sm text-main flex items-center gap-2">
              Keputusan QC Putaran {terbuka.round_no}
            </p>

            {/* Jenis Revisi: Minor vs Major */}
            <div className="space-y-1.5">
              <span className="label !mb-0 font-semibold">Tingkat Revisi (Jika Minta Revisi)</span>
              <div className="grid grid-cols-2 gap-2">
                {(["minor", "major"] as const).map((j) => (
                  <button
                    key={j}
                    type="button"
                    onClick={() => {
                      setJenis(j);
                      setError("");
                    }}
                    className={clsx(
                      "rounded-xl border px-2.5 py-1.5 font-bold transition-all text-center cursor-pointer",
                      jenis === j
                        ? QC_JENIS_CONFIG[j].badgeCls + " shadow-xs"
                        : "border-line text-muted hover:border-gray-400"
                    )}
                  >
                    {QC_JENIS_CONFIG[j].label}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-muted">
                Minor bernilai 0.5 dan Major bernilai 0 pada skor revisi.
              </p>
            </div>

            {/* Kategori Revisi */}
            <div className="space-y-1.5">
              <span className="label !mb-0 font-semibold">Kategori Koreksi</span>
              <div className="flex flex-wrap gap-1">
                {QC_KATEGORI[item.type].map((k) => {
                  const on = kategori.includes(k);
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setKategori((p) => (on ? p.filter((x) => x !== k) : [...p, k]));
                        setError("");
                      }}
                      className={clsx(
                        "rounded-full border px-2 py-0.5 text-[11px] transition-all cursor-pointer",
                        on
                          ? "border-blue-600 bg-blue-600/10 text-blue-600 dark:text-blue-400 font-bold"
                          : "border-line text-muted hover:text-main"
                      )}
                    >
                      {k}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Keterangan umum (opsional bila sudah ada poin-poin pin) */}
            <div>
              <label className="label" htmlFor="qc-ket">
                Catatan Tambahan (Opsional)
              </label>
              <textarea
                id="qc-ket"
                rows={2}
                maxLength={4000}
                className="textarea w-full text-xs"
                placeholder="Catatan umum untuk tim..."
                value={keterangan}
                onChange={(e) => {
                  setKeterangan(e.target.value);
                  setError("");
                }}
              />
            </div>

            {error && <p role="alert" className="text-rose-600 font-semibold">{error}</p>}

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={pending}
                onClick={() => nilai("acc")}
                className="btn bg-emerald-600 hover:bg-emerald-500 text-white font-bold !h-9 justify-center shadow-xs"
              >
                <CheckCircle2 className="size-4" />
                ACC Konten
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => nilai("revisi")}
                className="btn bg-rose-600 hover:bg-rose-500 text-white font-bold !h-9 justify-center shadow-xs"
              >
                <AlertTriangle className="size-4" />
                Minta Revisi
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => nilai("ditolak")}
                className="btn-outline col-span-2 !h-8 justify-center text-muted"
              >
                Tolak Karya
              </button>
            </div>
          </div>
        )}

        {/* RESUBMIT FORM (FOR CREATOR WHEN REVISION REQUESTED) */}
        {canResubmit && (item.status === "revisi" || item.status === "ditolak") && (
          <div className="space-y-3 rounded-2xl border border-blue-500/40 bg-blue-500/[0.02] p-3.5">
            <p className="font-black text-main">
              {item.status === "ditolak" ? "Kirim Ulang Setelah Ditolak" : "Kirim Hasil Revisi"} (Putaran {nextNo})
            </p>
            <p className="text-[11px] text-muted">
              Setelah tim selesai memperbaiki sesuai catatan di atas, tempelkan link Google Drive / video baru di bawah ini.
            </p>
            <div>
              <label className="label" htmlFor="qc-url">Link File Baru *</label>
              <input
                id="qc-url"
                type="url"
                className="input text-xs"
                placeholder="https://drive.google.com/…"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setError("");
                }}
              />
            </div>
            <div>
              <label className="label" htmlFor="qc-note">Catatan Tambahan (Opsional)</label>
              <textarea
                id="qc-note"
                rows={2}
                maxLength={2000}
                className="textarea w-full text-xs"
                placeholder="Misal: Sudah potong detik 00:02 dan perbaiki subtitle..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            {error && <p role="alert" className="text-rose-600 font-semibold">{error}</p>}
            <button
              type="button"
              disabled={pending}
              onClick={() => jalankan(() => resubmitQc({ item: item.id, url, note }))}
              className="btn-primary w-full justify-center !h-9"
            >
              <Send className="size-4" />
              {item.status === "ditolak" ? "Kirim Ulang" : `Kirim Revisi (Putaran ${nextNo})`}
            </button>
          </div>
        )}

        {/* FORWARD TO SPV */}
        {canForward && item.status === "acc" && item.layer === 1 && !item.forwarded_at && (
          <div className="space-y-2 rounded-2xl border border-blue-500/40 p-3 bg-blue-500/5">
            <p className="font-black text-main">Teruskan ke SPV?</p>
            <p className="text-muted leading-relaxed text-[11px]">
              Jika diteruskan, SPV akan menerima notifikasi dan menilai di lapis 2.
            </p>
            {error && <p role="alert" className="text-rose-600 font-semibold">{error}</p>}
            <button
              type="button"
              disabled={pending}
              onClick={() => jalankan(() => forwardQc({ item: item.id }))}
              className="btn-primary w-full justify-center"
            >
              <ArrowUpRight className="size-4" />
              Kirim ke SPV
            </button>
          </div>
        )}

        {/* ROUNDS HISTORY COLLAPSIBLE */}
        <div className="border-t border-line pt-3 space-y-2">
          <button
            type="button"
            onClick={() => setShowHistory(!showHistory)}
            className="w-full flex items-center justify-between text-muted hover:text-main font-semibold cursor-pointer py-1"
          >
            <span>Riwayat Semua Putaran ({item.rounds.length})</span>
            {showHistory ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>

          {showHistory && (
            <ol className="space-y-2.5 pt-1">
              {item.rounds.map((r) => (
                <li key={r.id} className="rounded-xl border border-line p-2.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-main">
                      Lapis {QC_LAYER_LABEL[r.layer]} · Putaran {r.round_no}
                    </span>
                    <span className="text-[10px] text-muted">{tgl(r.submitted_at)}</span>
                  </div>
                  <a
                    href={r.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold break-all text-[11px]"
                  >
                    <ExternalLink className="size-3 shrink-0" />
                    Buka link karya
                  </a>
                  {r.note && <p className="text-muted text-[11px]">Catatan: {r.note}</p>}
                  <div className="flex items-center gap-1.5 pt-1">
                    <span
                      className={clsx(
                        "inline-block px-2 py-0.5 rounded-full border font-bold text-[10px]",
                        r.decision ? QC_STATUS_CONFIG[r.decision].badgeCls : QC_STATUS_CONFIG.menunggu.badgeCls
                      )}
                    >
                      {r.decision ? QC_STATUS_CONFIG[r.decision].label : "Menunggu dinilai"}
                    </span>
                    {r.jenis && (
                      <span
                        className={clsx(
                          "inline-block px-2 py-0.5 rounded-full border font-bold text-[10px]",
                          QC_JENIS_CONFIG[r.jenis].badgeCls
                        )}
                      >
                        {QC_JENIS_CONFIG[r.jenis].label}
                      </span>
                    )}
                  </div>
                  {r.keterangan && <p className="text-muted text-[11px] pt-0.5">{r.keterangan}</p>}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </aside>
  );
}
