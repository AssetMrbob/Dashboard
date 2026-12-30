"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { naskahFromUrl } from "@/lib/naskah-qc";
import { belumAcc, buildQcThreads, catatanAsli, penilai, type QcThread } from "@/lib/qc-thread";
import { useQcComments } from "@/components/qc/use-qc-comments";
import { QcCommentList, QcComposer } from "@/components/qc/qc-comment-list";
import { CommentMenu, type MenuItem } from "@/components/spv3/comment-menu";
import { Avatar } from "@/components/ui/avatar";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { waktuSingkat } from "@/lib/comment-format";
import { Button } from "@/components/ui/button";
import { blocksToText } from "@/lib/block-text";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import { mutateQcPreview } from "./actions";
import { directReviewScript } from "./qc-actions";
import { addQcAnnotations, changeQcAnnotation } from "./qc-actions";
import type { ScriptReviewContextValue } from "@/components/spv3/script-review-context";
import { QcVideoUpload, type UploadedVideo } from "@/components/qc/video-upload";
import { effectiveWorkUrl, videoKeyFromUrl } from "@/lib/qc-video-key";
import {designBundleId,type DesignAsset} from "@/lib/qc-design-assets";
import {QcDesignUpload,useDesignBundle} from "@/components/qc/design-upload";
import clsx from "clsx";
import {
  ExternalLink,
  Plus,
} from "lucide-react";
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
  supplement = false,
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
  /** Draf di `annotations` adalah revisi susulan untuk putaran yang sudah dikirim. */
  supplement?: boolean;
  /** Halaman QC tetap terbuka ("tetap"), tetap terbuka dan memuat ulang panel ("lanjut"), atau kembali ke daftar ("tutup"). */
  onDone: (message: string, after?: "tetap" | "lanjut" | "tutup") => void;
  activeAnnotationId?: string | null;
  onSelectAnnotation?: (ann: QcAnnotation | null) => void;
  onDeleteAnnotation?: (id: string) => void;
  onSelectRound?: (roundId: string) => void;
  activeReferenceId?: string | null;
  onSelectReference?: (ann: QcAnnotation) => void;
  operational?:boolean;
  directScript?:ScriptReviewContextValue;
  /** Komentar halaman naskah, supaya komentar dan keputusan ada di satu panel. */
  scriptComments?: { node: React.ReactNode; composer: React.ReactNode; /** Sedang membalas atau mengomentari teks terpilih. */ writing: boolean; menu: MenuItem[]; open: number; avatarFor: (id: string | null) => string | null | undefined } | null;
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
  const [replyKey, setReplyKey] = useState<string | null>(null);
  // Form unggah hasil revisi baru terbuka setelah tombolnya ditekan.
  const [uploading, setUploading] = useState(false);
  // Langkah memilih Minor/Major hanya muncul setelah "Kirim revisi" ditekan.
  const [choosing, setChoosing] = useState(false);
  // Foto untuk komentar yang belum dikirim; diunggah setelah keputusan tersimpan. Anotasinya sendiri tidak diubah.
  const [draftFiles, setDraftFiles] = useState<Record<string, File[]>>({});

  const rondeLapis = item.rounds.filter((r) => r.layer === item.layer);
  const terbuka = rondeLapis.find((r) => r.decision === null);
  const isViewingOpenRound = !shownRound || shownRound.id === terbuka?.id;
  const isNaskah = item.type === "naskah" || !!naskahUrl;
  const qc = useQcComments(item.id, viewerId, operational && !isNaskah, [viewerId, item.creator_id, item.target_leader_id, ...item.rounds.map((r) => r.reviewed_by)]);
  const threads = isNaskah ? [] : buildQcThreads({ item, shown: shownRound, drafts: isViewingOpenRound || supplement ? annotations : [], comments: qc.comments, acc: qc.acc });
  const sisa = belumAcc(threads).length;
  const nextNo = (rondeLapis.at(-1)?.round_no ?? 0) + 1;
  const changeAnnotation = async (t: QcThread, text: string | null) => {
    if (!t.round || !operational) return false;
    setError("");
    const result = await changeQcAnnotation({ round: t.round.id, annotation: t.key, text });
    if (!result.ok) { setError(result.message); return false; }
    onDone(result.message, "tetap");
    return true;
  };
  const kirimFoto = async () => {
    let gagal = false;
    for (const a of annotations) if (draftFiles[a.id]?.length && await qc.send(a.id, "", draftFiles[a.id])) gagal = true;
    return gagal ? " Sebagian foto gagal terkirim, tambahkan lewat Balas." : "";
  };
  const kirimSusulan = () => {
    if (busy.current || !shownRound || !annotations.length) return;
    busy.current = true; setError("");
    start(async () => {
      try {
        const r = await addQcAnnotations({ round: shownRound.id, annotations });
        if (!r.ok) return setError(r.message);
        onDone(r.message + (qc.ready ? await kirimFoto() : ""), "lanjut");
      } catch { setError("Revisi tambahan belum dapat dikonfirmasi. Muat ulang sebelum mencoba lagi."); }
      finally { busy.current = false; }
    });
  };
  const kabari = (message: string | null) => { setError(message ?? ""); return message === null; };

  const jalankan = async (fn: () => Promise<{ ok: boolean; message: string }>, tanya = "Kirim keputusan atau revisi QC aktual?", after: "lanjut" | "tutup" = "tutup") => {
    if(busy.current)return;
    if(operational&&!await askConfirm(tanya))return;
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
      onDone(r.message, after);
      }catch{setError("Perubahan belum dapat dikonfirmasi. Muat ulang sebelum mencoba lagi.");}
      finally{busy.current=false;}
    });
  };

  const direct=!!(operational&&canReview&&directScript&&item.type==="naskah"&&item.status==="revisi"&&naskahUrl);
  const karya = item.type === "naskah" ? "naskah" : item.type === "video" ? "video" : "desain";
  const nilai = (decision: "revisi" | "acc") => {
    if (decision === "revisi" && !jenis) { setError("Pilih Minor atau Major dulu."); return; }
    // Tidak ada komentar baru, tetapi komentar lama belum beres: tulis alasannya supaya aturan "revisi wajib ada isinya" terpenuhi.
    const alasan = decision === "revisi" && !keterangan.trim() && !kategori.length && !annotations.length && sisa ? `Masih ada ${sisa} komentar yang belum ACC.` : keterangan;
    const belum = scriptComments ? scriptComments.open : annotations.length + sisa;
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
      return { ...r, message: r.message + await kirimFoto() };
    }, decision === "revisi" ? `Kirim revisi ${jenis}?` : belum ? `Masih ada ${belum} komentar belum ACC. Tetap ACC ${karya}?` : `ACC ${karya}?`, decision === "revisi" ? "lanjut" : "tutup");
  };
  const bolehMenilai = (canReview && item.status === "menunggu" && !!terbuka && isViewingOpenRound) || direct;

  // Caption ala IG: catatan tambahan pada putaran yang sedang dilihat. Tanpa catatan, caption tidak tampil.
  const cap = shownRound ?? rondeLapis.at(-1) ?? item.rounds.at(-1) ?? null;
  const capKey = cap ? `${cap.decision ? "ket" : "kirim"}-${cap.id}` : "";
  const capBalasan = threads.some((t) => t.key === capKey && t.replies.length > 0);
  // Catatan yang sudah ditulis di caption tidak diulang sebagai komentar, kecuali punya balasan.
  const daftar = threads.filter((t) => t.key !== capKey || t.replies.length > 0);
  const capNama = cap ? (cap.decision ? penilai(item, cap) : item.creator_name) : "";
  const capId = cap ? (cap.decision ? cap.reviewed_by ?? null : item.creator_id) : null;
  // Hanya catatan yang benar-benar ditulis orang; keputusan dan kategori ada di Riwayat putaran.
  const capCatatan = cap && !capBalasan ? catatanAsli(cap.decision ? cap.keterangan : cap.note) : "";
  const avatarFor = (id: string | null) => scriptComments ? scriptComments.avatarFor(id) : id ? qc.avatars[id] : null;
  const terbaru = item.rounds.at(-1);
  const bisaUnggah = canResubmit && !direct && (item.status === "revisi" || item.status === "ditolak");
  const pembuat = item.creator_id === viewerId;
  const labelUnggah = item.status === "ditolak" ? "Kirim ulang" : isNaskah ? "Kirim hasil revisi" : "Unggah hasil revisi";
  const bisaTeruskan = canForward && item.status === "acc" && item.layer === 1 && !item.forwarded_at && !finished;
  const membalas = daftar.find((t) => t.key === replyKey) ?? null;
  const menu: MenuItem[] = [
    ...(scriptComments?.menu ?? []),
    // SPV jarang mengunggah atas nama pembuat, jadi aksinya tidak memakan tempat di bawah.
    ...(bisaUnggah && !pembuat && !uploading ? [{ label: labelUnggah, onClick: () => { setError(""); setUploading(true); } }] : []),
    ...(item.rounds.length ? [{ label: `Riwayat putaran (${item.rounds.length})`, onClick: () => setShowHistory(true) }] : []),
  ];
  const PIL = "h-[46px] flex-1 rounded-full px-3 text-[14px]";
  const galat = error && <p role="alert" className="text-[13px] font-semibold text-[var(--s3-bad)]">{error}</p>;

  return (
    <aside className={clsx("w-full lg:w-80 xl:w-96 shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--s3-border)] bg-[var(--s3-card)] text-[var(--s3-text)] flex flex-col md:h-auto md:overflow-visible lg:h-full lg:overflow-hidden text-[13px]",item.type!=="naskah"?"h-auto overflow-visible":"h-full overflow-hidden")} aria-label="Komentar dan keputusan QC">
      <div className="flex-1 overflow-y-auto px-[18px] pb-6 pt-5">
        {/* 1. Caption */}
        <div className="flex gap-3">
          {cap && capCatatan && <Avatar name={capNama} src={avatarFor(capId)} size={34} />}
          <div className="min-w-0 flex-1 text-[14px] leading-[1.5]">
            {cap ? <>
              {capCatatan ? <>
                <p className="whitespace-pre-wrap break-words"><strong>{capNama}</strong> {capCatatan}</p>
                <p className="mt-1.5 text-[12.5px] text-[var(--s3-muted)]">{waktuSingkat(cap.decision ? cap.reviewed_at ?? cap.submitted_at : cap.submitted_at)}</p>
              </> : <p className="font-semibold leading-8">Komentar{cap.id !== terbaru?.id ? ` putaran ${cap.round_no}` : ""}</p>}
              {cap.id !== terbaru?.id && terbaru && onSelectRound && <button type="button" onClick={() => onSelectRound(terbaru.id)} className="s3-focus mt-1 min-h-8 cursor-pointer rounded text-[13px] font-semibold text-[var(--s3-action-text)] hover:underline max-md:min-h-11">Kembali ke putaran terbaru</button>}
            </> : <p className="font-semibold">Penilaian QC</p>}
          </div>
          <CommentMenu items={menu} label="Opsi panel" />
        </div>

        {/* 2. Komentar */}
        <div className={capCatatan ? "mt-7" : "mt-3"}>
          {scriptComments?.node}
          {!isNaskah && (daftar.length === 0 ? <p className="py-6 text-center text-[13px] text-[var(--s3-muted)]">
            {item.status === "acc" ? "Sudah ACC, tidak ada komentar." : bolehMenilai || supplement ? latestDesignId ? "Belum ada komentar. Klik bagian desain yang perlu diperbaiki." : "Belum ada komentar. Tulis di kolom bawah karya, atau klik bagian yang perlu diperbaiki." : "Belum ada komentar."}
          </p> : <QcCommentList threads={daftar} viewerId={viewerId} avatarFor={avatarFor} activeId={activeReferenceId ?? activeAnnotationId} interactive={qc.ready} busy={qc.busy || pending}
            canAcc={canReview && item.status !== "acc" && (shownRound?.layer ?? item.layer) === item.layer}
            assetName={(id) => bundle.assets.find((a) => a.assetId === id)?.name}
            onSelect={(t) => { if (!t.ann) return; if (t.earlier) onSelectReference?.(t.ann); else onSelectAnnotation?.(t.ann); }}
            onReply={(t) => { setChoosing(false); setReplyKey(t.key); }}
            onAcc={(id, on) => void qc.setAccepted(id, on).then(kabari)}
            onRemove={(c) => void askConfirm({ title: "Hapus komentar ini?", confirmLabel: "Hapus", danger: true }).then((ok) => { if (ok) void qc.remove(c).then(kabari); })}
            onDeleteDraft={bolehMenilai || supplement ? onDeleteAnnotation : undefined}
            draftFiles={draftFiles} onDraftFiles={(id, files) => setDraftFiles((p) => ({ ...p, [id]: files }))}
            canEditAnn={(t) => operational && !!t.ann && !!t.round?.decision && (t.ann.authorId ?? t.round.reviewed_by) === viewerId && t.round.reviewed_by === viewerId}
            onEditAnn={changeAnnotation} />)}
        </div>
      </div>

      {/* 3. Tulis komentar dan keputusan */}
      <div className="shrink-0 border-t border-[var(--s3-line)] px-[18px] pb-[max(18px,env(safe-area-inset-bottom))] pt-1 empty:hidden">
        {(!(choosing || uploading) || !!membalas || scriptComments?.writing) && (scriptComments?.composer ?? (!isNaskah && qc.ready && <QcComposer replyTo={membalas} onCancelReply={() => setReplyKey(null)} busy={qc.busy}
          onSend={async (text, files) => { const ok = kabari(await qc.send(membalas?.key ?? null, text, files)); if (ok) setReplyKey(null); return ok; }} />))}

        {bisaUnggah && pembuat && !uploading && <div className="mt-2 flex"><Button className={PIL} onClick={() => { setError(""); setUploading(true); }}>{labelUnggah}</Button></div>}
        {bisaUnggah && uploading && (
          <div className="max-h-[70dvh] space-y-3 overflow-y-auto pt-3">
            <p className="text-[14px] font-bold">{labelUnggah} · Putaran {nextNo}</p>
            {naskahUrl ? <p className="text-[13px] text-[var(--s3-muted)]">Pastikan naskah sudah diperbaiki. Pemeriksa mendapat satu notifikasi.</p> : <>
            <p className="text-[13px] text-[var(--s3-muted)]">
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
                className="s3-focus w-full rounded-xl border border-[var(--s3-line)] bg-transparent p-2.5 text-[13px]"
                placeholder="Misal: Sudah potong detik 00:02 dan perbaiki subtitle..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            {galat}
            <div className="flex gap-2">
              <Button variant="ghost" className="h-[46px] rounded-full" disabled={pending || videoBusy || designBusy} onClick={() => { setUploading(false); setError(""); }}>Batal</Button>
              <Button className={PIL} disabled={pending || videoBusy || designBusy || (!!latestDesignId&&(bundle.loading||!!bundle.error||!revisionAssets.length))}
                onClick={() => { if (videoBusy||designBusy) return setError("Tunggu sampai unggahan selesai."); if(latestDesignId){if(!revisionAssets.length||!revisionAssets.some(a=>!bundle.assets.some(b=>b.assetId===a.assetId&&b.versionId===a.versionId)))return setError("Ganti minimal satu file desain.");jalankan(()=>invoke("resubmit",{item:item.id,note,assets:revisionAssets.map(({assetId,versionId})=>({assetId,versionId}))}));return;} if (item.type === "video" && !video) return setError("Unggah videonya dulu."); jalankan(() => invoke("resubmit",{ item: item.id, url: item.type === "video" ? effectiveWorkUrl("", video?.key, window.location.origin) : url, note })); }}>
                {pending ? "Mengirim…" : item.status === "ditolak" ? "Kirim ulang" : "Kirim revisi"}</Button>
            </div>
          </div>
        )}

        {supplement && annotations.length > 0 && !uploading && <div className="flex pt-2">
          <Button className={PIL} disabled={pending} onClick={kirimSusulan}>{pending ? "Mengirim…" : `Kirim ${annotations.length} revisi tambahan`}</Button>
        </div>}

        {bisaTeruskan && !uploading && <div className="space-y-2 pt-2">
          <p className="text-[13px] text-[var(--s3-muted)]">Teruskan ke SPV untuk dinilai di lapis 2?{latestDesignId ? " Kalau selesai di sini, desain sementara dihapus." : hasTempVideo ? " Kalau selesai di sini, video sementara dihapus." : ""}</p>
          <div className="flex gap-2">
            <Button className={PIL} disabled={pending} onClick={() => jalankan(() => invoke("forward",{ item: item.id }), "Kirim ke SPV?")}>Kirim ke SPV</Button>
            <Button className={PIL} variant="secondary" disabled={pending} onClick={() => jalankan(async () => { const r = await invoke("finish", { item: item.id }); if (r.ok) setFinished(true); return r; }, latestDesignId ? "Selesai? Desain sementara akan dihapus." : hasTempVideo ? "Selesai? Video sementara akan dihapus." : "Selesai tanpa diteruskan ke SPV?")}>Selesai</Button>
          </div>
        </div>}

        {bolehMenilai && !uploading && <div className={clsx("space-y-3", choosing ? "max-h-[70dvh] overflow-y-auto pt-3" : "pt-2")}>
        {direct && !directScript?.ready && <p className="text-[13px] text-[var(--s3-warn)]">Simpan atau muat ulang naskah dulu sebelum menilai.</p>}
        {!choosing ? <>
          <div className="flex gap-2">
            <Button className={PIL} disabled={pending || (direct && !directScript?.ready)} onClick={() => nilai("acc")}>ACC {karya}</Button>
            <Button className={PIL} variant="secondary" disabled={pending || (direct && !directScript?.ready)} onClick={() => { setError(""); setChoosing(true); }}>Kirim revisi</Button>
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
          <textarea id="qc-ket" rows={1} aria-label="Catatan tambahan" maxLength={4000} placeholder="Catatan tambahan (opsional)" value={keterangan} onChange={(e) => { setKeterangan(e.target.value); setError(""); }}
            className="field-sizing-content block max-h-32 min-h-11 w-full resize-none border-b border-[var(--s3-line)] py-3 !bg-transparent !shadow-none text-[14px] outline-none placeholder:text-[var(--s3-muted)]" />
          <div className="flex gap-2">
            <Button variant="ghost" className="h-[46px] rounded-full" disabled={pending} onClick={() => { setChoosing(false); setError(""); }}>Batal</Button>
            <Button className={PIL} disabled={pending || !jenis || (direct && !directScript?.ready)} onClick={() => nilai("revisi")}>{pending ? "Mengirim…" : jenis ? `Kirim revisi ${jenis}` : "Pilih Minor atau Major"}</Button>
          </div>
        </>}
        </div>}
        {!uploading && error && <div className="pt-2">{galat}</div>}
      </div>

      <Dialog open={showHistory} onOpenChange={setShowHistory}>
        <DialogContent open={showHistory} size="lg" solidOverlay className="md:w-[640px] lg:w-[640px]" title="Riwayat putaran" description={item.title}>
          <ol className="space-y-7 text-[14px] leading-[1.5]">
            {[...item.rounds].reverse().map((r) => <li key={r.id} className="space-y-1.5">
              <p><strong>Putaran {r.round_no}</strong> · {QC_LAYER_LABEL[r.layer]} · <span className={r.decision === "acc" ? "font-semibold text-[var(--s3-ok)]" : r.decision ? "font-semibold text-[var(--s3-warn)]" : "text-[var(--s3-muted)]"}>{r.decision ? QC_STATUS_CONFIG[r.decision].label : "Menunggu dinilai"}{r.jenis ? ` ${r.jenis}` : ""}</span></p>
              <p className="text-[13px] text-[var(--s3-muted)]">Dikirim {tgl(r.submitted_at)}{r.reviewed_at ? ` · dinilai ${tgl(r.reviewed_at)}` : ""}</p>
              {r.note && <p className="whitespace-pre-wrap break-words">{item.creator_name}: {r.note}</p>}
              {(r.keterangan || r.kategori.length > 0) && <p className="whitespace-pre-wrap break-words">{penilai(item, r)}: {[r.kategori.join(", "), r.keterangan].filter(Boolean).join(". ")}</p>}
              <div className="flex flex-wrap items-center gap-x-5 text-[13px] font-semibold text-[var(--s3-action-text)]">
                {onSelectRound && r.id !== shownRound?.id && <button type="button" onClick={() => { setShowHistory(false); onSelectRound(r.id); }} className="s3-focus min-h-9 cursor-pointer rounded hover:underline max-md:min-h-11">Lihat putaran ini</button>}
                {!designBundleId(r.file_url) && <a href={r.file_url} target="_blank" rel="noopener noreferrer" className="s3-focus inline-flex min-h-9 items-center gap-1 rounded hover:underline max-md:min-h-11"><ExternalLink className="size-3.5 shrink-0" aria-hidden />{naskahFromUrl(r.file_url) ? "Buka naskah saat ini" : "Buka link karya"}</a>}
              </div>
              {naskahFromUrl(r.file_url)&&(r.script_snapshot?<details ><summary className="cursor-pointer text-[var(--s3-action-text)] font-medium">{r.round_no===1&&r.layer===1?"Lihat versi awal":"Lihat versi yang diajukan"}</summary><div className="mt-2 space-y-2"><p className="font-semibold break-words">{r.script_snapshot.title}</p><pre className="whitespace-pre-wrap break-words font-sans text-[14px] leading-relaxed max-h-[60vh] overflow-y-auto">{blocksToText(r.script_snapshot.content)||"Naskah kosong"}</pre></div></details>:<p className="text-[13px] text-[var(--s3-muted)]">Snapshot versi lama tidak tersedia. Link membuka isi naskah saat ini.</p>)}
              {!designBundleId(r.file_url)&&!naskahFromUrl(r.file_url)&&<p className="text-[12.5px] text-[var(--s3-muted)]">Link asli putaran ini; file eksternal bisa berubah jika ditimpa.</p>}
            </li>)}
          </ol>
        </DialogContent>
      </Dialog>
    </aside>
  );
}

function rondeLapis_lastUrl(item: QcItem): string | null {
  return [...item.rounds].reverse().find((r) => r.layer === 1)?.file_url ?? null;
}
