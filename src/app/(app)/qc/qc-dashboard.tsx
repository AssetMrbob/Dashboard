"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  Plus, Eye, ExternalLink, X, CheckCircle2, AlertTriangle,
  Image as ImageIcon, Video, FileText, Send, Sparkles, Check, Trash2, ArrowLeft
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import {
  QC_STATUS_CONFIG,
  type QcItem, type QcStatus, type QcType, type QcAnnotation
} from "@/lib/qc";
import { VisualAnnotator } from "@/components/qc/visual-annotator";
import { VideoAnnotator } from "@/components/qc/video-annotator";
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
    target_leader_name: "Dewi (Leader Sosmed)",
    platform: "instagram",
    file_url: "https://drive.google.com/drive/folders/demo-mrbob-carousel",
    preview_url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&auto=format&fit=crop&q=80",
    notes: "Tolong dicek kontras teks di slide 2 dan penempatan logo Mr. Bob di pojok kanan atas.",
    status: "revisi",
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
    target_leader_name: "Dewi (Leader Sosmed)",
    platform: "tiktok",
    file_url: "https://drive.google.com/file/d/demo-video-reels/view",
    preview_url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    notes: "Hook 3 detik awal dibuat dinamis dengan zoom-in. Mohon review ritme transisi & backsound musik.",
    status: "menunggu",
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
    target_leader_name: "Bayu (SPV Creative)",
    platform: "request",
    file_url: "/naskah",
    naskah_id: "naskah-1",
    notes: "Format naskah storytelling dengan hook kontras. Sudah dihubungkan ke editor naskah dokumen.",
    status: "acc",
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
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<QcItem[]>(INITIAL_QC_ITEMS);
  const [activeItem, setActiveItem] = useState<QcItem | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("semua");
  const [typeFilter, setTypeFilter] = useState<string>("semua");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string>("");

  // Opsi 2 Leader + 1 SPV
  const targetLeaders = useMemo(() => {
    const dewi = members.find((m) => m.nickname.toLowerCase() === "dewi");
    const ilham = members.find((m) => m.nickname.toLowerCase() === "ilham");
    const bayu = members.find((m) => m.nickname.toLowerCase() === "bayu" || m.role === "super_admin");

    return [
      { id: dewi?.id ?? "dewi", name: "Dewi", roleLabel: "Leader Sosmed" },
      { id: ilham?.id ?? "ilham", name: "Ilham", roleLabel: "Leader Marketing" },
      { id: bayu?.id ?? "bayu", name: "Bayu", roleLabel: "SPV Creative Marketing" },
    ];
  }, [members]);

  // Form submission state
  const [formTitle, setFormTitle] = useState("");
  const [formType, setFormType] = useState<QcType>("desain");
  const [formPlatform, setFormPlatform] = useState("instagram");
  const [formLeader, setFormLeader] = useState<string>(targetLeaders[0]?.id ?? "dewi");
  const [formFileUrl, setFormFileUrl] = useState("");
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

  // Handler submit QC baru + Kirim Notifikasi otomatis ke Leader
  const handleSubmitNewQc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formFileUrl.trim()) return;

    const chosenLeader = targetLeaders.find((l) => l.id === formLeader) ?? targetLeaders[0];

    const newItem: QcItem = {
      id: `qc-${Date.now()}`,
      title: formTitle.trim(),
      type: formType,
      creator_id: me.id,
      creator_name: me.nickname,
      team_id: me.team_id,
      target_leader_name: `${chosenLeader.name} (${chosenLeader.roleLabel})`,
      target_leader_id: chosenLeader.id,
      platform: formPlatform,
      file_url: formFileUrl.trim(),
      preview_url: formType === "desain"
        ? (formFileUrl.trim().startsWith("http") && !formFileUrl.includes("drive.google.com")
            ? formFileUrl.trim()
            : "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&auto=format&fit=crop&q=80")
        : formType === "video"
        ? (formFileUrl.trim().endsWith(".mp4")
            ? formFileUrl.trim()
            : "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4")
        : undefined,
      notes: formNotes.trim(),
      status: "menunggu",
      annotations: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Kirim notifikasi otomatis ke leader yang dituju
    try {
      if (chosenLeader.id && chosenLeader.id.length > 10) {
        await supabase.from("notifications").insert({
          user_id: chosenLeader.id,
          kind: "qc_submission",
          title: `Pengajuan QC: ${formTitle.trim()}`,
          body: `${me.nickname} (${me.job_title}) mengajukan review QC untuk konten "${formTitle.trim()}" (${formPlatform.toUpperCase()}).`,
          link: "/qc",
        });
      }
    } catch (err) {
      console.warn("Gagal mengirim notifikasi database:", err);
    }

    setItems([newItem, ...items]);
    setIsModalOpen(false);
    setToastMsg(`Pengajuan QC berhasil dikirimkan ke ${chosenLeader.name} (${chosenLeader.roleLabel})! Notifikasi telah diteruskan.`);
    setTimeout(() => setToastMsg(""), 6000);

    // Reset form
    setFormTitle("");
    setFormFileUrl("");
    setFormNotes("");
    setActiveItem(newItem);
  };

  // Handler anotasi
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

  const handleUpdateStatus = (status: QcStatus, note?: string) => {
    if (!activeItem) return;
    const updated = {
      ...activeItem,
      status,
      leader_notes: note ?? activeItem.leader_notes,
      updated_at: new Date().toISOString(),
    };
    setActiveItem(updated);
    setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
  };

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-bold text-xs flex items-center justify-between gap-3 animate-in fade-in">
          <span>{toastMsg}</span>
          <button type="button" onClick={() => setToastMsg("")} className="cursor-pointer">
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* 1. FULL PREVIEW POP-UP MODAL (MENUTUP NAVBAR & HEADER LENGKAP) */}
      {activeItem && (
        <div className="fixed inset-0 z-50 bg-[#07080c] text-main flex flex-col overflow-hidden animate-in fade-in duration-200">
          {/* Top Bar Pop-up Preview */}
          <div className="h-14 px-4 sm:px-6 bg-[var(--surface)] border-b border-line flex items-center justify-between gap-3 shrink-0 select-none">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                className="btn-outline h-8 px-3 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-sunken shrink-0"
                title="Tutup Preview (Kembali)"
              >
                <X className="size-4" />
                <span>Tutup Preview</span>
              </button>

              <div className="flex items-center gap-2 truncate">
                <h2 className="text-sm sm:text-base font-black text-main truncate">
                  {activeItem.title}
                </h2>
                <span
                  className={clsx(
                    "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border shrink-0",
                    QC_STATUS_CONFIG[activeItem.status].badgeCls
                  )}
                >
                  {QC_STATUS_CONFIG[activeItem.status].label}
                </span>
                <span className="text-xs text-muted hidden md:inline shrink-0">
                  · PIC: <strong className="text-main">{activeItem.creator_name}</strong>
                </span>
                {activeItem.target_leader_name && (
                  <span className="text-xs text-kobalt font-bold hidden lg:inline shrink-0">
                    · Ditujukan: {activeItem.target_leader_name}
                  </span>
                )}
              </div>
            </div>

            {/* Aksi Keputusan Leader Langsung di Top Header */}
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={activeItem.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-ghost h-8 px-2.5 text-xs font-bold text-kobalt hover:bg-kobalt-soft inline-flex items-center gap-1"
              >
                <ExternalLink className="size-3.5" />
                <span className="hidden sm:inline">Buka Sumber</span>
              </a>

              {isLeaderOrAdmin && (
                <div className="flex items-center gap-1.5 pl-2 border-l border-line">
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus("acc")}
                    className="btn bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold h-8 px-3 text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1"
                  >
                    <CheckCircle2 className="size-3.5" />
                    <span>ACC Konten</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus("revisi")}
                    className="btn bg-rose-500 hover:bg-rose-600 text-white font-extrabold h-8 px-3 text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1"
                  >
                    <AlertTriangle className="size-3.5" />
                    <span>Minta Revisi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus("ditolak")}
                    className="btn-outline h-8 px-2.5 text-xs font-bold text-muted hover:text-rose-500 cursor-pointer"
                  >
                    <span>Tolak</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Full Screen Reviewer Canvas & Comments */}
          <div className="flex-1 h-full min-h-0 flex flex-col lg:flex-row overflow-hidden">
            {activeItem.type === "desain" && (
              <VisualAnnotator
                imageUrl={activeItem.preview_url || activeItem.file_url}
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
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
                <FileText className="size-16 text-kobalt mx-auto opacity-80" />
                <div className="space-y-1 max-w-md">
                  <h3 className="text-lg font-black text-main">{activeItem.title}</h3>
                  <p className="text-xs text-muted leading-relaxed">
                    Naskah teks dikoreksi langsung di halaman editor naskah dengan fitur komentar blok Notion.
                  </p>
                </div>
                <Link
                  href="/naskah"
                  className="btn-primary h-10 px-5 text-xs font-bold inline-flex items-center gap-2"
                >
                  <ExternalLink className="size-4" />
                  <span>Buka di Editor Naskah</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. DAFTAR UTAMA PENGISIAN & MONITORING QC */}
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

      {/* 4 Kartu Metrik Ringkasan (Tanpa Skor Angka Mutu) */}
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
                  <span>Buka Preview Pop-up</span>
                  <Eye className="size-3.5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. MODAL PENGAJUAN QC RINGKAS & BERSIH (TANPA TEKS BERLEBIH) */}
      <Dialog
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Ajukan QC Konten"
      >
        <form onSubmit={handleSubmitNewQc} className="p-5 space-y-4 text-xs">
          {/* Judul Konten */}
          <div className="space-y-1">
            <label className="label font-bold text-main">Judul Konten / Proyek *</label>
            <input
              type="text"
              required
              placeholder="Judul karya konten..."
              className="input w-full"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
            />
          </div>

          {/* Tipe Konten: 3 Pilihan Jelas */}
          <div className="space-y-1">
            <label className="label font-bold text-main">Tipe Karya *</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "desain", label: "Desain", icon: ImageIcon },
                { id: "video", label: "Video", icon: Video },
                { id: "naskah", label: "Naskah", icon: FileText },
              ].map((t) => {
                const Icon = t.icon;
                const isSel = formType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFormType(t.id as QcType)}
                    className={clsx(
                      "p-2.5 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1",
                      isSel ? "border-kobalt bg-kobalt-soft/20 text-kobalt shadow-xs font-black" : "border-line bg-sunken/40 text-muted"
                    )}
                  >
                    <Icon className="size-4" />
                    <span className="text-xs">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Platform & Kirim kepada : 2 Leader + 1 SPV */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                <option value="iklan">Iklan</option>
                <option value="request">Request</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="label font-bold text-main">Kirim kepada :</label>
              <select
                className="input w-full font-semibold"
                value={formLeader}
                onChange={(e) => setFormLeader(e.target.value)}
              >
                {targetLeaders.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.name} — {lead.roleLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Link Sumber File Utama */}
          <div className="space-y-1">
            <label className="label font-bold text-main">Tautan Karya (Google Drive / Figma / Canva / YouTube) *</label>
            <input
              type="url"
              required
              placeholder="https://drive.google.com/… atau https://figma.com/…"
              className="input w-full"
              value={formFileUrl}
              onChange={(e) => setFormFileUrl(e.target.value)}
            />
          </div>

          {/* Catatan Pengajuan */}
          <div className="space-y-1">
            <label className="label font-bold text-main">Catatan (Opsional)</label>
            <textarea
              rows={2}
              placeholder="Catatan bagian yang perlu dievaluasi..."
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
