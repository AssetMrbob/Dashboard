"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import {
  FileText, Plus, Search, LayoutGrid, List, Sparkles, Layers, Send,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import type { ContentItem } from "@/lib/content";
import { PageHeader } from "@/components/page-header";
import { pesanError } from "@/lib/errors";

const TEMPLATES = [
  {
    id: "blank",
    title: "Naskah Kosong",
    desc: "Mulai dari kertas kosong",
    icon: FileText,
    color: "from-blue-500/20 to-indigo-500/10 border-blue-500/30",
    blocks: [
      { type: "heading", props: { level: 1 }, content: [{ type: "text", text: "Judul Naskah", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Tulis konsep, hook, dan alur narasi naskah di sini...", styles: {} }] },
    ],
  },
  {
    id: "reels_hook",
    title: "Script Reels / TikTok Hook",
    desc: "Struktur Hook 3 Detik + Value + CTA",
    icon: Sparkles,
    color: "from-amber-500/20 to-orange-500/10 border-amber-500/30",
    blocks: [
      { type: "heading", props: { level: 1 }, content: [{ type: "text", text: "Script Reels: [Topik Bahasan]", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "🔥 HOOK (00:00 - 00:03)", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Visual: Talent menatap kamera dengan ekspresi heran / menunjuk teks.\nAudio: 'Kamu masih sering salah bedain kedua hal ini? Sini aku kasih tau cara cepatnya!'", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "💡 VALUE / INTI PESAN (00:03 - 00:30)", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Poin 1: ...\nPoin 2: ...\nPoin 3: ...", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "🎯 CALL TO ACTION (CTA)", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Komen 'TENSES' di bawah buat dapetin rangkuman lengkapnya!", styles: {} }] },
    ],
  },
  {
    id: "carousel_edu",
    title: "Carousel Edukasi 5 Slide",
    desc: "Slide 1 Cover -> Isi -> Slide 5 CTA",
    icon: Layers,
    color: "from-emerald-500/20 to-teal-500/10 border-emerald-500/30",
    blocks: [
      { type: "heading", props: { level: 1 }, content: [{ type: "text", text: "Carousel: 5 Kesalahan Fatal Saat...", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "Slide 1 (Cover): Headline Penarik", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Headline besar yang membuat target audience berhenti scrolling.", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "Slide 2-4: Isi & Contoh Nyata", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Penjelasan ringkas per slide tidak lebih dari 3 kalimat.", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "Slide 5: Ringkasan & CTA", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Simpan postingan ini biar gak lupa!", styles: {} }] },
    ],
  },
  {
    id: "promo_campaign",
    title: "Script Campaign / Promo",
    desc: "Problem -> Solusi -> Diskon -> Urgensi",
    icon: Send,
    color: "from-rose-500/20 to-pink-500/10 border-rose-500/30",
    blocks: [
      { type: "heading", props: { level: 1 }, content: [{ type: "text", text: "Campaign Promosi: [Nama Program]", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "1. The Pain Point", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Bahas rasa frustrasi atau tantangan utama yang dihadapi target market.", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "2. The Solution", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Kenalkan produk/program sebagai solusi paling praktis.", styles: {} }] },
      { type: "heading", props: { level: 2 }, content: [{ type: "text", text: "3. Special Offer & Urgensi", styles: {} }] },
      { type: "paragraph", content: [{ type: "text", text: "Diskon 50% hanya untuk 20 pendaftar pertama minggu ini!", styles: {} }] },
    ],
  },
];

interface NaskahDashboardProps {
  me: Profile;
  items: ContentItem[];
}

export function NaskahDashboard({ me, items }: NaskahDashboardProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("semua");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [creating, setCreating] = useState(false);
  const [errMsg, setErrMsg] = useState("");

  const supabase = useMemo(() => createClient(), []);

  // Filter items
  const filtered = useMemo(() => {
    return items.filter((item) => {
      // Search text
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchPillar = (item.pillar ?? "").toLowerCase().includes(q);
        if (!matchTitle && !matchPillar) return false;
      }
      // Status filter
      if (filterStatus === "draft" && item.script_status !== "draft") return false;
      if (filterStatus === "revisi" && item.script_status !== "revisi") return false;
      if (filterStatus === "acc" && item.script_status !== "naskah_acc") return false;
      if (filterStatus === "saya" && item.created_by !== me.id) return false;
      return true;
    });
  }, [items, search, filterStatus, me.id]);

  // Handler buat dokumen baru dari template
  const handleCreateDocument = async (templateId: string) => {
    setCreating(true);
    setErrMsg("");
    const tmpl = TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[0];

    const { data, error } = await supabase
      .from("content_items")
      .insert({
        team_id: me.team_id,
        created_by: me.id,
        title: tmpl.id === "blank" ? "Naskah Baru Tanpa Judul" : tmpl.title,
        platform: "instagram",
        format: tmpl.id === "carousel_edu" ? "carousel" : "reels_video",
        script_status: "draft",
        content: tmpl.blocks,
        source: "request",
        publish_at: null, // naskah request di luar kalender
      })
      .select("id")
      .single();

    if (error || !data) {
      setCreating(false);
      setErrMsg(`Gagal membuat dokumen: ${pesanError(error)}`);
      return;
    }

    router.push(`/naskah/${data.id}`);
  };

  return (
    <div className="space-y-6">
      {/* 1. HEADER ALA GOOGLE DOCS */}
      <div className="space-y-4">
        <PageHeader
          title="Dokumen Naskah"
          subtitle="Pusat penulisan naskah request kreatif dan ide konten di luar kalender rutin. Dilengkapi editor blok ala Notion dan komentar terhubung ke leader."
          action={
            <button
              type="button"
              disabled={creating}
              onClick={() => handleCreateDocument("blank")}
              className="btn-primary h-9 px-4 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Plus className="size-4" />
              <span>{creating ? "Membuat..." : "+ Dokumen Baru"}</span>
            </button>
          }
        />

        {/* Search Bar Besar Ala Google Docs */}
        <div className="relative max-w-2xl">
          <Search className="size-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari naskah berdasarkan judul, topik, atau pilar..."
            className="input w-full pl-10 h-11 text-xs bg-[var(--surface)] border-line rounded-2xl shadow-xs focus:ring-2 focus:ring-kobalt/30"
          />
        </div>
      </div>

      {errMsg && (
        <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs">
          {errMsg}
        </div>
      )}

      {/* 2. TEMPLATE GALLERY ALA GOOGLE DOCS (STRIP DI ATAS) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-muted uppercase tracking-wider">
            Mulai Dokumen Baru dari Template
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {TEMPLATES.map((tmpl) => {
            const Icon = tmpl.icon;
            return (
              <button
                key={tmpl.id}
                type="button"
                disabled={creating}
                onClick={() => handleCreateDocument(tmpl.id)}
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

      {/* 3. TOOLBAR FILTER & VIEW MODE */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line">
        {/* Filter Pills */}
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-sunken border border-line text-xs font-semibold">
          {[
            { id: "semua", label: "Semua Naskah" },
            { id: "saya", label: "Naskah Saya" },
            { id: "draft", label: "Draft" },
            { id: "revisi", label: "Perlu Revisi" },
            { id: "acc", label: "Naskah ACC" },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setFilterStatus(s.id)}
              className={clsx(
                "px-3 py-1.5 rounded-xl transition-colors cursor-pointer",
                filterStatus === s.id ? "bg-[var(--surface)] text-main font-bold shadow-xs" : "text-muted hover:text-main"
              )}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* View Toggle (Grid / List) */}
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

      {/* 4. DAFTAR DOKUMEN NASKAH */}
      {filtered.length === 0 ? (
        <div className="card p-12 text-center rounded-3xl border border-line bg-[var(--surface)] text-sm text-muted space-y-3">
          <FileText className="size-10 text-muted mx-auto opacity-50" />
          <p className="font-semibold text-main">Belum ada dokumen naskah yang cocok.</p>
          <p className="text-xs max-w-sm mx-auto">
            Gunakan tombol template di atas untuk mulai menulis naskah request kreatif baru.
          </p>
        </div>
      ) : viewMode === "grid" ? (
        /* GRID VIEW ALA GOOGLE DOCS */
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((item) => {
            const isAcc = item.script_status === "naskah_acc";
            const isRevisi = item.script_status === "revisi";
            return (
              <Link
                key={item.id}
                href={`/naskah/${item.id}`}
                className="group card overflow-hidden rounded-3xl border border-line bg-[var(--surface)] hover:border-kobalt/60 transition-all shadow-xs hover:shadow-md flex flex-col justify-between"
              >
                {/* Mockup Preview Lembar Dokumen */}
                <div className="h-32 bg-sunken/60 p-4 border-b border-line flex flex-col justify-between group-hover:bg-sunken transition-colors">
                  <div className="space-y-1.5 opacity-60">
                    <div className="h-2 w-3/4 bg-main/30 rounded-full" />
                    <div className="h-1.5 w-full bg-main/20 rounded-full" />
                    <div className="h-1.5 w-5/6 bg-main/20 rounded-full" />
                    <div className="h-1.5 w-2/3 bg-main/20 rounded-full" />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-muted">
                    <span className="capitalize">{item.platform}</span>
                    <span>{item.format ?? "Script"}</span>
                  </div>
                </div>

                {/* Info Dokumen */}
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <h3 className="font-bold text-xs text-main line-clamp-2 leading-snug group-hover:text-kobalt transition-colors">
                      {item.title}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-line/60 text-[11px]">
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

                    <span className="text-[10px] text-muted">
                      {new Date(item.updated_at).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        /* LIST VIEW ALA GOOGLE DRIVE / DOCS */
        <div className="card overflow-hidden rounded-3xl border border-line bg-[var(--surface)] shadow-xs">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-sunken/60 text-[11px] font-black uppercase tracking-wider text-muted">
                <th className="py-3 px-4">Nama Naskah</th>
                <th className="py-3 px-3">Platform & Format</th>
                <th className="py-3 px-3">Status Naskah</th>
                <th className="py-3 px-3 text-right">Terakhir Diubah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => router.push(`/naskah/${item.id}`)}
                  className="hover:bg-sunken/40 transition-colors cursor-pointer"
                >
                  <td className="py-3 px-4 font-bold text-main flex items-center gap-2">
                    <FileText className="size-4 text-kobalt shrink-0" />
                    <span className="line-clamp-1">{item.title}</span>
                  </td>
                  <td className="py-3 px-3 text-muted capitalize">
                    {item.platform} · {item.format ?? "Script"}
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
                      {item.script_status === "naskah_acc" ? "Naskah ACC" : item.script_status === "revisi" ? "Revisi" : "Draft"}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right text-muted tabular-nums">
                    {new Date(item.updated_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
