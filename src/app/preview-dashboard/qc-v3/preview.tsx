"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import { HoldDeleteButton } from "@/components/qc/hold-delete-button";
import { useRouter } from "next/navigation";
import { mutateQcPreview } from "./actions";
import { cleanQaQcData } from "./qa-actions";
import { canOperateQc, canReviewQcItem } from "@/lib/request-qc-operational";
import clsx from "clsx";
import {
  Award,
  ClipboardCheck,
  Link2,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  LayoutList,
  Plus,
  RotateCcw,
  Send,
  Video,
  X,
} from "lucide-react";
import type { Profile } from "@/lib/types";
import {
  hitungNilaiRevisi,
  jenisProject,
  labelNilaiRevisi,
  QC_JENIS_CONFIG,
  QC_LAYER_LABEL,
  QC_STATUS_CONFIG,
  driveEmbedUrl,
  isCanvaEmbed,
  isCanvaShortLink,
  tallyDariItems,
  qcForCreator,
  canDeletePendingQc,
  type QcAnnotation,
  type QcItem,
  type QcType,
} from "@/lib/qc";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { AppShell } from "@/components/spv3/app-shell";
import { CircularProgress } from "@/components/spv3/circular-progress";
import { Card } from "@/components/ui/card";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import Link from "next/link";
import { QcRevisionPanelPreview } from "./revision-panel";
import { DriveAnnotator } from "@/components/qc/drive-annotator";
import { QcVideoUpload, type UploadedVideo } from "@/components/qc/video-upload";
import { effectiveWorkUrl } from "@/lib/qc-video-key";
import {designBundleId,type DesignAsset} from "@/lib/qc-design-assets";
import {QcDesignUpload} from "@/components/qc/design-upload";
import {QcDesignReview} from "@/components/qc/design-review";
import { NaskahSearch } from "./naskah-search";
import {notifyOpenPageOwnChange,useOpenPageVersion} from "@/lib/use-open-page-version";
import { naskahFromUrl, naskahPath, type NaskahOption } from "@/lib/naskah-qc";
const submitQc = async (_input: unknown) => ({ ok: false, message: "Pratinjau UI — pengajuan tidak dikirim." });

export interface LeaderOption {
  id: string;
  nickname: string;
  job_title: string;
  role: string;
  team_name: string | null;
}

const TIPE: { id: QcType; label: string; icon: typeof ImageIcon }[] = [
  { id: "desain", label: "Desain", icon: ImageIcon },
  { id: "video", label: "Video", icon: Video },
  { id: "naskah", label: "Naskah", icon: FileText },
];

export function QcDashboardPreview({
  me,
  items,
  leaders,
  loadError, teamSlug, theme, fixture = false, operational = false, naskahOptions = [], initialNaskah, initialItem, designUploadsEnabled=false, testingMode=false, scoreRows,
}: {
  me: Profile;
  items: QcItem[];
  leaders: LeaderOption[];
  loadError: boolean;
  teamSlug?: string;
  theme: "light" | "dark";
  fixture?: boolean;
  operational?: boolean;
  naskahOptions?: NaskahOption[];
  initialNaskah?: string;
  initialItem?: string;
  designUploadsEnabled?:boolean;
  testingMode?:boolean;
  scoreRows?: Pick<QcItem,"creator_id"|"acc_at"|"jenis">[];
}) {
  const router=useRouter();
  const writable=canOperateQc(operational,fixture,loadError);
  const submitBusy=useRef(false);
  const detailRef=useRef<HTMLDivElement>(null);
  const canvasRef=useRef<HTMLDivElement>(null);
  // Di HP/tablet panel ada di bawah karya: bawa karya ke layar saat catatan diklik.
  const showCanvas=()=>{if(!window.matchMedia("(min-width: 1024px)").matches)canvasRef.current?.scrollIntoView({block:"start",behavior:"smooth"});};
  const detailBackRef=useRef<HTMLButtonElement>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [viewRound, setViewRound] = useState<string | null>(null);
  const [draftAnn, setDraftAnn] = useState<QcAnnotation[]>([]);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  // Catatan putaran sebelumnya yang sedang dicek pada karya versi terbaru.
  const [referenceAnn, setReferenceAnn] = useState<{ round: string; ann: QcAnnotation } | null>(null);
  const [annotationSelectionVersion,setAnnotationSelectionVersion]=useState(0);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("semua");
  const [typeFilter, setTypeFilter] = useState("semua");
  const [creatorFilter,setCreatorFilter]=useState(me.role==="member"?me.id:"semua");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  useEffect(() => {
    if (window.matchMedia("(min-width: 768px) and (max-width: 1023px)").matches) setViewMode("grid");
  }, []);
  useEffect(() => {
    if (!activeId) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    detailBackRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // Escape di kolom komentar hanya membatalkan komentar, bukan menutup QC.
        if (event.defaultPrevented) return;
        event.preventDefault();
        setActiveId(null);
        setSelectedAnnId(null);
        setReferenceAnn(null);
      } else if (event.key === "Tab") {
        const focusable = Array.from(detailRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') ?? []);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable.at(-1)!;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [activeId]);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [pending, start] = useTransition();
  const [formError, setFormError] = useState("");
  const [deletingId, setDeletingId] = useState<string|null>(null);
  const deleting = useRef(false);

  const [title, setTitle] = useState("");
  const [type, setType] = useState<QcType>("desain");
  const [leader, setLeader] = useState("");
  const [url, setUrl] = useState("");
  const [video, setVideo] = useState<UploadedVideo | null>(null);
  const [videoBusy, setVideoBusy] = useState(false);
  const [designMode,setDesignMode]=useState<"upload"|"link">(designUploadsEnabled?"upload":"link");
  const [designAssets,setDesignAssets]=useState<DesignAsset[]>([]);
  const [designBusy,setDesignBusy]=useState(false);
  const [note, setNote] = useState("");
  const [naskah, setNaskah] = useState<NaskahOption | null>(null);
  const pilihNaskah = (n: NaskahOption | null) => {
    setNaskah(n);
    setUrl(n ? window.location.origin + naskahPath(n.kind, n.id) : "");
    if (n && !title.trim()) setTitle(n.title);
  };
  // Dibuka dari halaman naskah yang sedang di-QC: langsung tampilkan kartu QC-nya.
  // Sekali saja per kunjungan: data yang dimuat ulang setelah simpan tidak boleh membuka ulang kartu/form.
  // Naskah dinilai langsung di halaman naskah (komentar + panel keputusan berdampingan).
  const naskahHref = (item: QcItem) => {
    const n = [...item.rounds].reverse().map((r) => naskahFromUrl(r.file_url)).find(Boolean);
    if (!n) return null;
    return naskahPath(n.kind, n.id) + (writable ? "?mode=operasional" + (theme === "dark" ? "&tema=gelap" : "") : theme === "dark" ? "?tema=gelap" : "");
  };
  const deepLinkUsed = useRef(false);
  // Per karya, supaya memuat ulang data tidak menutup QC yang sedang terbuka dan notifikasi lain tetap bisa membuka karyanya.
  const usedItem = useRef<string | undefined>(undefined);
  const lepasDeepLink = () => {
    deepLinkUsed.current = true;
    const u = new URL(window.location.href);
    u.searchParams.delete("naskah");
    u.searchParams.delete("item");
    window.history.replaceState(window.history.state, "", u.pathname + (u.search || ""));
  };
  useEffect(() => {
    if (usedItem.current === initialItem) return;
    if (!initialItem) { usedItem.current = undefined; return; }
    if (!items.some((i) => i.id === initialItem)) return;
    usedItem.current = initialItem;
    lepasDeepLink();
    const target = items.find((i) => i.id === initialItem);
    const href = target && !fixture ? naskahHref(target) : null;
    if (href) return router.push(href);
    setActiveId(initialItem);
    setViewRound(null);
    setDraftAnn([]);
  }, [initialItem, items]);
  // Dibuka dari tombol "Ajukan QC" di halaman naskah: form langsung terisi naskah itu.
  useEffect(() => {
    const n = initialNaskah ? naskahOptions.find((o) => o.id === initialNaskah) : undefined;
    if (deepLinkUsed.current || !n) return;
    lepasDeepLink();
    setType("naskah");
    setNaskah(n);
    setUrl(window.location.origin + naskahPath(n.kind, n.id));
    setTitle(n.title);
    setOpen(true);
  }, [initialNaskah, naskahOptions]);

  const pilihanLeader = leaders.filter((l) => l.id !== me.id && (!me.qa_only || (l.role === "super_admin" && l.nickname === "Bayu")));
  // Reviewer bawaan: leader tim pengaju (mis. Staff Marketing → Leader Marketing), bukan leader pertama di daftar.
  const defaultLeaderId = (pilihanLeader.find((l) => l.role === "leader" && !!teamSlug && l.team_name?.toLowerCase() === teamSlug) ?? pilihanLeader[0])?.id;
  const active = items.find((i) => i.id === activeId) ?? null;
  const pageVersion=useOpenPageVersion({kind:"qc",id:activeId,enabled:!fixture&&!!active,initialVersion:active?.updated_at,
    isDirty:()=>draftAnn.length>0||Array.from(detailRef.current?.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>("input,textarea")??[]).some(field=>!field.readOnly&&field.value.trim().length>0),
    getDraftText:()=>{const fields=Array.from(detailRef.current?.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>("input,textarea")??[]).filter(field=>field.value.trim()).map(field=>`${field.getAttribute("aria-label")??field.name??"Catatan"}: ${field.value}`);return [...fields,JSON.stringify(draftAnn)].join("\n\n");}
  });
  const aktifRounds = active?.rounds ?? [];
  const shown = aktifRounds.find((r) => r.id === viewRound) ?? aktifRounds.at(-1) ?? null;
  const checkingAnn = shown && referenceAnn?.round === shown.id ? referenceAnn.ann : null;
  const selectAnn = (ann: QcAnnotation | null) => { setSelectedAnnId(ann?.id ?? null); setReferenceAnn(null); };
  // Short link Canva (canva.link) di-resolve lewat server ke link desain lengkap supaya bisa disematkan.
  const [resolvedLinks, setResolvedLinks] = useState<Record<string, { url: string; ratio: number | null }>>({});
  const shownUrl = shown?.file_url ?? "";
  useEffect(() => {
    if (!shownUrl || !(isCanvaShortLink(shownUrl) || isCanvaEmbed(driveEmbedUrl(shownUrl))) || resolvedLinks[shownUrl]) return;
    let gone = false;
    fetch(`/api/link-preview?rasio=1&url=${encodeURIComponent(shownUrl)}`)
      .then((r) => r.json())
      .then((j: { url?: string; ratio?: number | null }) => { if (!gone && typeof j?.url === "string") setResolvedLinks((m) => ({ ...m, [shownUrl]: { url: j.url!, ratio: j.ratio ?? null } })); })
      .catch(() => {});
    return () => { gone = true; };
  }, [shownUrl, resolvedLinks]);
  const bisaMenilai = !!active && canReviewQcItem(me,active);
  // Penanda hanya bisa diedit pada putaran terbuka yang sedang dinilai oleh penilai yang berhak.
  const shownEditable = !!shown && bisaMenilai && active!.status === "menunggu" && shown.decision === null;
  // Revisi yang kelewat: masih bisa ditambah ke putaran terakhir selama tim belum mengirim hasilnya.
  const bisaSusulan = writable && !!shown && bisaMenilai && active!.status === "revisi" && shown.decision === "revisi" && shown.id === aktifRounds.at(-1)?.id && shown.reviewed_by === me.id;
  // Draf yang baru saja tersimpan tidak tampil dobel selama fotonya masih diunggah.
  const draf = shownEditable ? draftAnn : draftAnn.filter((a) => !shown?.annotations.some((s) => s.id === a.id));
  const shownAnn = shownEditable ? draftAnn : bisaSusulan ? [...shown.annotations, ...draf] : shown?.annotations ?? [];
  // Yang sudah terkirim tidak ikut terhapus oleh Undo atau Hapus semua; mengubahnya lewat menu komentar.
  const ubahAnn = (next: QcAnnotation[]) => setDraftAnn(bisaSusulan ? next.filter((a) => !shown.annotations.some((s) => s.id === a.id)) : next);
  const [panelVersion, setPanelVersion] = useState(0);

  const creators=useMemo(()=>[...new Map(items.map(i=>[i.creator_id,i.creator_name])).entries()].sort((a,b)=>a[1].localeCompare(b[1])),[items]);
  const scoped=useMemo(()=>qcForCreator(items,me.role==='member'?me.id:creatorFilter),[items,me.role,me.id,creatorFilter]);
  const filtered = useMemo(
    () => scoped.filter((i) => (statusFilter === "semua" || i.status === statusFilter) && (typeFilter === "semua" || i.type === typeFilter) && `${i.title} ${i.creator_name} ${i.target_leader_name}`.toLowerCase().includes(query.trim().toLowerCase())),
    [scoped, statusFilter, typeFilter, query],
  );

  const stats = useMemo(() => {
    const tally = tallyDariItems(scoreRows ? qcForCreator(scoreRows,me.role==='member'?me.id:creatorFilter) : scoped);
    const nilai = hitungNilaiRevisi(tally);
    return {
      total: scoped.length,
      menunggu: scoped.filter((i) => i.status === "menunggu").length,
      revisi: scoped.filter((i) => i.status === "revisi").length,
      acc: scoped.filter((i) => i.status === "acc").length,
      ditolak: scoped.filter((i) => i.status === "ditolak").length,
      nilai,
    };
  }, [scoped,scoreRows,me.role,me.id,creatorFilter]);

  const info = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 6000);
  };

  const deletePending = async (item: QcItem) => {
    if (!writable || deleting.current || !canDeletePendingQc(item, me)) return;
    deleting.current=true;
    setDeletingId(item.id);
    try {
      const result=await mutateQcPreview({action:"delete",input:{item:item.id},version:item.updated_at});
      info(result.message);
      if(result.ok && activeId===item.id)setActiveId(null);
      router.refresh();
    } catch {
      info("Penghapusan belum dapat dikonfirmasi. Muat ulang sebelum mencoba lagi.");
    } finally {
      deleting.current=false;
      setDeletingId(null);
    }
  };
  const deleteButton = (item: QcItem) => writable && canDeletePendingQc(item,me) && (
    <HoldDeleteButton title={item.title} disabled={deletingId!==null} onDelete={()=>{void deletePending(item);}}/>
  );

  const openDetail = (id: string) => {
    const target = items.find((i) => i.id === id);
    const href = target && !fixture ? naskahHref(target) : null;
    if (href) return router.push(href);
    setActiveId(id);
    setViewRound(null);
    setDraftAnn([]);
  };

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault();
    if(submitBusy.current)return;
    if(!title.trim())return setFormError("Judul wajib diisi.");
    if(type==="naskah"&&!me.qa_only&&!naskah)return setFormError("Pilih naskah dari kotak cari.");
    const uploadDesign=type==="desain"&&designUploadsEnabled&&designMode==="upload";
    if(uploadDesign&&(designBusy||designAssets.length===0))return setFormError("Selesaikan unggahan desain terlebih dahulu.");
    const workUrl=type==="video"?effectiveWorkUrl("",video?.key,window.location.origin):url.trim();
    if(type==="video"&&!video)return setFormError("Unggah videonya dulu.");
    if(!uploadDesign&&!/^https?:\/\/\S+$/i.test(workUrl))return setFormError("Link karya harus diawali http:// atau https://.");
    if(videoBusy)return setFormError("Tunggu sampai unggahan video selesai.");
    if(writable&&!await askConfirm("Kirim pengajuan QC aktual? Reviewer akan menerima notifikasi."))return;
    setFormError("");
    submitBusy.current=true;
    start(async () => {
      try {
      const input={ title, type, format: "Request", leader: leader || defaultLeaderId, note, ...(uploadDesign?{assets:designAssets.map(({assetId,versionId})=>({assetId,versionId}))}:{url:workUrl}) };
      const r = writable ? await mutateQcPreview({action:"submit",input}) : await submitQc(input);
      if (!r.ok) return setFormError(r.message);
      setOpen(false);
      setTitle("");
      setUrl("");
      setVideo(null);
      setDesignAssets([]);
      setDesignMode(designUploadsEnabled?"upload":"link");
      setNaskah(null);
      setNote("");
      info(r.message);if(writable)router.refresh();
      }catch{setFormError("Pengajuan belum dapat dikonfirmasi. Muat ulang sebelum mencoba lagi.");}
      finally{submitBusy.current=false;}
    });
  };

  // Tampilan kartu dipakai di mode grid, dan selalu dipakai di HP.
  const qcCards = (
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const kategoriList = Array.from(
              new Set(item.rounds.flatMap((r) => r.kategori || []).filter(Boolean))
            );
            const isAcc = item.status === "acc" || Boolean(item.acc_at);
            const jenisAkhir = item.jenis || jenisProject(item.rounds);
            const skor = isAcc
              ? jenisAkhir === "no_revisi"
                ? 100
                : jenisAkhir === "minor"
                ? 50
                : 0
              : null;
            const IconTipe =
              item.type === "video"
                ? Video
                : item.type === "desain"
                ? ImageIcon
                : FileText;

            return (
              <div key={item.id} className="s3-surface flex flex-col">
              <button
                type="button"
                data-open-href={!fixture ? naskahHref(item) ?? undefined : undefined}
                onClick={() => openDetail(item.id)}
                className="hover:bg-[var(--s3-soft)] rounded-xl text-left p-4 sm:p-5 flex flex-1 flex-col justify-between gap-3.5 cursor-pointer"
              >
                <div className="space-y-3">
                  {/* Row 1: Format & Status Pill Terpisah */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="inline-flex items-center gap-1 rounded-md bg-[var(--s3-nested)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--s3-text)]">
                        <IconTipe className="size-3 text-[var(--s3-action-text)]" />
                        {item.type}
                      </span>
                    </div>
                    <span className={clsx("inline-flex rounded-full px-2.5 py-1 border font-semibold text-[10px]", QC_STATUS_CONFIG[item.status].badgeCls)}>
                      {QC_STATUS_CONFIG[item.status].label}
                    </span>
                  </div>

                  {/* Judul Karya */}
                  <h3 className="font-semibold text-sm line-clamp-2 text-[var(--s3-text)]">{item.title} {item.qa_only&&<span className="rounded bg-[var(--s3-soft)] px-1 py-0.5 text-[10px] font-bold text-[var(--s3-action-text)]">TEST</span>}</h3>

                  {/* Revisi Apa Aja (Kategori) */}
                  {kategoriList.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {kategoriList.slice(0, 3).map((k) => (
                        <span
                          key={k}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25"
                        >
                          • {k}
                        </span>
                      ))}
                      {kategoriList.length > 3 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--s3-nested)] px-1.5 py-0.5 text-[9px] text-[var(--s3-muted)]">+{kategoriList.length - 3} lagi</span>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer Kartu: Alur, Berapa Kali, & Skor Revisi */}
                <div className="pt-3 border-t border-[var(--s3-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>
                    <strong>{item.creator_name}</strong>
                    <span className="text-[var(--s3-muted)]"> → {item.target_leader_name}{item.layer === 2 ? " (SPV)" : ""}</span>
                  </span>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[var(--s3-nested)] px-1.5 py-0.5 font-bold text-[var(--s3-text)]">
                      <RotateCcw className="size-2.5 text-[var(--s3-action-text)]" />
                      {item.total_revisi}x
                    </span>

                    {isAcc && skor !== null ? (
                      <span className={clsx("px-2 py-0.5 rounded-full border font-bold text-[10px]", QC_JENIS_CONFIG[jenisAkhir].badgeCls)}>
                        {skor} pts · {QC_JENIS_CONFIG[jenisAkhir].label}
                      </span>
                    ) : item.status === "ditolak" ? (
                      <span className="px-2 py-0.5 rounded-full border font-bold text-[10px] bg-rose-500/10 text-rose-600 border-rose-500/30">
                        Ditolak
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[var(--s3-nested)] px-1.5 py-0.5 text-[10px] text-amber-600 dark:text-amber-400">
                        Proses QC
                      </span>
                    )}
                  </div>
                </div>
              </button>
              {writable && canDeletePendingQc(item,me) && <div className="px-4 pb-3 flex justify-end">{deleteButton(item)}</div>}
              </div>
            );
          })}
        </div>
  );

  return (
    <AppShell role={me.role} teamSlug={teamSlug} activeHref="/qc" initialTheme={theme} dataFixture={fixture}>
      {pageVersion.overlay}
      {toast && (
        <div role="status" className="fixed top-3 inset-x-3 sm:inset-x-auto sm:right-6 sm:w-96 z-[60] p-3.5 rounded-2xl bg-[var(--surface)] border border-emerald-500/40 shadow-lg text-emerald-700 dark:text-emerald-400 font-bold text-xs flex items-center justify-between gap-3">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast("")} aria-label="Tutup" className="cursor-pointer">
            <X className="size-4" />
          </button>
        </div>
      )}
      {loadError && (
        <div role="alert" className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-400 text-xs font-semibold">
          Data QC belum bisa dimuat. Coba muat ulang halaman.
        </div>
      )}

      {active && (
        <div ref={detailRef} data-page-scroll-lock role="dialog" aria-modal="true" aria-label="Detail Quality Control" className="fixed inset-0 z-50 bg-[#0c0e12] text-main flex flex-col overflow-hidden">
          {/* Floating Back / Close Button */}
          <div className="absolute top-3 left-3 z-50 flex items-center gap-2">
            <button
              ref={detailBackRef}
              type="button"
              onClick={() => {
                setActiveId(null);
                selectAnn(null);
              }}
              className="px-3.5 h-9 rounded-full bg-[#16181d]/90 hover:bg-[#222631] text-white font-bold text-xs shadow-2xl backdrop-blur-md border border-white/20 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <X className="size-4" />
              <span>Kembali</span>
            </button>
          </div>

          {/* Main workspace */}
          <div className="flex-1 min-h-0 flex flex-col relative overflow-y-auto lg:flex-row lg:overflow-hidden">
            {/* Center Canvas */}
            <div ref={canvasRef} className={clsx("flex flex-col relative overflow-hidden bg-[#0b0d11] lg:h-auto lg:min-h-0 lg:flex-1",shown&&designBundleId(shown.file_url)?"min-h-[70dvh] flex-none lg:min-h-0":"h-[60dvh] min-h-[320px] flex-none md:h-[48dvh]")}>
              {shown && naskahFromUrl(shown.file_url) ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-white">
                  <FileText className="size-8 text-[var(--s3-brand)]" aria-hidden />
                  <p className="max-w-sm text-[14px] font-semibold">{active.title} {active.qa_only&&<span className="rounded bg-[var(--s3-soft)] px-1 text-[10px] font-bold text-[var(--s3-action-text)]">TEST</span>}</p>
                  <p className="max-w-sm text-[12px] text-white/70">Review naskah dan beri keputusan QC langsung di halaman naskah.</p>
                  <Link href={naskahPath(naskahFromUrl(shown.file_url)!.kind, naskahFromUrl(shown.file_url)!.id) + (writable ? "?mode=operasional" + (theme === "dark" ? "&tema=gelap" : "") : theme === "dark" ? "?tema=gelap" : "")} className="s3-focus inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--s3-action)] px-4 text-[13px] font-semibold text-[var(--s3-on-action)]">
                    Buka naskah &amp; komentar
                  </Link>
                </div>
              ) : shown && active.type==="desain"&&designBundleId(shown.file_url)?(
                <QcDesignReview key={shown.id} round={shown} rounds={active.rounds} annotations={shownAnn} editable={(shownEditable&&writable)||bisaSusulan} authorName={me.nickname} onChange={ubahAnn} selectedId={selectedAnnId} onSelect={selectAnn} reference={checkingAnn}/>
              ) : shown && (
                <DriveAnnotator
                  key={shown.id}
                  embedUrl={driveEmbedUrl(resolvedLinks[shown.file_url]?.url ?? shown.file_url) ?? driveEmbedUrl(shown.file_url)}
                  canvaRatio={resolvedLinks[shown.file_url]?.ratio ?? null}
                  fileUrl={shown.file_url}
                  type={active.type}
                  annotations={shownAnn}
                  editable={shownEditable || bisaSusulan}
                  onChange={ubahAnn}
                  authorName={me.nickname}
                  activeAnnotationId={selectedAnnId}
                  selectionVersion={annotationSelectionVersion}
                  onSelectAnnotation={selectAnn}
                  reference={checkingAnn}
                />
              )}
            </div>

            {/* Right Panel: Revisions & Decision Form */}
            {(
              <QcRevisionPanelPreview
                key={active.id + active.rounds.length + active.status + (shown?.id ?? "") + panelVersion}
                item={active}
                viewerId={me.id}
                shownRound={shown}
                operational={writable}
                canReview={bisaMenilai}
                canForward={
                  bisaMenilai &&
                  active.creator_id !== me.id &&
                  leaders.find((l) => l.id === active.target_leader_id)?.role !== "super_admin"
                }
                annotations={draf}
                supplement={bisaSusulan}
                activeAnnotationId={selectedAnnId}
                onSelectAnnotation={(ann) => {selectAnn(ann);setAnnotationSelectionVersion(v=>v+1);showCanvas();}}
                activeReferenceId={checkingAnn?.id}
                onSelectReference={(ann) => {if(!shown)return;setSelectedAnnId(null);setReferenceAnn({round:shown.id,ann});setAnnotationSelectionVersion(v=>v+1);showCanvas();}}
                onDeleteAnnotation={(id) => setDraftAnn((prev) => prev.filter((a) => a.id !== id))}
                onSelectRound={(val) => setViewRound(val)}
                canResubmit={active.creator_id === me.id || me.role === "super_admin"}
                onDone={(m, after = "tutup") => {
                  notifyOpenPageOwnChange("qc",active.id);
                  // Edit atau hapus satu komentar tidak membuang draf dan tidak menggeser panel.
                  if (after !== "tetap") {
                    setDraftAnn([]);
                    selectAnn(null);
                    setViewRound(null);
                    if (after === "tutup") setActiveId(null); else setPanelVersion((v) => v + 1);
                  }
                  info(m);if(writable)router.refresh();
                }}
              />
            )}
          </div>
        </div>
      )}

      <PageHeader title="Quality Control" indicator={<PreviewIndicator>{fixture ? "DATA CONTOH · BACA SAJA" : writable ? "OPERASIONAL" : "PRATINJAU · BACA SAJA"}</PreviewIndicator>} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {process.env.NODE_ENV !== "production" && !fixture && <Button variant="secondary" size="sm" asChild><Link href={`/preview-dashboard/qc-v3?mode=fixture${theme === "dark" ? "&tema=gelap" : ""}`}>Data Contoh</Link></Button>}
        <Button onClick={() => { setFormError(""); setOpen(true); }}><Plus className="size-4" /> Ajukan QC Baru</Button>
      </div>
      <div className="grid min-w-0 items-stretch gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
        <Card className="flex min-w-0 overflow-hidden p-2 sm:p-3">
          <div className="flex w-full min-w-0 flex-1 flex-col">
          <div className="grid w-full min-w-0 grid-cols-4 gap-y-1">
            {[
              { key:"semua", label:"Total karya", value:stats.total, color:"var(--s3-action-text)" },
              { key:"menunggu", label:"Menunggu", value:stats.menunggu, color:"var(--s3-warn)" },
              { key:"revisi", label:"Perlu revisi", value:stats.revisi, color:"var(--s3-bad)" },
              { key:"acc", label:"ACC", value:stats.acc, color:"var(--s3-ok)" },
            ].map((metric,index) => {
              const active = statusFilter === metric.key;
              return <div key={metric.key} className={clsx("flex min-w-0 items-stretch px-1.5 sm:px-2",index > 0 && "border-l border-[var(--s3-border)]")}>
                <button type="button" aria-pressed={active} aria-label={`Filter ${metric.label}, ${metric.value} karya`} onClick={() => setStatusFilter(active ? "semua" : metric.key)} className={clsx("s3-focus flex min-h-[52px] sm:min-h-[64px] w-full min-w-0 flex-col items-center justify-center gap-1.5 rounded-lg px-1 py-1.5 text-center transition-colors hover:bg-[var(--s3-soft)]",active && "bg-[var(--s3-soft)]")}>
                  <span className="text-[11px] font-medium leading-tight text-[var(--s3-muted)] sm:text-[13px]">{metric.label}</span>
                  <strong className="s3-tnum text-[24px] font-semibold leading-none tracking-tight sm:text-[32px]" style={{ color:metric.color }}>{metric.value.toLocaleString("id-ID")}</strong>
                </button>
              </div>;
            })}
          </div>
          {/* HP: nilai revisi digabung ke kartu yang sama agar ringkas. */}
          <div className="mt-1.5 flex items-center justify-between gap-3 border-t border-[var(--s3-border)] px-2 pt-2 md:hidden">
            <span className="min-w-0 text-[12px] leading-tight text-[var(--s3-muted)]">{me.role==="member"?"Nilai revisi pribadi":creatorFilter==="semua"?"Nilai revisi gabungan":"Nilai revisi anggota"}<span className="ml-1.5 font-medium" style={{color:stats.nilai === null ? "var(--s3-muted)" : stats.nilai >= 75 ? "var(--s3-ok)" : stats.nilai >= 50 ? "var(--s3-warn)" : "var(--s3-bad)"}}>{stats.nilai === null ? "Belum ada ACC" : labelNilaiRevisi(stats.nilai)}</span></span>
            <strong className="s3-tnum shrink-0 text-[18px] font-semibold">{stats.nilai ?? "—"}<span className="text-[11px] font-normal text-[var(--s3-muted)]">/100</span></strong>
          </div>
          </div>
        </Card>
        <Card className="hidden min-w-0 items-center justify-center gap-3 px-3 py-2.5 md:flex">
          <div className="min-w-0">
            <span className="block text-[13px] font-medium leading-tight text-[var(--s3-muted)]">{me.role==="member"?"Nilai revisi pribadi":creatorFilter==="semua"?"Nilai revisi gabungan":"Nilai revisi anggota"}</span>
            <span className="mt-1.5 block text-[12px] font-medium leading-tight" style={{color:stats.nilai === null ? "var(--s3-muted)" : stats.nilai >= 75 ? "var(--s3-ok)" : stats.nilai >= 50 ? "var(--s3-warn)" : "var(--s3-bad)"}}>{stats.nilai === null ? "Belum ada ACC" : labelNilaiRevisi(stats.nilai)}</span>
          </div>
          <CircularProgress value={stats.nilai ?? 0} total={100} label="Nilai revisi" size={72} stroke={6} color={stats.nilai ? "var(--s3-brand)" : "transparent"} hint={false} center={<span className="s3-tnum flex flex-col items-center justify-center leading-none"><strong className="text-[23px] font-semibold tracking-tight">{stats.nilai ?? "—"}</strong><span className="mt-1 text-[10px] text-[var(--s3-muted)]">/100</span></span>} />
        </Card>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2 md:flex-nowrap">
        <Input aria-label="Cari karya" placeholder="Cari karya atau anggota..." className="min-w-[160px] flex-1" value={query} onChange={(e) => setQuery(e.target.value)} />
        {me.role==="super_admin"&&!fixture&&<Button size="sm" variant={testingMode?"primary":"secondary"} aria-pressed={testingMode} onClick={()=>{const u=new URL(window.location.href);if(testingMode)u.searchParams.delete("testing");else u.searchParams.set("testing","1");router.push(u.pathname+u.search);}}>Data Testing</Button>}
        {me.role==="super_admin"&&testingMode&&writable&&<Button size="sm" variant="danger" onClick={async()=>{if(!await askConfirm({title:"Bersihkan Data Testing?",message:"Seluruh karya, riwayat, anotasi, file, dan notifikasi testing akan dihapus. Audit keamanan tetap disimpan.",confirmLabel:"Hapus data testing",danger:true}))return;const result=await cleanQaQcData();info(result.message);if(result.ok)router.refresh();}}>Bersihkan Data Testing</Button>}
        {me.role!=="member"&&<Select value={creatorFilter} onValueChange={setCreatorFilter}><SelectTrigger aria-label="Filter anggota" className="h-10 min-w-[145px]"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="semua">Semua anggota</SelectItem>{creators.map(([id,name])=><SelectItem key={id} value={id}>{name}</SelectItem>)}</SelectContent></Select>}
        <Select value={typeFilter} onValueChange={setTypeFilter}><SelectTrigger aria-label="Filter tipe" className="h-10 min-w-[125px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="semua">Semua tipe</SelectItem>{TIPE.map((t) => <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>)}</SelectContent></Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger aria-label="Filter status" className="h-10 min-w-[130px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="semua">Semua status</SelectItem>{Object.entries(QC_STATUS_CONFIG).map(([key, value]) => <SelectItem key={key} value={key}>{value.label}</SelectItem>)}</SelectContent></Select>
        <div className="hidden shrink-0 gap-1 md:flex"><Button size="sm" variant={viewMode === "table" ? "primary" : "secondary"} aria-label="Tampilan tabel" onClick={() => setViewMode("table")}><LayoutList className="size-4"/></Button><Button size="sm" variant={viewMode === "grid" ? "primary" : "secondary"} aria-label="Tampilan grid" onClick={() => setViewMode("grid")}><LayoutGrid className="size-4"/></Button></div>
      </div>

      {filtered.length === 0 ? (
        <div className="s3-surface p-10 text-center text-sm text-[var(--s3-muted)]">Belum ada karya yang cocok dengan filter ini.</div>
      ) : viewMode === "table" ? (
        <>
          {/* Di HP selalu tampil kartu agar tidak perlu geser ke samping; tabel hanya di layar lebar. */}
          <div className="md:hidden">{qcCards}</div>
          <div className="hidden md:block">
        {/* TAMPILAN BARIS KOLOM (TABEL) DENGAN PILL TERPISAH */}
        <div className="s3-surface overflow-hidden rounded-2xl border border-[var(--s3-border)] bg-[var(--s3-card)] shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[920px]">
              <thead>
                <tr className="border-b border-[var(--s3-border)] bg-[var(--s3-nested)]/70 text-[11px] font-bold uppercase tracking-wider text-[var(--s3-muted)]">
                  <th className="py-3 px-4">Karya & Format</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Revisi Apa Aja</th>
                  <th className="py-3 px-3">Berapa Kali</th>
                  <th className="py-3 px-3">Skor Revisi</th>
                  <th className="py-3 px-3">Alur Review</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--s3-border)]">
                {filtered.map((item) => {
                  const kategoriList = Array.from(
                    new Set(item.rounds.flatMap((r) => r.kategori || []).filter(Boolean))
                  );
                  const isAcc = item.status === "acc" || Boolean(item.acc_at);
                  const jenisAkhir = item.jenis || jenisProject(item.rounds);
                  const skor = isAcc
                    ? jenisAkhir === "no_revisi"
                      ? 100
                      : jenisAkhir === "minor"
                      ? 50
                      : 0
                    : null;
                  const labelSkor = skor !== null ? labelNilaiRevisi(skor) : null;
                  const IconTipe =
                    item.type === "video"
                      ? Video
                      : item.type === "desain"
                      ? ImageIcon
                      : FileText;

                  return (
                    <tr
                      key={item.id}
                      tabIndex={-1}
                      data-open-href={!fixture ? naskahHref(item) ?? undefined : undefined}
                      onClick={(event) => {
                        event.currentTarget.focus();
                        openDetail(item.id);
                      }}
                      className="hover:bg-[var(--s3-nested)]/50 transition-colors cursor-pointer group"
                    >
                      {/* 1. Karya & Format (Pill Terpisah) */}
                      <td className="py-3.5 px-4 font-bold text-[var(--s3-text)] max-w-[280px]">
                        <div className="space-y-1">
                          <p className="font-semibold text-sm text-[var(--s3-text)] group-hover:text-[var(--s3-action-text)] transition-colors line-clamp-1">
                            {item.title} {item.qa_only&&<span className="rounded bg-[var(--s3-soft)] px-1 py-0.5 text-[10px] font-bold text-[var(--s3-action-text)]">TEST</span>}
                          </p>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--s3-nested)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--s3-text)]">
                              <IconTipe className="size-3 text-[var(--s3-action-text)]" />
                              {item.type}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* 2. Status Karya */}
                      <td className="py-3.5 px-3">
                        <span
                          className={clsx(
                            "inline-flex rounded-full px-2.5 py-1 border font-semibold text-[11px] whitespace-nowrap",
                            QC_STATUS_CONFIG[item.status].badgeCls
                          )}
                        >
                          {QC_STATUS_CONFIG[item.status].label}
                        </span>
                      </td>

                      {/* 3. Revisi Apa Aja (Kategori Koreksi) */}
                      <td className="py-3.5 px-3 max-w-[240px]">
                        {kategoriList.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {kategoriList.slice(0, 2).map((k) => (
                              <span
                                key={k}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25 whitespace-nowrap"
                              >
                                • {k}
                              </span>
                            ))}
                            {kategoriList.length > 2 && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-[var(--s3-nested)] px-1.5 py-0.5 text-[9px] text-[var(--s3-muted)]">
                                +{kategoriList.length - 2} lagi
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[var(--s3-muted)] text-[11px] italic">
                            {item.total_revisi === 0 ? "Belum ada revisi" : "Koreksi umum"}
                          </span>
                        )}
                      </td>

                      {/* 4. Berapa Kali Revisi */}
                      <td className="py-3.5 px-3">
                        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--s3-nested)] px-1.5 py-0.5 font-bold text-[var(--s3-text)] whitespace-nowrap">
                          <RotateCcw className="size-3 text-[var(--s3-action-text)]" />
                          {item.total_revisi === 0 ? (item.status === "acc" ? "0x (Langsung ACC)" : "0x") : `${item.total_revisi}x Revisi`}
                        </span>
                      </td>

                      {/* 5. Skor Revisi Kalau Sudah Selesai */}
                      <td className="py-3.5 px-3">
                        {isAcc && skor !== null ? (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 whitespace-nowrap">
                              <Award className="size-3" />
                              {skor} / 100
                            </span>
                            <span
                              className={clsx(
                                "inline-block px-1.5 py-0.2 rounded text-[10px] font-bold border whitespace-nowrap",
                                QC_JENIS_CONFIG[jenisAkhir].badgeCls
                              )}
                            >
                              {QC_JENIS_CONFIG[jenisAkhir].label}
                            </span>
                          </div>
                        ) : item.status === "ditolak" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border bg-rose-500/10 text-rose-600 border-rose-500/30">
                            0 / 100 · Ditolak
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 whitespace-nowrap">
                            Dalam Proses
                          </span>
                        )}
                      </td>

                      {/* 6. Alur Review */}
                      <td className="py-3.5 px-3">
                        <div className="text-xs space-y-0.5">
                          <p className="font-bold text-[var(--s3-text)]">{item.creator_name}</p>
                          <p className="text-[var(--s3-muted)] text-[11px] flex items-center gap-1">
                            <span>→ {item.target_leader_name}</span>
                            {item.layer === 2 && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-[var(--s3-nested)] px-1.5 py-0.5 text-[9px] text-[var(--s3-action-text)] font-bold">SPV</span>
                            )}
                          </p>
                        </div>
                      </td>

                      {/* 7. Aksi */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex justify-end items-center gap-2">
                        {deleteButton(item)}
                        <button type="button" onClick={(event) => { event.stopPropagation(); openDetail(item.id); }} aria-label={`Review ${item.title}`} className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--s3-border)] px-2.5 text-[12px] font-semibold text-[var(--s3-action-text)] group-hover:bg-[var(--s3-soft)] cursor-pointer">
                          Review <ChevronRight className="size-3.5" />
                        </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
          </div>
        </>
      ) : (
        qcCards
      )}

      <Dialog open={open} onOpenChange={v=>{if(!submitBusy.current&&!designBusy)setOpen(v)}}>
        <DialogContent
          open={open}
          size="lg"
          title={<span className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--s3-brand-border)] bg-[var(--s3-soft)] text-[var(--s3-action-text)]"><ClipboardCheck className="size-5" aria-hidden /></span>Ajukan QC Konten</span>}
          description={writable?"Kirim karya untuk ditinjau reviewer.":"Pratinjau form existing — tidak mengirim data."}
          className="md:max-w-[730px] lg:max-w-[730px]"
        >
          <form noValidate onSubmit={kirim} className="space-y-5 text-xs">
            <div>
              <label className="mb-2 block text-[13px] font-semibold" htmlFor="qc-title">Judul konten / proyek <span className="text-[var(--s3-action-text)]">*</span></label>
              <Input id="qc-title" maxLength={200} className="h-11 w-full" placeholder="Contoh: Reels Holiday Program" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]">
              <div className="min-w-0">
                <span className="mb-2 block text-[13px] font-semibold">Tipe karya <span className="text-[var(--s3-action-text)]">*</span></span>
                <div className="s3-control grid h-11 grid-cols-3 gap-1 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-1">
                  {TIPE.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={type === t.id}
                      disabled={pending||designBusy}
                      onClick={() => { setType(t.id); if (t.id !== "naskah" && naskah) pilihNaskah(null); }}
                      className={clsx("s3-focus flex min-w-0 items-center justify-center gap-1.5 rounded-lg border px-1 text-[12px] cursor-pointer transition-colors", type === t.id ? "border-[var(--s3-brand-border)] bg-[var(--s3-soft)] text-[var(--s3-action-text)] font-semibold" : "border-transparent text-[var(--s3-muted)] hover:bg-[var(--s3-nested)]")}
                    >
                      <t.icon className="size-3.5 shrink-0" aria-hidden />
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="min-w-0">
                <label className="mb-2 block text-[13px] font-semibold">Kirim kepada <span className="text-[var(--s3-action-text)]">*</span></label>
                <Select value={leader || defaultLeaderId || ""} onValueChange={setLeader}><SelectTrigger aria-label="Kirim kepada" className="h-11 w-full min-w-0 font-medium [&>span]:truncate"><SelectValue placeholder="Pilih reviewer" /></SelectTrigger><SelectContent>{pilihanLeader.map((l) => <SelectItem key={l.id} value={l.id}>{l.nickname} — {l.job_title}</SelectItem>)}</SelectContent></Select>
              </div>
            </div>
            <div>
              {type === "naskah" && me.qa_only ? <>
                <label className="mb-2 block text-[13px] font-semibold" htmlFor="qc-qa-script-url">Link naskah uji <span className="text-[var(--s3-action-text)]">*</span></label>
                <Input id="qc-qa-script-url" type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://..." disabled={pending} />
                <p className="mt-1.5 text-xs text-[var(--s3-muted)]">Gunakan dokumen uji terpisah. Naskah produksi tidak dapat dipilih.</p>
              </> : type === "naskah" ? <>
                <label className="mb-2 block text-[13px] font-semibold" htmlFor="qc-naskah">Naskah <span className="text-[var(--s3-action-text)]">*</span></label>
                <div className="rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)]">
                  <div className="flex items-center gap-3 border-b border-[var(--s3-border)] px-3.5 py-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--s3-brand-border)] bg-[var(--s3-soft)] text-[var(--s3-action-text)]"><FileText className="size-4" aria-hidden /></span>
                    <span className="text-[13px] font-semibold">Pilih naskah</span>
                  </div>
                  <div className="p-3.5"><NaskahSearch options={naskahOptions} value={naskah} onChange={pilihNaskah} /></div>
                </div>
              </> : type === "video" ? (
                <QcVideoUpload value={video} onChange={setVideo} onBusyChange={setVideoBusy} disabled={pending} panel />
              ) : <>
                {designUploadsEnabled&&<div className="mb-3 grid grid-cols-2 gap-1 rounded-xl border border-[var(--s3-border)] p-1">{(["upload","link"] as const).map(m=><button key={m} type="button" disabled={pending||designBusy} aria-pressed={designMode===m} onClick={()=>setDesignMode(m)} className={clsx("s3-focus rounded-lg px-2 py-2 font-semibold",designMode===m?"bg-[var(--s3-soft)] text-[var(--s3-action-text)]":"text-[var(--s3-muted)]")}>{m==="upload"?"Upload langsung":"Link eksternal"}</button>)}</div>}
                {designUploadsEnabled&&designMode==="upload"?<QcDesignUpload value={designAssets} onChange={setDesignAssets} onBusyChange={setDesignBusy} disabled={pending||!writable}/>:<>
                <label className="mb-2 block text-[13px] font-semibold" htmlFor="qc-link">Link karya <span className="text-[var(--s3-action-text)]">*</span></label>
                <div className="rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)]">
                  <div className="flex items-center gap-3 border-b border-[var(--s3-border)] px-3.5 py-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--s3-brand-border)] bg-[var(--s3-soft)] text-[var(--s3-action-text)]"><ImageIcon className="size-4" aria-hidden /></span>
                    <span className="text-[13px] font-semibold">Tautkan karya desain</span>
                  </div>
                  <div className="p-3.5">
                    <div className="relative">
                      <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--s3-muted)]" aria-hidden />
                      <Input id="qc-link" type="text" inputMode="url" className="h-11 w-full pl-9 pr-20" placeholder="https://..." value={url} onChange={(e) => setUrl(e.target.value)} />
                      <button type="button" onClick={async () => { try { if (navigator.clipboard?.readText) setUrl(await navigator.clipboard.readText()); } catch { /* Manual paste remains available. */ } finally { document.getElementById("qc-link")?.focus(); } }} className="s3-focus absolute right-1.5 top-1/2 h-8 -translate-y-1/2 rounded-lg bg-[var(--s3-nested)] px-2.5 font-medium hover:bg-[var(--s3-soft)]">Tempel</button>
                    </div>
                  </div>
                </div>
                </>}
              </>}
            </div>
            <div>
              <label className="mb-2 block text-[13px] font-semibold" htmlFor="qc-catatan">Catatan <span className="font-normal text-[var(--s3-muted)]">(opsional)</span></label>
              <textarea id="qc-catatan" rows={2} maxLength={2000} className="s3-control s3-focus w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-3 text-[13px] placeholder:text-[var(--s3-muted)]" placeholder="Tambahkan hal yang perlu diperhatikan reviewer..." value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            {formError && <p role="alert" className="text-rose-600 font-semibold">{formError}</p>}
            <div className="flex justify-end gap-2 pt-4 border-t border-[var(--s3-border)]">
              <button type="button" disabled={pending||designBusy} onClick={() => { setOpen(false); setFormError(""); }} className="s3-focus h-11 rounded-xl border border-[var(--s3-border)] px-4 font-medium hover:bg-[var(--s3-soft)]">Batal</button>
              <button type="submit" disabled={pending || designBusy || pilihanLeader.length === 0} className="s3-focus inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--s3-action)] px-4 font-semibold text-[var(--s3-on-action)] disabled:opacity-50">
                <Send className="size-4" />
                Kirim Pengajuan
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
