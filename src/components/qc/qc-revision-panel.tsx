"use client";

import { useMemo, useState, useTransition } from "react";
import clsx from "clsx";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Layers,
  MessageSquare,
  RotateCcw,
  Send,
  Tag,
  Trash2,
  User,
} from "lucide-react";
import { forwardQc, reviewQc, resubmitQc } from "@/app/(app)/qc/actions";
import {
  hitungNilaiRevisi,
  jenisProject,
  labelNilaiRevisi,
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
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [jenis, setJenis] = useState<"minor" | "major" | "">("");
  const [kategori, setKategori] = useState<string[]>([]);
  const [keterangan, setKeterangan] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  const rondeLapis = item.rounds.filter((r) => r.layer === item.layer);
  const terbuka = rondeLapis.find((r) => r.decision === null);
  const isViewingOpenRound = !shownRound || shownRound.id === terbuka?.id;
  const listAnnotations = isViewingOpenRound ? annotations : shownRound?.annotations ?? [];
  const jumlahRevisi = item.rounds.filter((r) => r.decision === "revisi").length;
  const nextNo = (rondeLapis.at(-1)?.round_no ?? 0) + 1;
  const lapisLabel = QC_LAYER_LABEL[item.layer];

  // Kategori revisi yang pernah diminta di semua putaran
  const semuaKategoriRevisi = useMemo(() => {
    const list = item.rounds.flatMap((r) => r.kategori || []).filter(Boolean);
    return Array.from(new Set(list));
  }, [item.rounds]);

  // Skor revisi bila sudah selesai / ACC
  const isSelesaiAcc = item.status === "acc" || !!item.acc_at;
  const jenisAkhir = item.jenis || jenisProject(item.rounds);
  const skorRevisi = isSelesaiAcc
    ? jenisAkhir === "no_revisi"
      ? 100
      : jenisAkhir === "minor"
      ? 50
      : 0
    : null;
  const labelSkor = skorRevisi !== null ? labelNilaiRevisi(skorRevisi) : null;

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
    <aside className="w-full lg:w-84 xl:w-96 shrink-0 border-t lg:border-t-0 lg:border-l border-line bg-surface flex flex-col h-full overflow-hidden text-xs">
      {/* Panel Top Header */}
      <div className="p-3.5 border-b border-line flex items-center justify-between gap-2 shrink-0 bg-surface">
        <div className="min-w-0">
          <h3 className="font-extrabold text-sm text-main truncate">Tab Revisi & Status</h3>
          <p className="text-[11px] text-muted flex items-center gap-1.5 mt-0.5">
            <span>{item.title}</span>
          </p>
        </div>
        {item.rounds.length > 1 && (
          <select
            value={shownRound?.id ?? ""}
            onChange={(e) => onSelectRound?.(e.target.value)}
            className="rounded-lg border border-line bg-sunken text-main text-[11px] font-bold px-2 py-1 focus:outline-none"
            title="Pilih putaran untuk ditinjau"
          >
            {item.rounds.map((r) => (
              <option key={r.id} value={r.id}>
                Putaran {r.round_no} ({QC_LAYER_LABEL[r.layer]})
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* RINGKASAN STATUS, PUTARAN, & SKOR KARYA */}
        <div className="card p-3.5 space-y-3 bg-sunken/40">
          {/* Baris 1: Status Utama & Putaran Saat Ini */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span
              className={clsx(
                "badge-soft border font-extrabold text-xs shadow-xs",
                QC_STATUS_CONFIG[item.status].badgeCls
              )}
            >
              {QC_STATUS_CONFIG[item.status].label}
            </span>

            <span className="chip font-bold text-main">
              <Layers className="size-3 text-kobalt" />
              Lapis {lapisLabel} · Putaran {shownRound?.round_no ?? rondeLapis.length}
            </span>
          </div>

          {/* Baris 2: Kolom Metrik Ringkasan (Berapa Kali Revisi & Skor Revisi) */}
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            {/* Box 1: Berapa Kali Revisi */}
            <div className="rounded-xl border border-line bg-surface p-2.5 space-y-1">
              <div className="flex items-center gap-1 text-[10px] font-bold text-muted uppercase tracking-wider">
                <RotateCcw className="size-3 text-kobalt" />
                <span>Total Revisi</span>
              </div>
              <div className="text-base font-black text-main">
                {jumlahRevisi === 0 ? "0x" : `${jumlahRevisi}x Revisi`}
              </div>
              <p className="text-[10px] text-muted">
                {jumlahRevisi === 0 ? "Langsung ACC tanpa revisi" : `${jumlahRevisi} kali revisi diminta`}
              </p>
            </div>

            {/* Box 2: Skor Revisi */}
            <div className="rounded-xl border border-line bg-surface p-2.5 space-y-1">
              <div className="flex items-center gap-1 text-[10px] font-bold text-muted uppercase tracking-wider">
                <Award className="size-3 text-amber-500" />
                <span>Skor Revisi</span>
              </div>
              {isSelesaiAcc && skorRevisi !== null ? (
                <>
                  <div className="text-base font-black text-emerald-600 dark:text-emerald-400">
                    {skorRevisi} <span className="text-xs font-bold text-muted">/ 100</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span
                      className={clsx(
                        "inline-block px-1.5 py-0.2 rounded text-[10px] font-bold border",
                        QC_JENIS_CONFIG[jenisAkhir].badgeCls
                      )}
                    >
                      {labelSkor}
                    </span>
                  </div>
                </>
              ) : item.status === "ditolak" ? (
                <>
                  <div className="text-base font-black text-rose-600">0 / 100</div>
                  <p className="text-[10px] text-rose-500 font-semibold">Karya Ditolak</p>
                </>
              ) : (
                <>
                  <div className="text-xs font-bold text-amber-600 dark:text-amber-400 pt-0.5">
                    Dalam Proses
                  </div>
                  <p className="text-[10px] text-muted">Skor keluar setelah ACC</p>
                </>
              )}
            </div>
          </div>

          {/* Baris 3: Revisi Apa Aja (Daftar Kategori Revisi) */}
          <div className="space-y-1.5 pt-1 border-t border-line/60">
            <div className="flex items-center gap-1 text-[11px] font-bold text-main">
              <Tag className="size-3 text-kobalt" />
              <span>Kategori Revisi:</span>
            </div>
            {semuaKategoriRevisi.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {semuaKategoriRevisi.map((kat) => (
                  <span
                    key={kat}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25"
                  >
                    • {kat}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-muted italic">
                {jumlahRevisi === 0
                  ? "Belum ada koreksi yang diminta pada karya ini."
                  : "Koreksi umum tanpa kategori khusus."}
              </p>
            )}
          </div>
        </div>

        {/* DAFTAR CATATAN REVISI (BARIS & KOLOM DENGAN PILL TERPISAH) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h4 className="font-extrabold text-xs text-main">Daftar Catatan Revisi</h4>
              <span className="px-2 py-0.5 rounded-full bg-kobalt/10 text-kobalt font-bold text-[11px] border border-kobalt/20">
                {listAnnotations.length} Catatan
              </span>
            </div>
            {isViewingOpenRound && canReview && listAnnotations.length > 0 && (
              <span className="text-[10px] text-muted">Klik baris untuk loncat detik</span>
            )}
          </div>

          {listAnnotations.length === 0 ? (
            <div className="card border-dashed p-4 text-center text-muted space-y-1.5">
              <MessageSquare className="size-5 mx-auto opacity-40 mb-1" />
              <p className="font-bold text-main text-xs">Belum ada catatan revisi</p>
              <p className="text-[11px] leading-relaxed">
                {canReview && isViewingOpenRound
                  ? "Pause video pada detik yang perlu diperbaiki, beri komentar di layar atau ketik di kolom bawah."
                  : "Tidak ada catatan revisi pada putaran ini."}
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
                      "card p-3 transition-all cursor-pointer relative",
                      isSelected
                        ? "border-kobalt ring-2 ring-kobalt/20 bg-kobalt/[0.04] shadow-sm"
                        : "hover:border-kobalt/40 hover:bg-sunken/60"
                    )}
                  >
                    {/* Header Baris: Pill masing-masing terpisah secara rapi */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {/* Pill 1: Detik / Timestamp */}
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black font-mono bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                          <Clock className="size-3 shrink-0" />
                          {ann.timestampFormatted || "00:00"}
                        </span>

                        {/* Pill 2: Posisi Titik atau Footage */}
                        {isPinned ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                            <span
                              className="size-2 rounded-full shrink-0"
                              style={{ backgroundColor: ann.color || "#2563eb" }}
                            />
                            Titik #{idx + 1}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-purple-500/10 text-purple-700 dark:text-purple-400 border border-purple-500/20">
                            🎬 Catatan Footage
                          </span>
                        )}

                        {/* Pill 3: Pembuat Komentar */}
                        <span className="chip text-[10px] text-muted">
                          <User className="size-2.5 shrink-0" />
                          {ann.author}
                        </span>
                      </div>

                      {/* Aksi Hapus (Jika dalam mode review putaran terbuka) */}
                      <div className="flex items-center gap-1">
                        {isSelected && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-kobalt text-white">
                            Aktif
                          </span>
                        )}
                        {canReview && isViewingOpenRound && onDeleteAnnotation && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteAnnotation(ann.id);
                            }}
                            title="Hapus catatan revisi ini"
                            className="text-muted hover:text-rose-500 p-1 rounded-md transition-colors"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Konten Isi Catatan Revisi */}
                    <div className="mt-2 p-2.5 rounded-xl bg-sunken/80 dark:bg-white/[0.03] border border-line/60 text-xs text-main font-medium leading-relaxed break-words">
                      {ann.text}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* FORM KEPUTUSAN QC (KHUSUS LEADER / PENILAI) */}
        {canReview && item.status === "menunggu" && terbuka && isViewingOpenRound && (
          <div className="card p-3.5 space-y-3.5 border-kobalt/30 bg-kobalt/[0.02]">
            <div className="flex items-center justify-between">
              <p className="font-extrabold text-sm text-main flex items-center gap-2">
                Keputusan QC Putaran {terbuka.round_no}
              </p>
              <span className="text-[10px] text-muted font-bold">Lapis {lapisLabel}</span>
            </div>

            {/* Tingkat Revisi: Minor vs Major */}
            <div className="space-y-1.5">
              <span className="label !mb-0 font-bold">Tingkat Revisi (Jika Minta Revisi)</span>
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
                      "rounded-xl border px-2.5 py-2 font-bold transition-all text-center cursor-pointer text-xs",
                      jenis === j
                        ? QC_JENIS_CONFIG[j].badgeCls + " shadow-xs ring-1 ring-current"
                        : "border-line bg-surface text-muted hover:border-gray-400"
                    )}
                  >
                    {QC_JENIS_CONFIG[j].label}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-muted">
                Revisi Minor dinilai 50% (0.5), Revisi Major dinilai 0% pada skor karya.
              </p>
            </div>

            {/* Kategori Koreksi */}
            <div className="space-y-1.5">
              <span className="label !mb-0 font-bold">Kategori Koreksi (Pilih yang relevan)</span>
              <div className="flex flex-wrap gap-1.5">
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
                        "rounded-full border px-2.5 py-1 text-[11px] transition-all cursor-pointer font-medium",
                        on
                          ? "border-kobalt bg-kobalt/10 text-kobalt dark:text-kobalt font-bold shadow-xs"
                          : "border-line bg-surface text-muted hover:text-main hover:bg-sunken"
                      )}
                    >
                      {k}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Catatan Tambahan */}
            <div>
              <label className="label font-bold" htmlFor="qc-ket">
                Catatan Tambahan untuk Tim (Opsional)
              </label>
              <textarea
                id="qc-ket"
                rows={2}
                maxLength={4000}
                className="textarea w-full text-xs"
                placeholder="Catatan umum atau arahan untuk revisi..."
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
                className="btn-outline col-span-2 !h-8 justify-center text-muted hover:text-rose-600"
              >
                Tolak Karya
              </button>
            </div>
          </div>
        )}

        {/* FORM KIRIM ULANG HASIL REVISI (KHUSUS CREATOR KARYA) */}
        {canResubmit && (item.status === "revisi" || item.status === "ditolak") && (
          <div className="card p-3.5 space-y-3 border-kobalt/40 bg-kobalt/[0.02]">
            <p className="font-extrabold text-sm text-main">
              {item.status === "ditolak" ? "Kirim Ulang Setelah Ditolak" : "Kirim Hasil Revisi"} (Putaran {nextNo})
            </p>
            <p className="text-[11px] text-muted leading-relaxed">
              Setelah perbaikan selesai sesuai catatan revisi di atas, tempelkan link Google Drive / video baru di bawah ini.
            </p>
            <div>
              <label className="label font-bold" htmlFor="qc-url">Link File Baru *</label>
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
              <label className="label font-bold" htmlFor="qc-note">Catatan Tambahan (Opsional)</label>
              <textarea
                id="qc-note"
                rows={2}
                maxLength={2000}
                className="textarea w-full text-xs"
                placeholder="Misal: Sudah potong footage detik 00:02 dan perbaiki subtitle..."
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
          <div className="card p-3.5 space-y-2 border-kobalt/40 bg-kobalt/5">
            <p className="font-extrabold text-main">Teruskan ke SPV?</p>
            <p className="text-muted leading-relaxed text-[11px]">
              Karya sudah di-ACC Leader. Jika diteruskan, SPV akan menerima notifikasi dan menilai di lapis 2.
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

        {/* RIWAYAT SEMUA PUTARAN (COLLAPSIBLE CARD) */}
        <div className="card p-3 space-y-2 bg-sunken/40">
          <button
            type="button"
            onClick={() => setShowHistory(!showHistory)}
            className="w-full flex items-center justify-between text-muted hover:text-main font-bold cursor-pointer py-0.5"
          >
            <span className="text-xs">Riwayat Semua Putaran ({item.rounds.length})</span>
            {showHistory ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>

          {showHistory && (
            <ol className="space-y-2.5 pt-2 border-t border-line">
              {item.rounds.map((r) => (
                <li key={r.id} className="card p-2.5 space-y-1.5 bg-surface">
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
                    className="inline-flex items-center gap-1 text-kobalt font-semibold break-all text-[11px]"
                  >
                    <ExternalLink className="size-3 shrink-0" />
                    Buka link karya
                  </a>
                  {r.note && <p className="text-muted text-[11px]">Catatan pembuat: {r.note}</p>}
                  <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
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
                  {r.kategori && r.kategori.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {r.kategori.map((k) => (
                        <span key={k} className="chip text-[9px] text-muted">
                          {k}
                        </span>
                      ))}
                    </div>
                  )}
                  {r.keterangan && (
                    <p className="text-muted text-[11px] pt-0.5 bg-sunken/60 p-1.5 rounded-lg border border-line/40">
                      Catatan leader: {r.keterangan}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </aside>
  );
}
