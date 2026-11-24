"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  Plus, Eye, ExternalLink,
  Image as ImageIcon, Video, FileText, ArrowLeft, Send
} from "lucide-react";
import type { Profile } from "@/lib/types";
import {
  QC_STATUS_CONFIG, DEFAULT_RUBRIC_BY_TYPE,
  type QcItem, type QcStatus, type QcType, type QcAnnotation, type RubricCriterion
} from "@/lib/qc";
import { VisualAnnotator } from "@/components/qc/visual-annotator";
import { VideoAnnotator } from "@/components/qc/video-annotator";
import { QcRubricCard } from "@/components/qc/qc-rubric-card";
import { Dialog } from "@/components/dialog";
import { PageHeader } from "@/components/page-header";

// Mock data awal realistis untuk demo dan pengujian instan tim
const INITIAL_QC_ITEMS: QcItem[] = [
  {
    id: "qc-demo-1",
    title: "Carousel Promo Diskon 50% Akhir Tahun (Feed IG)",
    type: "desain",
    creator_id: "mario",
    creator_name: "Mario",
    platform: "instagram",
    file_url: "https://drive.google.com/drive/folders/demo-mrbob-carousel",
    preview_url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&auto=format&fit=crop&q=80",
    notes: "Tolong dicek kontras teks di slide 2 dan penempatan logo Mr. Bob di pojok kanan atas.",
    status: "revisi",
    score: 82,
    rubric: DEFAULT_RUBRIC_BY_TYPE.desain,
    annotations: [
      {
        id: "ann-1",
        tool: "rect",
        x: 18,
        y: 22,
        width: 32,
        height: 18,
        color: "#ef4444",
        text: "Headline judul promo terlalu mepet ke batas atas (safe area IG)",
        author: "Dewi (Leader)",
        createdAt: "24 Nov 10:15",
        resolved: false,
      },
      {
        id: "ann-2",
        tool: "circle",
        x: 65,
        y: 60,
        width: 20,
        height: 20,
        color: "#f59e0b",
        text: "Badge diskon 50% ganti warna ke kuning agar lebih mencolok",
        author: "Dewi (Leader)",
        createdAt: "24 Nov 10:18",
        resolved: true,
      },
      {
        id: "ann-3",
        tool: "comment",
        x: 48,
        y: 84,
        color: "#3b82f6",
        text: "Font CTA 'Daftar Sekarang' pertebal (bold)",
        author: "Dewi (Leader)",
        createdAt: "24 Nov 10:20",
        resolved: false,
      },
    ],
    created_at: "2026-11-24T09:00:00Z",
    updated_at: "2026-11-24T10:20:00Z",
  },
  {
    id: "qc-demo-2",
    title: "Reels TikTok: 5 Tips Belajar Bahasa Inggris Cepat Tanpa Pusing",
    type: "video",
    creator_id: "cindy",
    creator_name: "Cindy",
    platform: "tiktok",
    file_url: "https://drive.google.com/file/d/demo-video-reels/view",
    preview_url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    notes: "Hook 3 detik awal dibuat dinamis dengan zoom-in. Mohon review ritme transisi & backsound musik.",
    status: "menunggu",
    score: 80,
    rubric: DEFAULT_RUBRIC_BY_TYPE.video,
    annotations: [
      {
        id: "ann-v1",
        tool: "comment",
        x: 50,
        y: 40,
        timestamp: 2.5,
        timestampFormatted: "00:02",
        color: "#10b981",
        text: "Hook pembuka ekspresi talent sudah bagus dan memancing rasa penasaran!",
        author: "Dewi (Leader)",
        createdAt: "24 Nov 11:30",
        resolved: true,
      },
      {
        id: "ann-v2",
        tool: "rect",
        x: 25,
        y: 65,
        width: 50,
        height: 18,
        timestamp: 8.2,
        timestampFormatted: "00:08",
        color: "#ef4444",
        text: "Subtitle tertutup tombol Like & Comment TikTok, geser teks naik sedikit",
        author: "Dewi (Leader)",
        createdAt: "24 Nov 11:34",
        resolved: false,
      },
    ],
    created_at: "2026-11-24T11:00:00Z",
    updated_at: "2026-11-24T11:35:00Z",
  },
  {
    id: "qc-demo-3",
    title: "Naskah Script Edukasi: Cara Jitu Kuasai Tenses dalam 7 Hari",
    type: "naskah",
    creator_id: "zakki",
    creator_name: "Zakki",
    platform: "instagram",
    file_url: "/naskah",
    naskah_id: "naskah-1",
    notes: "Format naskah storytelling dengan hook kontras. Sudah dihubungkan ke editor naskah dokumen.",
    status: "acc",
    score: 90,
    rubric: DEFAULT_RUBRIC_BY_TYPE.naskah,
    annotations: [],
    created_at: "2026-11-23T14:00:00Z",
    updated_at: "2026-11-24T08:00:00Z",
  },
];

interface QcDashboardProps {
  me: Profile;
  members: Profile[];
}

export function QcDashboard({ me, members }: QcDashboardProps) {
  const [items, setItems] = useState<QcItem[]>(INITIAL_QC_ITEMS);
  const [activeItem, setActiveItem] = useState<QcItem | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("semua");
  const [typeFilter, setTypeFilter] = useState<string>("semua");
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form submission state
  const [formTitle, setFormTitle] = useState("");
  const [formType, setFormType] = useState<QcType>("desain");
  const [formPlatform, setFormPlatform] = useState("instagram");
  const [formFileUrl, setFormFileUrl] = useState("");
  const [formPreviewUrl, setFormPreviewUrl] = useState("");
  const [formNotes, setFormNotes] = useState("");

  const isLeaderOrAdmin = me.role === "leader" || me.role === "super_admin";

  // Filtered QC list
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter !== "semua" && item.status !== statusFilter) return false;
      if (typeFilter !== "semua" && item.type !== typeFilter) return false;
      return true;
    });
  }, [items, statusFilter, typeFilter]);

  // Statistik
  const stats = useMemo(() => {
    return {
      total: items.length,
      menunggu: items.filter((i) => i.status === "menunggu").length,
      revisi: items.filter((i) => i.status === "revisi").length,
      acc: items.filter((i) => i.status === "acc").length,
    };
  }, [items]);

  // Handler submit QC baru
  const handleSubmitNewQc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formFileUrl.trim()) return;

    const newItem: QcItem = {
      id: `qc-${Date.now()}`,
      title: formTitle.trim(),
      type: formType,
      creator_id: me.id,
      creator_name: me.nickname,
      team_id: me.team_id,
      platform: formPlatform,
      file_url: formFileUrl.trim(),
      preview_url: formPreviewUrl.trim() || (formType === "desain"
        ? "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&auto=format&fit=crop&q=80"
        : formType === "video"
        ? "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
        : undefined),
      notes: formNotes.trim(),
      status: "menunggu",
      score: 80,
      rubric: DEFAULT_RUBRIC_BY_TYPE[formType],
      annotations: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    setItems([newItem, ...items]);
    setIsModalOpen(false);
    // Reset form
    setFormTitle("");
    setFormFileUrl("");
    setFormPreviewUrl("");
    setFormNotes("");
    setActiveItem(newItem);
  };

  // Handler update anotasi pada item aktif
  const handleAddAnnotation = (ann: Omit<QcAnnotation, "id" | "createdAt" | "resolved">) => {
    if (!activeItem) return;
    const newAnn: QcAnnotation = {
      ...ann,
      id: `ann-${Date.now()}`,
      createdAt: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
      resolved: false,
    };
    const updated = {
      ...activeItem,
      annotations: [...activeItem.annotations, newAnn],
      status: (activeItem.status === "acc" ? "revisi" : activeItem.status) as QcStatus,
      updated_at: new Date().toISOString(),
    };
    setActiveItem(updated);
    setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
  };

  const handleToggleResolve = (id: string) => {
    if (!activeItem) return;
    const updated = {
      ...activeItem,
      annotations: activeItem.annotations.map((a) => (a.id === id ? { ...a, resolved: !a.resolved } : a)),
      updated_at: new Date().toISOString(),
    };
    setActiveItem(updated);
    setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
  };

  const handleDeleteAnnotation = (id: string) => {
    if (!activeItem) return;
    const updated = {
      ...activeItem,
      annotations: activeItem.annotations.filter((a) => a.id !== id),
      updated_at: new Date().toISOString(),
    };
    setActiveItem(updated);
    setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
  };

  const handleUpdateStatus = (status: QcStatus, finalNote?: string) => {
    if (!activeItem) return;
    const updated = {
      ...activeItem,
      status,
      notes: finalNote ? `${activeItem.notes || ""}\n[Leader Note]: ${finalNote}`.trim() : activeItem.notes,
      updated_at: new Date().toISOString(),
    };
    setActiveItem(updated);
    setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
  };

  const handleUpdateRubric = (rubric: RubricCriterion[], newScore: number) => {
    if (!activeItem) return;
    const updated = {
      ...activeItem,
      rubric,
      score: newScore,
      updated_at: new Date().toISOString(),
    };
    setActiveItem(updated);
    setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
  };

  return (
    <div className="space-y-6">
      {/* 1. DETAIL / WORKSPACE REVIEW KOREKSI INTERAKTIF */}
      {activeItem ? (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* Top Bar Workspace */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-3xl bg-[var(--surface)] border border-line shadow-xs">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                className="btn-outline h-9 px-3 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="size-4" />
                <span>Kembali ke Daftar QC</span>
              </button>

              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-black text-main">{activeItem.title}</h2>
                  <span
                    className={clsx(
                      "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border",
                      QC_STATUS_CONFIG[activeItem.status].badgeCls
                    )}
                  >
                    {QC_STATUS_CONFIG[activeItem.status].label}
                  </span>
                </div>
                <div className="text-xs text-muted flex items-center gap-2">
                  <span>PIC: <strong className="text-main">{activeItem.creator_name}</strong></span>
                  <span>·</span>
                  <span className="capitalize">{activeItem.type} ({activeItem.platform})</span>
                  <span>·</span>
                  <a
                    href={activeItem.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-kobalt font-bold hover:underline inline-flex items-center gap-1"
                  >
                    <ExternalLink className="size-3" /> Link File Sumber
                  </a>
                </div>
              </div>
            </div>

            {/* Tombol Naskah jika tipe naskah */}
            {activeItem.type === "naskah" && (
              <Link
                href="/naskah"
                className="btn-primary h-9 px-4 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <FileText className="size-3.5" />
                <span>Buka di Editor Naskah Notion</span>
              </Link>
            )}
          </div>

          {/* Catatan Pengajuan Tim */}
          {activeItem.notes && (
            <div className="p-4 rounded-2xl bg-sunken border border-line text-xs space-y-1">
              <span className="font-bold text-main">Catatan Pengajuan dari Tim:</span>
              <p className="text-muted leading-relaxed whitespace-pre-wrap">{activeItem.notes}</p>
            </div>
          )}

          {/* RENDER SESUAI TIPE KONTEN: DESAIN / VIDEO / NASKAH */}
          {activeItem.type === "desain" && (
            <VisualAnnotator
              imageUrl={activeItem.preview_url || "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&auto=format&fit=crop&q=80"}
              annotations={activeItem.annotations}
              onAddAnnotation={handleAddAnnotation}
              onToggleResolve={handleToggleResolve}
              onDeleteAnnotation={handleDeleteAnnotation}
              authorName={me.nickname}
              canEdit={true}
            />
          )}

          {activeItem.type === "video" && (
            <VideoAnnotator
              videoUrl={activeItem.preview_url || "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"}
              annotations={activeItem.annotations}
              onAddAnnotation={handleAddAnnotation}
              onToggleResolve={handleToggleResolve}
              onDeleteAnnotation={handleDeleteAnnotation}
              authorName={me.nickname}
              canEdit={true}
            />
          )}

          {activeItem.type === "naskah" && (
            <div className="card p-8 rounded-3xl border border-line bg-[var(--surface)] text-center space-y-4">
              <FileText className="size-12 text-kobalt mx-auto opacity-80" />
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="text-base font-black text-main">Naskah Terintegrasi Dokumen Notion</h3>
                <p className="text-xs text-muted leading-relaxed">
                  Koreksi naskah dilakukan langsung pada dokumen berbasis blok (ala Notion & Google Docs) dengan fitur inline comment per kalimat.
                </p>
              </div>
              <div className="pt-2">
                <Link
                  href="/naskah"
                  className="btn-primary h-10 px-5 text-xs font-bold inline-flex items-center gap-2"
                >
                  <ExternalLink className="size-4" />
                  <span>Buka Editor Naskah & Beri Komentar</span>
                </Link>
              </div>
            </div>
          )}

          {/* RUBRIK EVALUASI MUTU KONTEN & KEPUTUSAN LEADER */}
          <QcRubricCard
            rubric={activeItem.rubric}
            currentStatus={activeItem.status}
            currentScore={activeItem.score}
            onUpdateRubric={handleUpdateRubric}
            onUpdateStatus={handleUpdateStatus}
            canEdit={isLeaderOrAdmin}
          />
        </div>
      ) : (
        /* 2. DAFTAR UTAMA PENGISIAN & MONITORING QC */
        <>
          <PageHeader
            title="Quality Control (QC)"
            subtitle="Ajukan hasil karya tim (desain, video, naskah) dan lakukan koreksi visual interaktif berbasis canvas & timestamp."
            action={
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="btn-primary h-9 px-4 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Plus className="size-4" />
                <span>Ajukan QC Baru</span>
              </button>
            }
          />

          {/* 4 Kartu Metrik Ringkasan */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div className="card p-4 sm:p-5 rounded-3xl border border-line bg-[var(--surface)] shadow-xs">
              <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">Total Karya Diajukan</span>
              <div className="text-3xl font-black text-main mt-1 tabular-nums">{stats.total}</div>
            </div>
            <div className="card p-4 sm:p-5 rounded-3xl border border-line bg-[var(--surface)] shadow-xs">
              <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider block">Menunggu Review</span>
              <div className="text-3xl font-black text-amber-500 mt-1 tabular-nums">{stats.menunggu}</div>
            </div>
            <div className="card p-4 sm:p-5 rounded-3xl border border-line bg-[var(--surface)] shadow-xs">
              <span className="text-[10px] font-bold text-rose-500 uppercase tracking-wider block">Perlu Revisi</span>
              <div className="text-3xl font-black text-rose-500 mt-1 tabular-nums">{stats.revisi}</div>
            </div>
            <div className="card p-4 sm:p-5 rounded-3xl border border-line bg-[var(--surface)] shadow-xs">
              <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider block">ACC / Disetujui</span>
              <div className="text-3xl font-black text-emerald-500 mt-1 tabular-nums">{stats.acc}</div>
            </div>
          </div>

          {/* Toolbar Saringan */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {/* Status Tabs */}
            <div className="flex items-center gap-1 p-1 rounded-2xl bg-sunken border border-line text-xs font-semibold">
              {[
                { id: "semua", label: "Semua Status" },
                { id: "menunggu", label: "Menunggu" },
                { id: "revisi", label: "Perlu Revisi" },
                { id: "acc", label: "ACC" },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStatusFilter(s.id)}
                  className={clsx(
                    "px-3 py-1.5 rounded-xl transition-colors cursor-pointer",
                    statusFilter === s.id ? "bg-[var(--surface)] text-main font-bold shadow-xs" : "text-muted hover:text-main"
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Tipe Tabs */}
            <div className="flex items-center gap-1.5">
              {[
                { id: "semua", label: "Semua Tipe" },
                { id: "desain", label: "Desain", icon: ImageIcon },
                { id: "video", label: "Video", icon: Video },
                { id: "naskah", label: "Naskah", icon: FileText },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTypeFilter(t.id)}
                    className={clsx(
                      "h-8 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                      typeFilter === t.id
                        ? "bg-kobalt text-white border-kobalt shadow-xs"
                        : "border-line text-muted hover:text-main bg-sunken/40"
                    )}
                  >
                    {Icon && <Icon className="size-3.5" />}
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grid Kartu QC */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredItems.map((item) => {
              const conf = QC_STATUS_CONFIG[item.status];
              const unresolved = item.annotations.filter((a) => !a.resolved).length;
              return (
                <div
                  key={item.id}
                  onClick={() => setActiveItem(item)}
                  className="card group rounded-3xl border border-line bg-[var(--surface)] p-5 hover:border-kobalt/60 transition-all cursor-pointer shadow-xs hover:shadow-md flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    {/* Header Item */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg bg-sunken text-muted">
                        {item.type} · {item.platform}
                      </span>
                      <span
                        className={clsx(
                          "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border",
                          conf.badgeCls
                        )}
                      >
                        {conf.label}
                      </span>
                    </div>

                    {/* Judul & Catatan */}
                    <div>
                      <h3 className="font-extrabold text-sm text-main line-clamp-2 group-hover:text-kobalt transition-colors">
                        {item.title}
                      </h3>
                      {item.notes && (
                        <p className="text-xs text-muted line-clamp-2 mt-1 leading-relaxed">
                          {item.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Footer Item Info */}
                  <div className="pt-3 border-t border-line/60 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-main">{item.creator_name}</span>
                      <span className="text-muted">·</span>
                      <span className="text-[11px] text-muted">
                        {item.annotations.length} koreksi ({unresolved} aktif)
                      </span>
                    </div>

                    <div className="flex items-center gap-1 text-kobalt font-bold group-hover:translate-x-0.5 transition-transform">
                      <span>Buka Koreksi</span>
                      <Eye className="size-3.5" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* 3. MODAL PENGAJUAN QC BARU */}
      <Dialog
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Ajukan Quality Control (QC) Konten"
        description="Kirimkan tautan hasil karya (desain, video, atau naskah) untuk ditinjau dan dikoreksi oleh leader."
      >
        <form onSubmit={handleSubmitNewQc} className="p-5 space-y-4 text-xs">
          {/* Judul Konten */}
          <div className="space-y-1">
            <label className="label font-bold text-main">Judul Konten / Proyek *</label>
            <input
              type="text"
              required
              placeholder="Contoh: Carousel Edukasi TOEFL Tips 5 Slide..."
              className="input w-full"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
            />
          </div>

          {/* Tipe Konten: 3 Pilihan Jelas */}
          <div className="space-y-1.5">
            <label className="label font-bold text-main">Tipe Karya *</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "desain", label: "Desain Visual", icon: ImageIcon, desc: "Feed, Poster, Banner" },
                { id: "video", label: "Video", icon: Video, desc: "Reels, TikTok, Shorts" },
                { id: "naskah", label: "Naskah Teks", icon: FileText, desc: "Script, Copywriting" },
              ].map((t) => {
                const Icon = t.icon;
                const isSel = formType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFormType(t.id as QcType)}
                    className={clsx(
                      "p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between",
                      isSel ? "border-kobalt bg-kobalt-soft/20 text-kobalt shadow-xs" : "border-line bg-sunken/40 text-muted"
                    )}
                  >
                    <Icon className="size-5 mb-1" />
                    <span className="font-black text-main">{t.label}</span>
                    <span className="text-[10px] text-muted">{t.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Platform */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="label font-bold text-main">Platform</label>
              <select
                className="input w-full"
                value={formPlatform}
                onChange={(e) => setFormPlatform(e.target.value)}
              >
                <option value="instagram">Instagram</option>
                <option value="tiktok">TikTok</option>
                <option value="youtube">YouTube</option>
                <option value="branding">Branding / Umum</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="label font-bold text-main">Pembuat (PIC)</label>
              <input
                type="text"
                disabled
                value={`${me.nickname} (${me.job_title})`}
                className="input w-full bg-sunken opacity-80"
              />
            </div>
          </div>

          {/* Link Sumber File */}
          <div className="space-y-1">
            <label className="label font-bold text-main">Tautan File Utama (Google Drive / Figma / Canva / YouTube) *</label>
            <input
              type="url"
              required
              placeholder="https://drive.google.com/… atau https://figma.com/…"
              className="input w-full"
              value={formFileUrl}
              onChange={(e) => setFormFileUrl(e.target.value)}
            />
          </div>

          {/* Direct Preview URL (Opsional) */}
          <div className="space-y-1">
            <label className="label font-bold text-main">
              Tautan Langsung Preview Gambar / Video (Opsional untuk Visual Canvas)
            </label>
            <input
              type="url"
              placeholder="https://.../preview.png atau https://.../sample.mp4"
              className="input w-full"
              value={formPreviewUrl}
              onChange={(e) => setFormPreviewUrl(e.target.value)}
            />
            <span className="text-[10px] text-muted block">
              Jika dikosongkan, sistem menyediakan preview placeholder responsif yang siap dikomentari.
            </span>
          </div>

          {/* Catatan Pengajuan */}
          <div className="space-y-1">
            <label className="label font-bold text-main">Catatan Pengajuan untuk Leader</label>
            <textarea
              rows={3}
              placeholder="Tulis bagian yang perlu perhatian khusus, hook, warna, dsb..."
              className="input w-full leading-relaxed resize-none"
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="btn-ghost h-9 px-4 text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn-primary h-9 px-4 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Send className="size-3.5" />
              <span>Kirim Pengajuan QC</span>
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
