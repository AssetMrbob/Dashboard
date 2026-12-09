"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import {
  FileText, Plus, Search, LayoutGrid, List, Sparkles, Layers, Send,
  Calendar, Lock, CheckCircle2, AlertTriangle, Megaphone, HelpCircle
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import type { ContentItem, Platform } from "@/lib/content";
import { PageHeader } from "@/components/page-header";
import { pesanError } from "@/lib/errors";
import { Dialog } from "@/components/dialog";
import { useSort } from "@/lib/use-sort";
import { SortTh } from "@/components/sort-th";
import { CustomDropdown } from "@/components/custom-dropdown";

const NASKAH_CATEGORIES = [
  { id: "semua", label: "Semua Kategori" },
  { id: "instagram", label: "Instagram (IG)", badge: "bg-pink-500/10 text-pink-500 border-pink-500/30" },
  { id: "tiktok", label: "TikTok", badge: "bg-cyan-500/10 text-cyan-500 border-cyan-500/30" },
  { id: "youtube", label: "YouTube", badge: "bg-red-500/10 text-red-500 border-red-500/30" },
  { id: "iklan", label: "Iklan", badge: "bg-amber-500/10 text-amber-500 border-amber-500/30" },
  { id: "request", label: "Request", badge: "bg-purple-500/10 text-purple-500 border-purple-500/30" },
];

export const TEMPLATES = [
  {
    id: "blank",
    title: "Naskah Kosong",
    desc: "Mulai dari kertas kosong",
    icon: FileText,
    defaultPlatform: "instagram",
    color: "from-blue-500/20 to-indigo-500/10 border-blue-500/30",
    blocks: [
      { type: "heading", props: { level: 1 }, content: [{ type: "text", text: "Judul Naskah", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Tulis alur cerita, hook, dan isi pesan di sini...", styles: {} }] },
    ],
  },
  {
    id: "reels_hook",
    title: "Script Reels / TikTok Hook",
    desc: "Hook 3 Detik + Value + CTA",
    icon: Sparkles,
    defaultPlatform: "tiktok",
    color: "from-amber-500/20 to-orange-500/10 border-amber-500/30",
    blocks: [
      { type: "heading", props: { level: 1 }, content: [{ type: "text", text: "Script Reels / TikTok: [Topik Bahasan]", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "🔥 HOOK (00:00 - 00:03)", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Visual: Talent menatap kamera dengan ekspresi kaget / gesture tangan.\nAudio: 'Kamu masih sering salah bedain kedua hal ini? Sini aku kasih tau triknya!'", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "💡 VALUE / INTI PESAN (00:03 - 00:30)", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Poin 1: ...\nPoin 2: ...\nPoin 3: ...", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "🎯 CALL TO ACTION (CTA)", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Komen 'TENSES' di bawah buat dapetin rangkumannya!", styles: {} }] },
    ],
  },
  {
    id: "promo_iklan",
    title: "Script Iklan / Hard Selling",
    desc: "Problem -> Solution -> Special Offer",
    icon: Megaphone,
    defaultPlatform: "iklan",
    color: "from-rose-500/20 to-pink-500/10 border-rose-500/30",
    blocks: [
      { type: "heading", props: { level: 1 }, content: [{ type: "text", text: "Script Iklan Promosi: [Nama Campaign]", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "1. The Pain Point", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Bahas rasa frustrasi utama target market saat belajar bahasa Inggris.", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "2. The Solution", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Metode Mr. Bob yang fun, intensif, dan langsung praktek ngomong.", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "3. Special Offer & Urgensi", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Daftar sekarang dapat potongan 50%! Kuota terbatas 20 orang.", styles: {} }] },
    ],
  },
  {
    id: "carousel_edu",
    title: "Carousel Edukasi 5 Slide",
    desc: "Slide 1 Cover -> Isi -> Slide 5 CTA",
    icon: Layers,
    defaultPlatform: "instagram",
    color: "from-emerald-500/20 to-teal-500/10 border-emerald-500/30",
    blocks: [
      { type: "heading", props: { level: 1 }, content: [{ type: "text", text: "Carousel: 5 Tips Praktis...", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "Slide 1 (Cover): Headline Penarik", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Headline besar yang menghentikan scroll.", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "Slide 2-4: Tips Ringkas", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Penjelasan padat berbobot per slide.", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "Slide 5: CTA", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Share ke temanmu yang butuh info ini!", styles: {} }] },
    ],
  },
];

interface NaskahDashboardProps {
  me: Profile;
  members: Profile[];
  items: ContentItem[];
}

export function NaskahDashboard({ me, members, items }: NaskahDashboardProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("semua");
  const [filterCreator, setFilterCreator] = useState<string>("semua");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [creating, setCreating] = useState(false);
  const [errMsg, setErrMsg] = useState("");

  // Modal buat naskah baru dengan pilihan kategori
  const [modalNewOpen, setModalNewOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<string>("instagram");
  const [newTemplate, setNewTemplate] = useState<string>("blank");

  const creatorMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  // Helper normalisasi platform ke kategori
  const getCategory = (p: string | null | undefined, src?: string | null): string => {
    if (src === "request") return "request";
    const pl = (p ?? "").toLowerCase();
    if (pl === "instagram" || pl === "ig_story") return "instagram";
    if (pl === "tiktok") return "tiktok";
    if (pl === "youtube") return "youtube";
    if (pl === "iklan") return "iklan";
    if (pl === "request") return "request";
    return "instagram";
  };

  // Filter items
  const filtered = useMemo(() => {
    return items.filter((item) => {
      // 1. Search text
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchPillar = (item.pillar ?? "").toLowerCase().includes(q);
        const creatorName = creatorMap.get(item.created_by ?? "")?.nickname.toLowerCase() ?? "";
        if (!matchTitle && !matchPillar && !creatorName.includes(q)) return false;
      }

      // 2. Filter Kategori Platform (ig, tiktok, youtube, iklan, request)
      if (filterCategory !== "semua") {
        const cat = getCategory(item.platform, item.source);
        if (cat !== filterCategory) return false;
      }

      // 3. Filter Pembuat (Creator)
      if (filterCreator !== "semua") {
        if (item.created_by !== filterCreator) return false;
      }

      return true;
    });
  }, [items, search, filterCategory, filterCreator, creatorMap]);

  // Urutkan tabel (tampilan daftar) lewat klik judul kolom.
  const tabel = useSort(filtered, {
    nama: (i) => i.title,
    kategori: (i) => (i.source === "request" ? "Request" : i.platform),
    pembuat: (i) => creatorMap.get(i.created_by ?? "")?.nickname ?? null,
    sumber: (i) => (i.publish_at ? "Kalender" : "Request Mandiri"),
    status: (i) => (i.script_status === "naskah_acc" ? "ACC" : i.script_status === "revisi" ? "Revisi" : "Draft"),
    tanggal: (i) => i.updated_at,
  });

  // Handler buat dokumen baru
  const handleCreateDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setErrMsg("");

    const tmpl = TEMPLATES.find((t) => t.id === newTemplate) ?? TEMPLATES[0];

    const { data, error } = await supabase
      .from("content_items")
      .insert({
        team_id: me.team_id,
        created_by: me.id,
        title: newTitle.trim() || tmpl.title,
        platform: (newCategory === "request" ? "instagram" : newCategory) as Platform,
        format: tmpl.id === "carousel_edu" ? "carousel" : "reels_video",
        script_status: "draft",
        content: tmpl.blocks,
        source: newCategory === "request" ? "request" : "dashboard",
        publish_at: null,
      })
      .select("id")
      .single();

    if (error || !data) {
      setCreating(false);
      setErrMsg(`Gagal membuat dokumen: ${pesanError(error)}`);
      return;
    }

    setModalNewOpen(false);
    router.push(`/naskah/${data.id}`);
  };

  return (
    <div className="space-y-6">
      {/* 1. HEADER ALA GOOGLE DOCS */}
      <div className="space-y-4">
        <PageHeader
          title="Dokumen Naskah"
          subtitle="Pusat penulisan naskah konten kreatif: kalender rutin & request khusus (IG, TikTok, YouTube, Iklan, Request). Semua anggota dapat membaca, pengeditan dibatasi untuk pemilik, PIC, dan leader."
          action={
            <button
              type="button"
              disabled={creating}
              onClick={() => {
                setNewTitle("");
                setNewCategory("instagram");
                setNewTemplate("blank");
                setModalNewOpen(true);
              }}
              className="btn-primary h-9 px-4 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Plus className="size-4" />
              <span>+ Buat Naskah Baru</span>
            </button>
          }
        />

        {/* Search Bar Besar */}
        <div className="relative max-w-2xl">
          <Search className="size-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari naskah berdasarkan judul, topik, atau pembuat..."
            className="input w-full pl-10 h-11 text-xs bg-[var(--surface)] border-line rounded-2xl shadow-xs focus:ring-2 focus:ring-kobalt/30"
          />
        </div>
      </div>

      {errMsg && (
        <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs">
          {errMsg}
        </div>
      )}

      {/* 2. TEMPLATE STRIP CEPAT */}
      <div className="space-y-2.5">
        <span className="text-xs font-bold text-muted uppercase tracking-wider">
          Mulai Cepat dari Format Populer
        </span>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {TEMPLATES.map((tmpl) => {
            const Icon = tmpl.icon;
            return (
              <button
                key={tmpl.id}
                type="button"
                disabled={creating}
                onClick={() => {
                  setNewTitle(tmpl.title);
                  setNewCategory(tmpl.defaultPlatform);
                  setNewTemplate(tmpl.id);
                  setModalNewOpen(true);
                }}
                className={clsx(
                  "card p-4 rounded-3xl border bg-gradient-to-br text-left transition-all hover:scale-[1.02] cursor-pointer flex flex-col justify-between shadow-2xs hover:shadow-md",
                  tmpl.color
                )}
              >
                <div className="size-9 rounded-2xl bg-[var(--surface)] border border-line flex items-center justify-center mb-3 shadow-2xs">
                  <Icon className="size-5 text-kobalt" />
                </div>
                <div>
                  <h4 className="font-extrabold text-xs text-main">{tmpl.title}</h4>
                  <p className="text-[10px] text-muted mt-0.5">{tmpl.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. TOOLBAR FILTER KATEGORI (IG, TIKTOK, YOUTUBE, IKLAN, REQUEST) & PEMBUAT */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line">
        {/* Filter Kategori Chips */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-sunken border border-line text-xs font-semibold">
          {NASKAH_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilterCategory(cat.id)}
              className={clsx(
                "px-3 py-1.5 rounded-xl transition-colors cursor-pointer",
                filterCategory === cat.id ? "bg-[var(--surface)] text-main font-bold shadow-xs" : "text-muted hover:text-main"
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Filter Pembuat & View Toggle */}
        <div className="flex items-center gap-2">
          {/* Dropdown Filter Pembuat */}
          <div className="w-44 sm:w-52">
            <CustomDropdown
              value={filterCreator}
              onChange={(val) => val && setFilterCreator(val)}
              options={[
                { value: "semua", label: "Semua Pembuat" },
                ...members.map((m) => ({
                  value: m.id,
                  label: `${m.nickname} ${m.id === me.id ? "(Saya)" : ""}`,
                })),
              ]}
              clearable={false}
              size="sm"
              triggerClassName="h-8 text-xs font-semibold"
            />
          </div>

          {/* Grid / List Toggle */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-sunken border border-line">
            <button
              type="button"
              title="Tampilan Kisi (Grid)"
              onClick={() => setViewMode("grid")}
              className={clsx(
                "p-1.5 rounded-lg transition-colors cursor-pointer",
                viewMode === "grid" ? "bg-[var(--surface)] text-main shadow-xs" : "text-muted hover:text-main"
              )}
            >
              <LayoutGrid className="size-4" />
            </button>
            <button
              type="button"
              title="Tampilan Tabel (List)"
              onClick={() => setViewMode("list")}
              className={clsx(
                "p-1.5 rounded-lg transition-colors cursor-pointer",
                viewMode === "list" ? "bg-[var(--surface)] text-main shadow-xs" : "text-muted hover:text-main"
              )}
            >
              <List className="size-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 4. DAFTAR DOKUMEN NASKAH (GRID / LIST) */}
      {filtered.length === 0 ? (
        <div className="card p-12 text-center rounded-3xl border border-line bg-[var(--surface)] text-sm text-muted space-y-3">
          <FileText className="size-10 text-muted mx-auto opacity-50" />
          <p className="font-semibold text-main">Belum ada naskah yang cocok dengan filter.</p>
          <p className="text-xs max-w-sm mx-auto">
            Coba ubah saringan kategori platform atau pembuat di atas.
          </p>
        </div>
      ) : viewMode === "grid" ? (
        /* GRID VIEW */
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((item) => {
            const isAcc = item.script_status === "naskah_acc";
            const isRevisi = item.script_status === "revisi";
            const isFromCalendar = Boolean(item.publish_at);
            const creator = creatorMap.get(item.created_by ?? "");
            const canEdit =
              me.role === "super_admin" ||
              me.role === "leader" ||
              item.created_by === me.id ||
              item.pic_id === me.id;

            return (
              <Link
                key={item.id}
                href={`/naskah/${item.id}`}
                className="group card overflow-hidden rounded-3xl border border-line bg-[var(--surface)] hover:border-kobalt/60 transition-all shadow-xs hover:shadow-md flex flex-col justify-between"
              >
                {/* Preview Paper Mockup */}
                <div className="h-32 bg-sunken/60 p-4 border-b border-line flex flex-col justify-between group-hover:bg-sunken transition-colors">
                  <div className="space-y-1.5 opacity-60">
                    <div className="h-2 w-3/4 bg-main/30 rounded-full" />
                    <div className="h-1.5 w-full bg-main/20 rounded-full" />
                    <div className="h-1.5 w-5/6 bg-main/20 rounded-full" />
                    <div className="h-1.5 w-2/3 bg-main/20 rounded-full" />
                  </div>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-black uppercase tracking-wider text-muted">
                      {item.source === "request" ? "Request" : item.platform}
                    </span>
                    {isFromCalendar ? (
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold text-kobalt bg-kobalt-soft px-1.5 py-0.5 rounded-full">
                        <Calendar className="size-2.5" /> Kalender
                      </span>
                    ) : (
                      <span className="text-[9px] text-muted">Mandiri</span>
                    )}
                  </div>
                </div>

                {/* Info Naskah */}
                <div className="p-4 space-y-2.5">
                  <div>
                    <h3 className="font-bold text-xs text-main line-clamp-2 leading-snug group-hover:text-kobalt transition-colors">
                      {item.title}
                    </h3>
                    <div className="flex items-center gap-1.5 text-[11px] text-muted mt-1">
                      <span>Oleh: <strong className="text-main">{creator?.nickname ?? "Tim"}</strong></span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[color-mix(in_srgb,var(--border)_60%,transparent)] text-[11px]">
                    <span
                      className={clsx(
                        "px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border",
                        isAcc
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                          : isRevisi
                          ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30"
                          : "bg-sunken text-muted border-line"
                      )}
                    >
                      {isAcc ? "Naskah ACC" : isRevisi ? "Revisi" : "Draft"}
                    </span>

                    <span className="text-[10px] text-muted flex items-center gap-1">
                      {!canEdit && (
                        <span title="Mode Baca Saja">
                          <Lock className="size-3 text-muted" />
                        </span>
                      )}
                      {new Date(item.updated_at).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        /* LIST VIEW */
        <div className="card overflow-hidden rounded-3xl border border-line bg-[var(--surface)] shadow-xs">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-sunken/60 text-[11px] font-black uppercase tracking-wider text-muted">
                <SortTh className="py-3 px-4" label="Nama Naskah" k="nama" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="py-3 px-3" label="Kategori" k="kategori" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="py-3 px-3" label="Pembuat" k="pembuat" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="py-3 px-3" label="Sumber" k="sumber" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="py-3 px-3" label="Status" k="status" sort={tabel.sort} onSort={tabel.toggle} />
                <SortTh className="py-3 px-3 text-right" label="Akses & Tanggal" k="tanggal" sort={tabel.sort} onSort={tabel.toggle} />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {tabel.sorted.map((item) => {
                const creator = creatorMap.get(item.created_by ?? "");
                const isFromCalendar = Boolean(item.publish_at);
                const canEdit =
                  me.role === "super_admin" ||
                  me.role === "leader" ||
                  item.created_by === me.id ||
                  item.pic_id === me.id;

                return (
                  <tr
                    key={item.id}
                    data-open-href={`/naskah/${item.id}`}
                    onClick={() => router.push(`/naskah/${item.id}`)}
                    className="hover:bg-sunken/40 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4 font-bold text-main flex items-center gap-2">
                      <FileText className="size-4 text-kobalt shrink-0" />
                      <span className="line-clamp-1">{item.title}</span>
                    </td>
                    <td className="py-3 px-3 font-semibold uppercase text-muted text-[10px]">
                      {item.source === "request" ? "Request" : item.platform}
                    </td>
                    <td className="py-3 px-3 text-main font-bold">
                      {creator?.nickname ?? "–"}
                    </td>
                    <td className="py-3 px-3 text-muted">
                      {isFromCalendar ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-kobalt font-bold">
                          <Calendar className="size-3" /> Kalender
                        </span>
                      ) : (
                        <span className="text-[10px]">Request Mandiri</span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={clsx(
                          "px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border inline-block",
                          item.script_status === "naskah_acc"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                            : item.script_status === "revisi"
                            ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30"
                            : "bg-sunken text-muted border-line"
                        )}
                      >
                        {item.script_status === "naskah_acc" ? "ACC" : item.script_status === "revisi" ? "Revisi" : "Draft"}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right text-muted tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        {!canEdit && (
                          <span title="Mode Baca Saja">
                            <Lock className="size-3 text-muted" />
                          </span>
                        )}
                        {new Date(item.updated_at).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 5. MODAL BUAT NASKAH BARU DENGAN KATEGORI */}
      <Dialog
        open={modalNewOpen}
        onClose={() => setModalNewOpen(false)}
        title="Buat Naskah Baru"
      >
        <form onSubmit={handleCreateDocument} className="p-5 space-y-4 text-xs">
          <div className="space-y-1">
            <label className="label font-bold text-main">Judul Naskah *</label>
            <input
              type="text"
              required
              placeholder="Judul atau topik bahasan naskah..."
              className="input w-full"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="label font-bold text-main">Kategori Naskah</label>
              <CustomDropdown
                value={newCategory}
                onChange={(val) => val && setNewCategory(val)}
                options={[
                  { value: "instagram", label: "Instagram (IG)" },
                  { value: "tiktok", label: "TikTok" },
                  { value: "youtube", label: "YouTube" },
                  { value: "iklan", label: "Iklan" },
                  { value: "request", label: "Request Khusus" },
                ]}
                clearable={false}
                size="sm"
                triggerClassName="h-9 font-semibold"
              />
            </div>

            <div className="space-y-1">
              <label className="label font-bold text-main">Format / Template</label>
              <CustomDropdown
                value={newTemplate}
                onChange={(val) => val && setNewTemplate(val)}
                options={[
                  { value: "blank", label: "Naskah Kosong" },
                  { value: "reels_hook", label: "Reels / TikTok Hook 3s" },
                  { value: "promo_iklan", label: "Script Iklan Promosi" },
                  { value: "carousel_edu", label: "Carousel Edukasi 5 Slide" },
                ]}
                clearable={false}
                size="sm"
                triggerClassName="h-9 font-semibold"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={() => setModalNewOpen(false)}
              className="btn-ghost h-9 px-4 text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={creating}
              className="btn-primary h-9 px-4 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <span>{creating ? "Membuat Dokumen..." : "Mulai Menulis"}</span>
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
