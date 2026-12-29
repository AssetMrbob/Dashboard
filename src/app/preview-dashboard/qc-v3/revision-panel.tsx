"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { naskahFromUrl } from "@/lib/naskah-qc";
import { belumAcc, buildQcThreads, type QcThread } from "@/lib/qc-thread";
import { useQcComments } from "@/components/qc/use-qc-comments";
import { QcCommentForm, QcCommentList } from "@/components/qc/qc-comment-list";
import { Button } from "@/components/ui/button";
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
  ArrowUpRight,
  ExternalLink,
  Send,
  ChevronDown,
  ChevronUp,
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
  scriptComments,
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
  /** Komentar halaman naskah, supaya komentar dan keputusan ada di satu panel. */
  scriptComments?: { node: React.ReactNode; count: number; open: number } | null;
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
  // Langkah memilih Minor/Major hanya muncul setelah "Kirim revisi" ditekan.
  const [choosing, setChoosing] = useState(false);
  // Foto untuk komentar yang belum dikirim; diunggah setelah keputusan tersimpan. Anotasinya sendiri tidak diubah.
  const [draftFiles, setDraftFiles] = useState<Record<string, File[]>>({});

  const rondeLapis = item.rounds.filter((r) => r.layer === item.layer);
  const terbuka = rondeLapis.find((r) => r.decision === null);
  const isViewingOpenRound = !shownRound || shownRound.id === terbuka?.id;
  const isNaskah = item.type === "naskah" || !!naskahUrl;
  const qc = useQcComments(item.id, viewerId, operational && !isNaskah, [viewerId, item.creator_id, item.target_leader_id, ...item.rounds.map((r) => r.reviewed_by)]);
  const threads = isNaskah ? [] : buildQcThreads({ item, shown: shownRound, drafts: isViewingOpenRound ? annotations : [], comments: qc.comments, acc: qc.acc });
  const sisa = belumAcc(threads).length;
  const revisiAktif = item.status === "revisi" ? rondeLapis.filter((r) => r.decision === "revisi").at(-1) : undefined;
  const jumlahRevisi = rondeLapis.filter((r) => r.decision === "revisi").length;
  const nextNo = (rondeLapis.at(-1)?.round_no ?? 0) + 1;
  const lapisLabel = QC_LAYER_LABEL[item.layer];
  const changeAnnotation = async (t: QcThread, text: string | null) => {
    if (!t.round || !operational) return false;
    setError("");
    const result = await changeQcAnnotation({ round: t.round.id, annotation: t.key, text });
    if (!result.ok) { setError(result.message); return false; }
    onDone(result.message);
    return true;
  };
  const kabari = (message: string | null) => { setError(message ?? ""); return message === null; };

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
  const nilai = (decision: "revisi" | "acc") => {
    if (decision === "revisi" && !jenis) { setError("Pilih Minor atau Major dulu."); return; }
    // Tidak ada komentar baru, tetapi komentar lama belum beres: tulis alasannya supaya aturan "revisi wajib ada isinya" terpenuhi.
    const alasan = decision === "revisi" && !keterangan.trim() && !kategori.length && !annotations.length && sisa ? `Masih ada ${sisa} komentar yang belum ACC.` : keterangan;
    void jalankan(async () => {
      const r = await (direct&&directScript?directReviewScript({item:item.id,decision,jenis:jenis||undefined,kategori,keterangan,annotations,version:item.updated_at,document:directScript}):invoke("review",{
        item: item.id,
        decision,
        jenis: jenis || undefined,
        kategori,
        keterangan: alasan,
        annotations,
      }));
      if (!r.ok || !qc.ready) return r;
      let gagal = false;
      for (const a of annotations) if (draftFiles[a.id]?.length && await qc.send(a.id, "", draftFiles[a.id])) gagal = true;
      return gagal ? { ...r, message: `${r.message} Sebagian foto gagal terkirim, tambahkan lewat Balas.` } : r;
    });
  };
  const karya = item.type === "naskah" ? "naskah" : item.type === "video" ? "video" : "desain";
  const bolehMenilai = (canReview && item.status === "menunggu" && !!terbuka && isViewingOpenRound) || direct;

  return (
    <aside className={clsx("w-full lg:w-80 xl:w-96 shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--s3-border)] bg-[var(--s3-card)] text-[var(--s3-text)] flex flex-col md:h-auto md:overflow-visible lg:h-full lg:overflow-hidden text-[13px]",item.type!=="naskah"?"h-auto overflow-visible":"h-full overflow-hidden")}>
      {/* Panel Header */}
      <div className="p-3 border-b border-[var(--s3-border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--s3-card)]">
        <div>
          <h3 className="font-bold text-sm text-[var(--s3-text)]">{isNaskah && !scriptComments ? "Penilaian QC" : <>Komentar <span className="font-medium text-[var(--s3-muted)]">{scriptComments ? scriptComments.count : threads.length}</span></>}</h3>
          <p className="text-[11px] text-[var(--s3-muted)]">
            Lapis {lapisLabel} · {jumlahRevisi === 0 ? "Belum ada revisi" : `${jumlahRevisi}x revisi`}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {item.rounds.length > 1 && (
            <Select value={shownRound?.id ?? item.rounds[0]?.id} onValueChange={(value) => onSelectRound?.(value)}><SelectTrigger aria-label="Pilih putaran" className="h-8 min-w-0 max-w-[155px] rounded-lg px-2 text-[11px]"><SelectValue /></SelectTrigger><SelectContent>{item.rounds.map((r) => <SelectItem key={r.id} value={r.id}>Putaran {r.round_no} ({QC_LAYER_LABEL[r.layer]})</SelectItem>)}</SelectContent></Select>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {revisiAktif && <div className="rounded-xl bg-[var(--s3-nested)] px-3.5 py-3 text-[13px] leading-5">
          <strong className="text-[var(--s3-warn)]">{revisiAktif.jenis ? QC_JENIS_CONFIG[revisiAktif.jenis].label : "Revisi"}</strong>
          {revisiAktif.kategori.length > 0 && <span className="text-[var(--s3-muted)]"> · {revisiAktif.kategori.join(", ")}</span>}
        </div>}
        {scriptComments?.node}
        {!isNaskah && <div>
          {qc.ready && <QcCommentForm label="Tulis catatan" placeholder="Tulis catatan…" busy={qc.busy} onSend={async (text, files) => kabari(await qc.send(null, text, files))} />}
          {threads.length === 0 ? <p className="py-6 text-center text-[13px] text-[var(--s3-muted)]">
            {bolehMenilai ? latestDesignId ? "Belum ada komentar. Klik bagian desain yang perlu diperbaiki." : "Belum ada komentar. Tulis di kolom bawah karya, atau klik bagian yang perlu diperbaiki." : "Belum ada komentar."}
          </p> : <QcCommentList threads={threads} viewerId={viewerId} avatarFor={(id) => id ? qc.avatars[id] : null} activeId={activeReferenceId ?? activeAnnotationId} interactive={qc.ready} busy={qc.busy || pending}
            canAcc={canReview && item.status !== "acc" && (shownRound?.layer ?? item.layer) === item.layer}
            assetName={(id) => bundle.assets.find((a) => a.assetId === id)?.name}
            onSelect={(t) => { if (!t.ann) return; if (t.earlier) onSelectReference?.(t.ann); else onSelectAnnotation?.(t.ann); }}
            onReply={async (key, text, files) => kabari(await qc.send(key, text, files))}
            onAcc={(id, on) => void qc.setAccepted(id, on).then(kabari)}
            onRemove={(c) => void askConfirm("Hapus komentar ini?").then((ok) => { if (ok) void qc.remove(c).then(kabari); })}
            onDeleteDraft={bolehMenilai ? onDeleteAnnotation : undefined}
            draftFiles={draftFiles} onDraftFiles={(id, files) => setDraftFiles((p) => ({ ...p, [id]: files }))}
            canEditAnn={(t) => operational && !!t.ann && !!t.round?.decision && (t.ann.authorId ?? t.round.reviewed_by) === viewerId && t.round.reviewed_by === viewerId}
            onEditAnn={changeAnnotation} />}
          {error && !bolehMenilai && !(canResubmit && (item.status === "revisi" || item.status === "ditolak")) && !canForward && <p role="alert" className="pt-2 text-[13px] font-semibold text-[var(--s3-bad)]">{error}</p>}
        </div>}

        {naskahUrl && canReview && item.status === "menunggu" && terbuka && isViewingOpenRound && (
          <p className="text-[11px] text-[var(--s3-muted)]">Komentar di naskah hanya catatan. Revisi dihitung saat Anda menekan Kirim revisi.</p>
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
      {bolehMenilai && <div className="shrink-0 space-y-3 border-t border-[var(--s3-line)] bg-[var(--s3-nested)] p-4 lg:max-h-[70%] lg:overflow-y-auto">
        {direct && <p className="text-xs text-[var(--s3-muted)]">Menilai versi naskah yang tersimpan. Putaran {nextNo} dibuat otomatis.{!directScript?.ready && " Simpan atau muat ulang naskah terlebih dahulu."}</p>}
        {!choosing ? <>
          {scriptComments && <p className="text-[13px] text-[var(--s3-muted)]">{scriptComments.open ? `${scriptComments.open} komentar belum ACC.` : scriptComments.count ? "Semua komentar sudah ACC." : "Tidak ada komentar yang menunggu ACC."}</p>}
          {!isNaskah && <p className="text-[13px] text-[var(--s3-muted)]">{annotations.length + sisa ? `${annotations.length + sisa} komentar belum ACC.` : threads.some((t) => t.ann) ? "Semua komentar sudah ACC." : "Belum ada komentar revisi."}</p>}
          <div className="flex gap-2">
            <Button className="flex-1 px-2" disabled={pending || (direct && !directScript?.ready)} onClick={() => nilai("acc")}>ACC {karya}</Button>
            <Button className="flex-1 px-2" variant="secondary" disabled={pending || (direct && !directScript?.ready)} onClick={() => { setError(""); setChoosing(true); }}>Kirim revisi</Button>
          </div>
        </> : <>
          <fieldset><legend className="mb-2 text-[13px] font-bold">Tingkat revisi</legend>
            <div className="flex gap-2">{(["minor", "major"] as const).map((j) => <button key={j} type="button" aria-pressed={jenis === j} onClick={() => { setJenis(j); setError(""); }}
              className={clsx("s3-focus min-h-13 flex-1 cursor-pointer rounded-xl border-2 px-2 py-1.5 text-[14px] font-bold", jenis === j ? "border-[var(--s3-action)] bg-[var(--s3-soft)]" : "border-[var(--s3-line)]")}>
              {j === "minor" ? "Minor" : "Major"}<span className="block text-xs font-medium text-[var(--s3-muted)]">{j === "minor" ? "Perbaikan kecil" : "Ubah banyak"}</span></button>)}</div>
          </fieldset>
          <fieldset><legend className="mb-2 text-[13px] font-bold">Kategori <span className="font-medium text-[var(--s3-muted)]">(opsional)</span></legend>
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
                        "s3-focus rounded-lg border px-2.5 py-1.5 text-[13px] min-h-9 transition-all cursor-pointer",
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
                    className="s3-focus w-32 rounded-lg border border-[var(--s3-brand-border)] bg-transparent px-2.5 py-1.5 text-[13px] min-h-9 text-[var(--s3-text)] outline-none placeholder:text-[var(--s3-muted)]"
                  />
                ) : (
                  <button
                    type="button"
                    title="Tambah kategori koreksi"
                    aria-label="Tambah kategori koreksi"
                    onClick={() => setAddingKategori(true)}
                    className="s3-focus inline-flex items-center justify-center rounded-lg border border-[var(--s3-border)] px-2.5 py-1.5 text-[13px] min-h-9 text-[var(--s3-muted)] transition-all cursor-pointer hover:text-[var(--s3-text)]"
                  >
                    <Plus className="size-3.5" aria-hidden />
                  </button>
                ))}
              </div>
          </fieldset>
          <input id="qc-ket" aria-label="Catatan tambahan" maxLength={4000} placeholder="Catatan tambahan (opsional)" value={keterangan} onChange={(e) => { setKeterangan(e.target.value); setError(""); }}
            className="h-11 w-full border-b border-[var(--s3-line)] !bg-transparent !shadow-none text-[14px] outline-none placeholder:text-[var(--s3-muted)]" />
          <div className="flex gap-2">
            <Button variant="ghost" disabled={pending} onClick={() => { setChoosing(false); setError(""); }}>Batal</Button>
            <Button className="flex-1 px-2" disabled={pending || !jenis || (direct && !directScript?.ready)} onClick={() => nilai("revisi")}>{pending ? "Mengirim…" : jenis ? `Kirim revisi ${jenis}` : "Pilih Minor atau Major"}</Button>
          </div>
        </>}
        {error && <p role="alert" className="text-[13px] font-semibold text-[var(--s3-bad)]">{error}</p>}
      </div>}
    </aside>
  );
}

function rondeLapis_lastUrl(item: QcItem): string | null {
  return [...item.rounds].reverse().find((r) => r.layer === 1)?.file_url ?? null;
}
