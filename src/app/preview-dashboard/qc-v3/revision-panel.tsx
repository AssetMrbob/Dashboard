"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { naskahFromUrl } from "@/lib/naskah-qc";
import { annotationTimestamp } from "@/lib/qc-annotation-visibility";
import { blocksToText } from "@/lib/block-text";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import { mutateQcPreview } from "./actions";
import { directReviewScript } from "./qc-actions";
import { changeQcAnnotation } from "./qc-actions";
import type { ScriptReviewContextValue } from "@/components/spv3/script-review-context";
import { QcVideoUpload, type UploadedVideo } from "@/components/qc/video-upload";
import { effectiveWorkUrl, videoKeyFromUrl } from "@/lib/qc-video-key";
import {designBundleId,type DesignAsset} from "@/lib/qc-design-assets";
import {QcDesignUpload,useDesignBundle} from "@/components/qc/design-upload";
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
  Plus,
} from "lucide-react";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
// Preview must never invoke a production mutation.
const previewOnly = async (_input: unknown) => ({ ok: false, message: "Pratinjau UI — keputusan tidak dikirim." });
import {
  QC_JENIS_CONFIG,
  kategoriQc,
  kategoriScope,
  QC_KATEGORI_CUSTOM_MAX,
  QC_LAYER_LABEL,
  QC_STATUS_CONFIG,
  putaranRevisiSebelumnya,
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

export function QcRevisionPanelPreview({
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
  activeReferenceId,
  onSelectReference,
  operational=false,
  directScript,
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
  activeReferenceId?: string | null;
  onSelectReference?: (ann: QcAnnotation) => void;
  operational?:boolean;
  directScript?:ScriptReviewContextValue;
  viewerId: string;
}) {
  const [pending, start] = useTransition();
  const busy=useRef(false);
  const invoke=(action:"review"|"resubmit"|"forward"|"finish",input:unknown)=>operational?mutateQcPreview({action,input,version:item.updated_at,round:action==="review"?shownRound?.id:undefined}):previewOnly(input);
  const [error, setError] = useState("");
  const [jenis, setJenis] = useState<"minor" | "major" | "">("");
  const [kategori, setKategori] = useState<string[]>([]);
  // Kategori tambahan buatan Leader, dipakai bersama (tabel qc_custom_categories).
  const scope = kategoriScope(item.type, item.team?.slug);
  const [customKategori, setCustomKategori] = useState<string[]>([]);
  const [addingKategori, setAddingKategori] = useState(false);
  const [newKategori, setNewKategori] = useState("");
  const [savingKategori, setSavingKategori] = useState(false);
  useEffect(() => {
    if (!operational) return;
    let alive = true;
    void createClient().from("qc_custom_categories").select("name").eq("scope", scope).order("created_at")
      .then(({ data, error }) => { if (alive && !error) setCustomKategori((data ?? []).map((r: { name: string }) => r.name)); });
    return () => { alive = false; };
  }, [operational, scope]);
  const daftarKategori = [...kategoriQc(item.type, item.team?.slug), ...customKategori]
    .filter((k, i, all) => all.findIndex((x) => x.toLowerCase() === k.toLowerCase()) === i);
  const tambahKategori = async () => {
    const name = newKategori.trim().replace(/\s+/g, " ").slice(0, QC_KATEGORI_CUSTOM_MAX);
    if (!name) { setAddingKategori(false); return; }
    const existing = daftarKategori.find((k) => k.toLowerCase() === name.toLowerCase());
    if (existing) {
      setKategori((p) => (p.includes(existing) ? p : [...p, existing]));
      setNewKategori(""); setAddingKategori(false); return;
    }
    if (operational) {
      setSavingKategori(true);
      const { error: insertError } = await createClient().from("qc_custom_categories").insert({ scope, name });
      setSavingKategori(false);
      if (insertError && insertError.code !== "23505") {
        setError(insertError.code === "42501" ? "Hanya Leader yang bisa menambah kategori." : "Kategori gagal disimpan. Coba lagi.");
        return;
      }
    }
    setCustomKategori((p) => [...p, name]);
    setKategori((p) => [...p, name]);
    setNewKategori(""); setAddingKategori(false); setError("");
  };
  const [keterangan, setKeterangan] = useState("");
  // Naskah: link tetap halaman naskah yang sama, jadi tidak perlu ditempel ulang.
  const [finished, setFinished] = useState(false);
  const hasTempVideo = !!videoKeyFromUrl(rondeLapis_lastUrl(item));
  const naskahUrl = [...item.rounds].reverse().map((r) => r.file_url).find((u) => !!naskahFromUrl(u)) ?? "";
  const [url, setUrl] = useState(naskahUrl);
  const [video, setVideo] = useState<UploadedVideo | null>(null);
  const [videoBusy, setVideoBusy] = useState(false);
  const latestDesignId=item.type==="desain"?designBundleId(item.rounds.at(-1)?.file_url):null;
  const bundle=useDesignBundle(latestDesignId);
  const [replacementAssets,setReplacementAssets]=useState<DesignAsset[]|null>(null);
  const [designBusy,setDesignBusy]=useState(false);
  const revisionAssets=replacementAssets??bundle.assets;
  const [note, setNote] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  const rondeLapis = item.rounds.filter((r) => r.layer === item.layer);
  const terbuka = rondeLapis.find((r) => r.decision === null);
  const isViewingOpenRound = !shownRound || shownRound.id === terbuka?.id;
  const listAnnotations = isViewingOpenRound ? annotations : shownRound?.annotations ?? [];
  const revisiLalu = item.type === "naskah" ? null : putaranRevisiSebelumnya(item.rounds, shownRound);
  const jumlahRevisi = rondeLapis.filter((r) => r.decision === "revisi").length;
  const nextNo = (rondeLapis.at(-1)?.round_no ?? 0) + 1;
  const lapisLabel = QC_LAYER_LABEL[item.layer];
  const changeAnnotation = (id: string, text: string | null) => {
    if (!shownRound || !operational) return;
    setError("");
    start(async () => {
      const result = await changeQcAnnotation({ round: shownRound.id, annotation: id, text });
      if (!result.ok) { setError(result.message); return; }
      setEditingId(null);
      onDone(result.message);
    });
  };

  const jalankan = async (fn: () => Promise<{ ok: boolean; message: string }>) => {
    if(busy.current)return;
    if(operational&&!await askConfirm("Kirim keputusan atau revisi QC aktual?"))return;
    setError("");busy.current=true;
    start(async () => {
      try {
      const r = await fn();
      if (!r.ok) return setError(r.message);
      setJenis("");
      setKategori([]);
      setKeterangan("");
      setUrl("");
      setNote("");
      onDone(r.message);
      }catch{setError("Perubahan belum dapat dikonfirmasi. Muat ulang sebelum mencoba lagi.");}
      finally{busy.current=false;}
    });
  };

  const direct=!!(operational&&canReview&&directScript&&item.type==="naskah"&&item.status==="revisi"&&naskahUrl);
  const nilai = (decision: "revisi" | "acc" | "ditolak") =>
    jalankan(() =>
      direct&&directScript?directReviewScript({item:item.id,decision,jenis:jenis||undefined,kategori,keterangan,annotations,version:item.updated_at,document:directScript}):invoke("review",{
        item: item.id,
        decision,
        jenis: jenis || undefined,
        kategori,
        keterangan,
        annotations,
      })
    );

  return (
    <aside className={clsx("w-full lg:w-80 xl:w-96 shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--s3-border)] bg-[var(--s3-card)] text-[var(--s3-text)] flex flex-col md:h-auto md:overflow-visible lg:h-full lg:overflow-hidden text-[13px]",item.type!=="naskah"?"h-auto overflow-visible":"h-full overflow-hidden")}>
      {/* Panel Header */}
      <div className="p-3 border-b border-[var(--s3-border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--s3-card)]">
        <div>
          <h3 className="font-bold text-sm text-[var(--s3-text)]">Daftar Revisi & Penilaian</h3>
          <p className="text-[11px] text-[var(--s3-muted)]">
            Lapis {lapisLabel} · {jumlahRevisi === 0 ? "Belum ada revisi" : `${jumlahRevisi}x revisi`}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {item.rounds.length > 1 && (
            <Select value={shownRound?.id ?? item.rounds[0]?.id} onValueChange={(value) => onSelectRound?.(value)}><SelectTrigger aria-label="Pilih putaran" className="h-8 min-w-0 max-w-[155px] rounded-lg px-2 text-[11px]"><SelectValue /></SelectTrigger><SelectContent>{item.rounds.map((r) => <SelectItem key={r.id} value={r.id}>Putaran {r.round_no} ({QC_LAYER_LABEL[r.layer]})</SelectItem>)}</SelectContent></Select>
          )}
          <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-bold text-xs border border-blue-500/20">
            {listAnnotations.length}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* CEK HASIL REVISI: catatan putaran sebelumnya, dibuka pada karya versi ini. */}
        {revisiLalu && onSelectReference && (
          <section aria-label="Cek hasil revisi" className="space-y-2">
            <div>
              <h4 className="text-[12px] font-bold text-[var(--s3-text)]">Cek hasil revisi Putaran {revisiLalu.round_no}</h4>
              {revisiLalu.annotations.length > 0 && <p className="text-[11px] text-[var(--s3-muted)]">
                {item.type === "video" ? "Klik catatan untuk lompat ke menitnya di video ini. Menit bisa bergeser jika durasi berubah." : "Klik catatan untuk melihat bagian itu di desain ini."}
              </p>}
            </div>
            {revisiLalu.kategori.length > 0 && <p className="text-[11px] text-[var(--s3-muted)]">Bagian: <span className="font-semibold text-[var(--s3-text)]">{revisiLalu.kategori.join(", ")}</span></p>}
            {revisiLalu.keterangan && <p className="whitespace-pre-wrap break-words text-xs text-[var(--s3-text)]">{revisiLalu.keterangan}</p>}
            {revisiLalu.annotations.length > 0 && <ol className="space-y-1.5">
              {revisiLalu.annotations.map((ann, idx) => {
                const menit = annotationTimestamp(ann);
                const aset = ann.assetId ? bundle.assets.find((a) => a.assetId === ann.assetId)?.name : null;
                const lokasi = [aset, ann.page ? `Hal. ${ann.page}` : null, ann.x < 0 || ann.y < 0 ? "Catatan umum" : ann.width ? `Kotak #${idx + 1}` : `Titik #${idx + 1}`].filter(Boolean).join(" · ");
                return (
                  <li key={ann.id}>
                    <button
                      type="button"
                      aria-pressed={activeReferenceId === ann.id}
                      onClick={() => onSelectReference(ann)}
                      className={clsx(
                        "s3-focus flex w-full items-start gap-2 rounded-xl border p-2.5 text-left transition-colors",
                        activeReferenceId === ann.id ? "border-amber-500 bg-amber-500/10" : "border-[var(--s3-border)] hover:bg-[var(--s3-nested)]"
                      )}
                    >
                      {menit && <span className="s3-tnum inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--s3-soft)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--s3-action-text)]"><Clock className="size-3" />{menit}</span>}
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-xs font-medium text-[var(--s3-text)]">{ann.text}</span>
                        <span className="block break-words text-[11px] text-[var(--s3-muted)]">{lokasi}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>}
          </section>
        )}

        {/* LIST OF REVISION NOTES (TIMESTAMPS & PINS) — naskah memakai komentar di halaman naskah. */}
        {!(naskahUrl && listAnnotations.length === 0) && <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="block mb-1.5 text-[12px] font-medium !mb-0 font-bold text-[var(--s3-text)]">{latestDesignId?"Catatan revisi per aset":"Catatan Revisi Detik / Titik"}</span>
            {isViewingOpenRound && canReview && listAnnotations.length > 0 && (
              <span className="text-[10px] text-[var(--s3-muted)]">{latestDesignId?"Klik catatan untuk memilih aset":"Klik kartu untuk loncat ke detik video"}</span>
            )}
          </div>

          {listAnnotations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--s3-border)] p-4 text-center text-[var(--s3-muted)] space-y-1">
              <MessageSquare className="size-5 mx-auto opacity-40 mb-1" />
              <p className="font-semibold text-[var(--s3-text)] text-xs">Belum ada catatan revisi</p>
              <p className="text-[11px]">
                {canReview && isViewingOpenRound
                  ? latestDesignId?"Pilih aset dan beri titik atau catatan halaman.":"Pause video di detik yang salah, klik di layar atau ketik di kolom bawah untuk menambah poin revisi."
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
                        : "border-[var(--s3-border)] hover:border-blue-400/50 hover:bg-[var(--s3-nested)]"
                    )}
                  >
                    <div className="flex items-start gap-2">
                      {/* Pin index number OR Footage icon */}
                      {isPinned ? (
                        <span
                          className="size-5 shrink-0 rounded-full text-white text-[10px] font-bold flex items-center justify-center shadow-xs mt-0.5"
                          style={{ backgroundColor: ann.color || "#2563eb" }}
                          title="Titik spesifik di frame"
                        >
                          {idx + 1}
                        </span>
                      ) : (
                        <span
                          className="size-5 shrink-0 rounded-md bg-blue-500/15 text-blue-500 text-[10px] font-bold flex items-center justify-center mt-0.5"
                          title="Catatan footage di detik ini"
                        >
                          🎬
                        </span>
                      )}

                      {/* Content */}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {annotationTimestamp(ann) && (
                            <span className="inline-flex items-center gap-1 font-bold text-blue-600 dark:text-blue-400 bg-blue-500/10 border border-blue-500/20 px-1.5 py-0.2 rounded-md text-[10px]">
                              <Clock className="size-2.5" />
                              {annotationTimestamp(ann)}
                            </span>
                          )}
                          <span className="text-[10px] font-medium text-[var(--s3-muted)]">
                            {ann.assetId?`${isPinned?`Titik #${idx+1}`:"Catatan umum"}${ann.page?` · Hal. ${ann.page}`:""} · ${bundle.assets.find(a=>a.assetId===ann.assetId)?.name??"Aset"}`:isPinned ? `Titik #${idx + 1}` : "Catatan Footage"} · {ann.author}
                          </span>
                        </div>
                        {editingId === ann.id ? <div className="space-y-1"><textarea aria-label="Edit komentar QC" value={editingText} onClick={(e) => e.stopPropagation()} onChange={(e) => setEditingText(e.target.value)} maxLength={500} className="w-full rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-2 text-xs"/><div className="flex gap-2"><button type="button" disabled={pending || !editingText.trim()} onClick={(e) => { e.stopPropagation(); changeAnnotation(ann.id, editingText.trim()); }}>Simpan</button><button type="button" onClick={(e) => { e.stopPropagation(); setEditingId(null); }}>Batal</button></div></div> : <p className="text-[var(--s3-text)] leading-relaxed break-words font-medium text-xs">{ann.text}</p>}
                      </div>

                      {operational && shownRound?.decision && (ann.authorId ?? shownRound.reviewed_by) === viewerId && <div className="flex"><button type="button" title="Edit komentar" onClick={(e) => { e.stopPropagation(); setEditingId(ann.id); setEditingText(ann.text ?? ""); }} className="p-1 text-[var(--s3-muted)]"><Pencil className="size-3.5"/></button><button type="button" title="Hapus komentar" disabled={pending} onClick={(e) => { e.stopPropagation(); changeAnnotation(ann.id, null); }} className="p-1 text-[var(--s3-muted)]"><Trash2 className="size-3.5"/></button></div>}
                      {/* Delete button (if reviewing this open round) */}
                      {canReview && isViewingOpenRound && onDeleteAnnotation && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteAnnotation(ann.id);
                          }}
                          title="Hapus catatan ini"
                          className="text-[var(--s3-muted)] hover:text-rose-600 p-1 rounded-md opacity-60 hover:opacity-100 transition-opacity"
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
        </div>}

        {naskahUrl && canReview && item.status === "menunggu" && terbuka && isViewingOpenRound && (
          <p className="text-[11px] text-[var(--s3-muted)]">Komentar di naskah hanya catatan. Revisi dihitung saat Anda menekan Minta Revisi.</p>
        )}

        {/* REVIEW FORM (FOR LEADER) */}
        {((canReview && item.status === "menunggu" && terbuka && isViewingOpenRound)||direct) && (
          <div className="space-y-3 rounded-2xl border border-[var(--s3-border)] bg-[var(--s3-nested)] p-3.5 shadow-xs">
            <p className="font-bold text-sm text-[var(--s3-text)] flex items-center gap-2">
              {direct?"Review hasil revisi":"Keputusan QC"} Putaran {terbuka?.round_no??nextNo}
            </p>

            {direct&&<p className="text-xs text-[var(--s3-muted)]">Reviewer dapat langsung menilai versi naskah yang tersimpan. Putaran baru dibuat otomatis.{!directScript?.ready&&" Simpan atau muat ulang naskah terlebih dahulu."}</p>}
            {/* Jenis Revisi: Minor vs Major */}
            <div className="space-y-1.5">
              <span className="block mb-1.5 text-[12px] font-medium !mb-0 font-semibold">Tingkat Revisi (Jika Minta Revisi)</span>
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
                        : "border-[var(--s3-border)] text-[var(--s3-muted)] hover:border-gray-400"
                    )}
                  >
                    {QC_JENIS_CONFIG[j].label}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-[var(--s3-muted)]">
                Minor bernilai 0.5 dan Major bernilai 0 pada skor revisi.
              </p>
            </div>

            {/* Kategori Revisi */}
            <div className="space-y-1.5">
              <span className="block mb-1.5 text-[12px] font-medium !mb-0 font-semibold">Kategori Koreksi</span>
              <div className="flex flex-wrap gap-1">
                {daftarKategori.map((k) => {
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
                        "s3-focus rounded-lg border px-2.5 py-1.5 text-[12px] transition-all cursor-pointer",
                        on
                          ? "border-[var(--s3-brand-border)] bg-[var(--s3-soft)] text-[var(--s3-action-text)] font-semibold"
                          : "border-[var(--s3-border)] text-[var(--s3-muted)] hover:text-[var(--s3-text)]"
                      )}
                    >
                      {k}
                    </button>
                  );
                })}
                {canReview && (addingKategori ? (
                  <input
                    autoFocus
                    aria-label="Nama kategori baru"
                    placeholder="Kategori baru"
                    value={newKategori}
                    maxLength={QC_KATEGORI_CUSTOM_MAX}
                    disabled={savingKategori}
                    onChange={(e) => setNewKategori(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") { e.preventDefault(); void tambahKategori(); }
                      if (e.key === "Escape") { e.preventDefault(); setNewKategori(""); setAddingKategori(false); }
                    }}
                    onBlur={() => { if (!savingKategori) void tambahKategori(); }}
                    className="s3-focus w-32 rounded-lg border border-[var(--s3-brand-border)] bg-transparent px-2.5 py-1.5 text-[12px] text-[var(--s3-text)] outline-none placeholder:text-[var(--s3-muted)]"
                  />
                ) : (
                  <button
                    type="button"
                    title="Tambah kategori koreksi"
                    aria-label="Tambah kategori koreksi"
                    onClick={() => setAddingKategori(true)}
                    className="s3-focus inline-flex items-center justify-center rounded-lg border border-[var(--s3-border)] px-2.5 py-1.5 text-[12px] text-[var(--s3-muted)] transition-all cursor-pointer hover:text-[var(--s3-text)]"
                  >
                    <Plus className="size-3.5" aria-hidden />
                  </button>
                ))}
              </div>
            </div>

            {/* Keterangan umum (opsional bila sudah ada poin-poin pin) */}
            <div>
              <label className="block mb-1.5 text-[12px] font-medium" htmlFor="qc-ket">
                Catatan Tambahan (Opsional)
              </label>
              <textarea
                id="qc-ket"
                rows={2}
                maxLength={4000}
                className="s3-focus w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-2.5 text-[13px]"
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
                disabled={pending||(direct&&!directScript?.ready)}
                onClick={() => nilai("acc")}
                className="s3-focus inline-flex items-center gap-2 rounded-xl bg-[#19875F] hover:brightness-110 text-white font-semibold h-10 justify-center disabled:opacity-50"
              >
                <CheckCircle2 className="size-4" />
                {item.type==="naskah"?"ACC Naskah":"ACC Konten"}
              </button>
              <button
                type="button"
                disabled={pending||(direct&&!directScript?.ready)}
                onClick={() => nilai("revisi")}
                className="s3-focus inline-flex items-center gap-2 rounded-xl bg-[#C34A4A] hover:brightness-110 text-white font-semibold h-10 justify-center disabled:opacity-50"
              >
                <AlertTriangle className="size-4" />
                Minta Revisi
              </button>
              {!direct&&<button
                type="button"
                disabled={pending}
                onClick={() => nilai("ditolak")}
                className="s3-focus col-span-2 h-9 rounded-xl border border-[var(--s3-border)] text-[var(--s3-bad)] hover:bg-[var(--s3-bad-soft)]"
              >
                Tolak Karya
              </button>}
            </div>
          </div>
        )}

        {/* RESUBMIT FORM (FOR CREATOR WHEN REVISION REQUESTED) */}
        {canResubmit && !direct && (item.status === "revisi" || item.status === "ditolak") && (
          <div className="space-y-3 rounded-2xl border border-[var(--s3-border)] bg-[var(--s3-nested)] p-3.5">
            <p className="font-bold text-[var(--s3-text)]">
              {item.status === "ditolak" ? "Kirim Ulang Setelah Ditolak" : "Kirim Hasil Revisi"} (Putaran {nextNo})
            </p>
            {naskahUrl ? <p className="text-[11px] text-[var(--s3-muted)]">Perbaiki langsung di halaman naskah, lalu kirim ulang.</p> : <>
            <p className="text-[11px] text-[var(--s3-muted)]">
              Setelah tim selesai memperbaiki sesuai catatan di atas, {latestDesignId?"ganti hanya file yang perlu diperbaiki.":item.type === "video" ? "unggah video hasil revisi di bawah ini." : "tempelkan link file baru di bawah ini."}
            </p>
            {latestDesignId?(
              bundle.loading?<p>Memuat aset…</p>:bundle.error?<div role="alert">{bundle.error}<button type="button" onClick={bundle.retry} className="ml-2 underline">Coba lagi</button></div>:<QcDesignUpload value={revisionAssets} onChange={setReplacementAssets} onBusyChange={setDesignBusy} disabled={pending||!operational} replaceOnly/>
            ):item.type === "video" ? (
              <QcVideoUpload value={video} onChange={setVideo} onBusyChange={setVideoBusy} disabled={pending} />
            ) : (
            <div>
              <label className="block mb-1.5 text-[12px] font-medium" htmlFor="qc-url">Link File Baru *</label>
              <Input
                id="qc-url"
                type="url"
                className="text-[13px]"
                placeholder="https://drive.google.com/…"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setError("");
                }}
              />
            </div>
            )}
            </>}
            <div>
              <label className="block mb-1.5 text-[12px] font-medium" htmlFor="qc-note">Catatan Tambahan (Opsional)</label>
              <textarea
                id="qc-note"
                rows={2}
                maxLength={2000}
                className="s3-focus w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-2.5 text-[13px]"
                placeholder="Misal: Sudah potong detik 00:02 dan perbaiki subtitle..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            {error && <p role="alert" className="text-rose-600 font-semibold">{error}</p>}
            <button
              type="button"
              disabled={pending || videoBusy || designBusy || (!!latestDesignId&&(bundle.loading||!!bundle.error||!revisionAssets.length))}
              onClick={() => { if (videoBusy||designBusy) return setError("Tunggu sampai unggahan selesai."); if(latestDesignId){if(!revisionAssets.length||!revisionAssets.some(a=>!bundle.assets.some(b=>b.assetId===a.assetId&&b.versionId===a.versionId)))return setError("Ganti minimal satu file desain.");jalankan(()=>invoke("resubmit",{item:item.id,note,assets:revisionAssets.map(({assetId,versionId})=>({assetId,versionId}))}));return;} if (item.type === "video" && !video) return setError("Unggah videonya dulu."); jalankan(() => invoke("resubmit",{ item: item.id, url: item.type === "video" ? effectiveWorkUrl("", video?.key, window.location.origin) : url, note })); }}
              className="s3-focus flex items-center gap-2 rounded-xl bg-[var(--s3-action)] text-[var(--s3-on-action)] w-full justify-center h-9"
            >
              <Send className="size-4" />
              {item.status === "ditolak" ? "Kirim Ulang" : `Kirim Revisi (Putaran ${nextNo})`}
            </button>
          </div>
        )}

        {/* FORWARD TO SPV */}
        {canForward && item.status === "acc" && item.layer === 1 && !item.forwarded_at && !finished && (
          <div className="space-y-2 rounded-2xl border border-[var(--s3-border)] p-3 bg-[var(--s3-nested)]">
            <p className="font-bold text-[var(--s3-text)]">Teruskan ke SPV?</p>
            <p className="text-[var(--s3-muted)] leading-relaxed text-[11px]">
              Jika diteruskan, SPV akan menerima notifikasi dan menilai di lapis 2.
            </p>
            {error && <p role="alert" className="text-rose-600 font-semibold">{error}</p>}
            <button
              type="button"
              disabled={pending}
              onClick={() => jalankan(() => invoke("forward",{ item: item.id }))}
              className="s3-focus flex items-center gap-2 rounded-xl bg-[var(--s3-action)] text-[var(--s3-on-action)] w-full justify-center h-9"
            >
              <ArrowUpRight className="size-4" />
              Kirim ke SPV
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => jalankan(async () => { const r = await invoke("finish", { item: item.id }); if (r.ok) setFinished(true); return r; })}
              className="s3-focus flex items-center gap-2 rounded-xl border border-[var(--s3-border)] w-full justify-center h-9 hover:bg-[var(--s3-soft)]"
            >
              {latestDesignId?"Tidak, selesai (hapus desain sementara)":hasTempVideo ? "Tidak, selesai (hapus video sementara)" : "Tidak, selesai"}
            </button>
          </div>
        )}

        {/* ROUNDS HISTORY COLLAPSIBLE */}
        <div className="border-t border-[var(--s3-border)] pt-3 space-y-2">
          <button
            type="button"
            onClick={() => setShowHistory(!showHistory)}
            className="w-full flex items-center justify-between text-[var(--s3-muted)] hover:text-[var(--s3-text)] font-semibold cursor-pointer py-1"
          >
            <span>Riwayat Semua Putaran ({item.rounds.length})</span>
            {showHistory ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>

          {showHistory && (
            <ol className="space-y-2.5 pt-1">
              {item.rounds.map((r) => (
                <li key={r.id} className="rounded-xl border border-[var(--s3-border)] p-2.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--s3-text)]">
                      Lapis {QC_LAYER_LABEL[r.layer]} · Putaran {r.round_no}
                    </span>
                    <span className="text-[10px] text-[var(--s3-muted)]">{tgl(r.submitted_at)}</span>
                  </div>
                  {designBundleId(r.file_url)?<button type="button" onClick={()=>onSelectRound?.(r.id)} className="text-[11px] font-semibold text-[var(--s3-action-text)]">Lihat aset putaran ini</button>:<a
                    href={r.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold break-all text-[11px]"
                  >
                    <ExternalLink className="size-3 shrink-0" />
                    {naskahFromUrl(r.file_url)?"Buka naskah saat ini":"Buka link karya"}
                  </a>}
                  {naskahFromUrl(r.file_url)&&(r.script_snapshot?<details className="rounded-md border border-[var(--s3-border)] p-2"><summary className="cursor-pointer text-[var(--s3-action-text)] font-medium">{r.round_no===1&&r.layer===1?"Lihat versi awal":"Lihat versi yang diajukan"}</summary><div className="mt-2 space-y-2"><p className="font-semibold break-words">{r.script_snapshot.title}</p><pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed max-h-[60vh] overflow-y-auto">{blocksToText(r.script_snapshot.content)||"Naskah kosong"}</pre></div></details>:<p className="text-[11px] text-[var(--s3-muted)]">Snapshot versi lama tidak tersedia. Link membuka isi naskah saat ini.</p>)}
                  {!designBundleId(r.file_url)&&!naskahFromUrl(r.file_url)&&<p className="text-[10px] text-[var(--s3-muted)]">Link asli putaran ini; file eksternal bisa berubah jika ditimpa.</p>}
                  {r.note && <p className="text-[var(--s3-muted)] text-[11px]">Catatan: {r.note}</p>}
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
                  {r.keterangan && <p className="text-[var(--s3-muted)] text-[11px] pt-0.5">{r.keterangan}</p>}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </aside>
  );
}

function rondeLapis_lastUrl(item: QcItem): string | null {
  return [...item.rounds].reverse().find((r) => r.layer === 1)?.file_url ?? null;
}
