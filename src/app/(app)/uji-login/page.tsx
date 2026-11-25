"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ExternalLink,
  Smartphone,
  Tablet,
  Monitor,
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  GraduationCap,
  Layers,
  Palette,
  FileCode2,
  Sliders,
  Maximize2,
  ZapOff,
} from "lucide-react";
import { AntiSlopLoginView } from "@/components/anti-slop-login-view";

export default function UjiLoginPage() {
  const [activeTab, setActiveTab] = useState<"preview" | "compare" | "rules">("preview");
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 rounded-2xl border border-line bg-surface">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-kobalt-soft text-kobalt mb-2">
            <ZapOff className="size-3.5" />
            <span>Anti-Slop Design Testing Lab</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-main">
            Uji Coba Halaman Login Baru
          </h1>
          <p className="text-sm text-muted mt-1 max-w-2xl leading-relaxed">
            Eksperimen antarmuka login berbasis standar repositori{" "}
            <a
              href="https://github.com/miqdadbadjuber/anti-slop"
              target="_blank"
              rel="noreferrer"
              className="text-kobalt font-semibold hover:underline inline-flex items-center gap-0.5"
            >
              miqdadbadjuber/anti-slop <ExternalLink className="size-3" />
            </a>
            . Dibuat terpisah di navbar untuk pengujian tampilan tanpa mengganggu sistem login aktif.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/uji-login-fullscreen"
            target="_blank"
            className="btn-primary text-xs font-bold flex items-center gap-1.5 px-4 h-10"
          >
            <Maximize2 className="size-4" />
            <span>Buka Layar Penuh</span>
          </Link>
        </div>
      </div>

      {/* Kontrol Tab Utama */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("preview")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 ${
              activeTab === "preview"
                ? "bg-kobalt text-white dark:text-black"
                : "bg-surface hover:bg-sunken text-muted hover:text-main border border-line"
            }`}
          >
            <Monitor className="size-4" />
            <span>Preview Desain Baru</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("compare")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 ${
              activeTab === "compare"
                ? "bg-kobalt text-white dark:text-black"
                : "bg-surface hover:bg-sunken text-muted hover:text-main border border-line"
            }`}
          >
            <Layers className="size-4" />
            <span>Bandingkan: Sebelum vs Sesudah</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("rules")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 ${
              activeTab === "rules"
                ? "bg-kobalt text-white dark:text-black"
                : "bg-surface hover:bg-sunken text-muted hover:text-main border border-line"
            }`}
          >
            <FileCode2 className="size-4" />
            <span>Bedah Aturan Anti-Slop (Audit)</span>
          </button>
        </div>

        {/* Viewport switch (hanya saat tab preview aktif) */}
        {activeTab === "preview" && (
          <div className="flex items-center gap-1 bg-surface border border-line p-1 rounded-xl text-xs font-semibold">
            <span className="text-[11px] text-muted px-2 font-medium">Viewport:</span>
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                viewport === "desktop" ? "bg-kobalt-soft text-kobalt font-bold" : "text-muted hover:text-main"
              }`}
              title="Desktop (100%)"
            >
              <Monitor className="size-4" />
              <span className="hidden sm:inline">Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport("tablet")}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                viewport === "tablet" ? "bg-kobalt-soft text-kobalt font-bold" : "text-muted hover:text-main"
              }`}
              title="Tablet (768px)"
            >
              <Tablet className="size-4" />
              <span className="hidden sm:inline">Tablet</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                viewport === "mobile" ? "bg-kobalt-soft text-kobalt font-bold" : "text-muted hover:text-main"
              }`}
              title="Mobile (420px)"
            >
              <Smartphone className="size-4" />
              <span className="hidden sm:inline">Mobile</span>
            </button>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: PREVIEW DESAIN BARU                                                */}
      {/* ========================================================================= */}
      {activeTab === "preview" && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl border border-line bg-surface text-xs text-muted flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-hijau inline-block" />
              <span>
                Ukuran kanvas saat ini: <strong className="text-main uppercase">{viewport}</strong>
              </span>
            </div>
            <div className="text-[11px]">
              Tip: Anda dapat mencoba mengisi form dan mengklik tombol akun tim di bawah ini.
            </div>
          </div>

          <div className="flex justify-center bg-sunken/60 p-2 sm:p-6 rounded-2xl border border-line overflow-x-auto">
            <div
              className={`transition-all duration-300 w-full ${
                viewport === "mobile"
                  ? "max-w-[420px] shadow-2xl rounded-2xl overflow-hidden border-2 border-line"
                  : viewport === "tablet"
                  ? "max-w-[768px] shadow-xl rounded-2xl overflow-hidden border-2 border-line"
                  : "max-w-6xl shadow-sm"
              }`}
            >
              <AntiSlopLoginView isStandalone={false} />
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: KOMPARASI SEBELUM VS SESUDAH                                       */}
      {/* ========================================================================= */}
      {activeTab === "compare" && (
        <div className="space-y-8">
          {/* Ringkasan Perbedaan Utama */}
          <div className="grid md:grid-cols-2 gap-6">
            
            {/* Panel Kiri: Desain Lama */}
            <div className="p-6 rounded-2xl border border-merah/25 bg-merah-soft/20 space-y-4">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-merah text-white">
                  Desain Lama (Sebelum)
                </span>
                <span className="text-xs font-semibold text-merah flex items-center gap-1">
                  <XCircle className="size-3.5" />
                  Karakter AI-Slop Umum
                </span>
              </div>
              <h2 className="text-lg font-bold text-main">
                Pola Template Standar & Ambience Blur
              </h2>
              <ul className="space-y-2.5 text-xs text-muted leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-merah font-bold shrink-0">1.</span>
                  <span>
                    <strong className="text-main">Floating Radial Blur Orb:</strong> Menggunakan lingkaran blur besar (<code>w-96 h-96 bg-kobalt/10 blur-3xl</code>) di belakang form tanpa fungsi hierarki.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-merah font-bold shrink-0">2.</span>
                  <span>
                    <strong className="text-main">Floating Void Card:</strong> Satu kartu kecil mengambang sendirian di tengah layar kosong dengan <code>backdrop-blur-sm</code> dan shadow tebal.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-merah font-bold shrink-0">3.</span>
                  <span>
                    <strong className="text-main">Icon Box Terisolasi:</strong> Kotak ikon berbayang (<code>shadow-kobalt/20</code>) yang diletakkan di tengah atas, terkesan seperti template SaaS acak.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-merah font-bold shrink-0">4.</span>
                  <span>
                    <strong className="text-main">Ketiadaan Konteks Kerja:</strong> Tidak merefleksikan identitas nyata divisi kreatif Mr. Bob Kampung Inggris (tidak ada info operasional, aturan jam kerja, dll).
                  </span>
                </li>
              </ul>
            </div>

            {/* Panel Kanan: Desain Baru Anti-Slop */}
            <div className="p-6 rounded-2xl border border-hijau/30 bg-hijau-soft/25 space-y-4">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-hijau text-white">
                  Desain Baru (Anti-Slop)
                </span>
                <span className="text-xs font-semibold text-hijau flex items-center gap-1">
                  <CheckCircle2 className="size-3.5" />
                  Crafted & Identity-Driven
                </span>
              </div>
              <h2 className="text-lg font-bold text-main">
                Struktur Editorial Asimetris & Berpijak Riil
              </h2>
              <ul className="space-y-2.5 text-xs text-muted leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-hijau font-bold shrink-0">1.</span>
                  <span>
                    <strong className="text-main">Nol Glow & Aksen Berfungsi (R-01):</strong> Menghapus seluruh efek glow/blur acak. Permukaan solid, garis batas presisi (<code>border-line</code>, <code>border-control</code>).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-hijau font-bold shrink-0">2.</span>
                  <span>
                    <strong className="text-main">Struktur 2-Kolom Terpijak (R-20):</strong> Panel kiri memberikan konteks identitas Mr. Bob Kampung Inggris, panel kanan menyediakan area interaksi yang fokus.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-hijau font-bold shrink-0">3.</span>
                  <span>
                    <strong className="text-main">Konteks Operasional Nyata (R-17, R-18):</strong> Menampilkan jadwal deadline laporan 16.30 WIB, info lokasi Pare Kediri, dan aturan KPI to-do.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-hijau font-bold shrink-0">4.</span>
                  <span>
                    <strong className="text-main">Kontrol & Akun Tim Terorganisir:</strong> Quick Login dipisah rapi berdasarkan tim (Admin, Sosmed, Marketing) dengan preview nama & jabatan riil.
                  </span>
                </li>
              </ul>
            </div>

          </div>

          {/* Miniatur Visual Sebelum vs Sesudah */}
          <div className="space-y-4">
            <h3 className="text-base font-extrabold text-main">
              Perbandingan Tampilan Miniatur:
            </h3>

            <div className="grid lg:grid-cols-2 gap-6 items-start">
              
              {/* Miniatur Lama */}
              <div className="border border-line rounded-2xl overflow-hidden bg-sunken">
                <div className="bg-surface px-4 py-2 border-b border-line text-xs font-bold text-muted flex items-center justify-between">
                  <span>Sebelum (Halaman /login Asli)</span>
                  <span className="text-merah text-[11px]">Ada Radial Glow Orb</span>
                </div>
                <div className="p-8 bg-app relative flex flex-col items-center justify-center min-h-[460px] overflow-hidden">
                  {/* Efek Slop: Glow Orb */}
                  <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-kobalt/15 rounded-full blur-2xl pointer-events-none" />
                  
                  <div className="w-full max-w-xs relative z-10 space-y-4 text-center">
                    <div className="size-11 rounded-2xl bg-kobalt text-white grid place-items-center mx-auto shadow-md shadow-kobalt/30">
                      <GraduationCap className="size-6" />
                    </div>
                    <div>
                      <div className="font-bold text-main text-base">Creative Dashboard</div>
                      <div className="text-[11px] text-muted">Mr. Bob Kampung Inggris</div>
                    </div>

                    <div className="card p-4 shadow-md border-line bg-surface/90 backdrop-blur-sm space-y-3 text-left">
                      <div className="h-2 w-16 bg-muted/20 rounded" />
                      <div className="h-8 w-full border border-control rounded-xl bg-surface" />
                      <div className="h-2 w-14 bg-muted/20 rounded" />
                      <div className="h-8 w-full border border-control rounded-xl bg-surface" />
                      <div className="h-9 w-full bg-kobalt rounded-xl" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Miniatur Baru Anti-Slop */}
              <div className="border border-line rounded-2xl overflow-hidden bg-surface">
                <div className="bg-surface px-4 py-2 border-b border-line text-xs font-bold text-muted flex items-center justify-between">
                  <span>Sesudah (Anti-Slop Redesign)</span>
                  <span className="text-hijau text-[11px]">Asymmetric Split & Grounded</span>
                </div>
                <div className="grid grid-cols-12 min-h-[460px] border-line">
                  {/* Sisi Kiri Miniatur */}
                  <div className="col-span-5 bg-sunken p-5 border-r border-line flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <div className="size-6 rounded-lg bg-kobalt text-white grid place-items-center text-[10px] font-bold">
                          MB
                        </div>
                        <div className="text-[11px] font-bold text-main leading-tight">
                          Mr. Bob
                        </div>
                      </div>
                      <div className="text-xs font-bold text-main leading-snug">
                        Ruang Kerja Produksi Tim Kreatif
                      </div>
                      <div className="space-y-1.5 pt-2 border-t border-line text-[10px] text-muted">
                        <div className="p-1.5 rounded-lg border border-line bg-surface font-medium">
                          Batas Lapor 16.30 WIB
                        </div>
                        <div className="p-1.5 rounded-lg border border-line bg-surface font-medium">
                          Pare, Kediri
                        </div>
                      </div>
                    </div>
                    <div className="text-[9px] text-muted">v0.2.0 • Hak Akses Terbatas</div>
                  </div>

                  {/* Sisi Kanan Miniatur */}
                  <div className="col-span-7 p-5 bg-surface flex flex-col justify-center space-y-3">
                    <div>
                      <div className="text-xs font-black text-main">Masuk ke Akun</div>
                      <div className="text-[10px] text-muted">Gunakan email & password kantor</div>
                    </div>

                    <div className="space-y-2">
                      <div className="h-7 w-full border border-control rounded-lg bg-surface text-[10px] px-2 flex items-center text-muted">
                        nama@mrbobkreatif.id
                      </div>
                      <div className="h-7 w-full border border-control rounded-lg bg-surface text-[10px] px-2 flex items-center text-muted">
                        ••••••••••••
                      </div>
                      <div className="h-8 w-full bg-kobalt text-white dark:text-black rounded-lg text-xs font-bold flex items-center justify-center">
                        Masuk ke Dashboard
                      </div>
                    </div>

                    <div className="p-2 rounded-lg border border-line bg-sunken text-[9px] text-muted">
                      Lupa password? Hubungi Bayu (SPV) via WA.
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: BEDAH ATURAN ANTI-SLOP (AUDIT CHECKLIST)                           */}
      {/* ========================================================================= */}
      {activeTab === "rules" && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl border border-line bg-surface space-y-2">
            <h2 className="text-lg font-bold text-main">
              Audit Evaluasi: Delivery Gate Checklist (anti-slop)
            </h2>
            <p className="text-xs text-muted leading-relaxed">
              Repositori <code>miqdadbadjuber/anti-slop</code> mewajibkan AI coding agent untuk melakukan verifikasi 4 blok aturan ketat sebelum sebuah antarmuka diserahkan kepada pengguna. Berikut adalah hasil audit untuk halaman login baru ini:
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            
            {/* Blok 1 */}
            <div className="p-5 rounded-2xl border border-line bg-surface space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-main uppercase tracking-wider">
                  Blok 1: Strict Red Lines
                </span>
                <span className="chip bg-hijau-soft text-hijau border-hijau/30">100% LULUS</span>
              </div>
              <ul className="space-y-2 text-xs text-muted">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-hijau shrink-0" />
                  <span><strong>R-01:</strong> Tidak ada gradasi ungu/biru acak atau radial blur orb di background.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-hijau shrink-0" />
                  <span><strong>R-04:</strong> Bebas dari ikon sparkle/bintang/magic emoji klise.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-hijau shrink-0" />
                  <span><strong>R-09:</strong> Tidak ada badge kapsul mengambang (seperti &quot;✨ AI-Powered&quot;).</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-hijau shrink-0" />
                  <span><strong>R-16:</strong> Teks jujur tanpa AI marketing buzzwords (&quot;revolutionary&quot;, &quot;seamless&quot;).</span>
                </li>
              </ul>
            </div>

            {/* Blok 2 */}
            <div className="p-5 rounded-2xl border border-line bg-surface space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-main uppercase tracking-wider">
                  Blok 2: Purpose-Gate
                </span>
                <span className="chip bg-hijau-soft text-hijau border-hijau/30">100% LULUS</span>
              </div>
              <ul className="space-y-2 text-xs text-muted">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-hijau shrink-0" />
                  <span><strong>R-10:</strong> Efek kaca (glassmorphism) tidak dijadikan selimut utama. Permukaan solid.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-hijau shrink-0" />
                  <span><strong>R-11:</strong> Radius terukur (<code>rounded-xl</code>), tidak membuat semua elemen jadi kapsul lonjong.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-hijau shrink-0" />
                  <span><strong>R-12 & R-13:</strong> Tidak ada soft shadow tebal atau border glow yang membuat card melayang.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-hijau shrink-0" />
                  <span><strong>R-08:</strong> Tombol aksi tidak dipasangi panah hiasan dekoratif (<code>→</code>) tanpa tujuan.</span>
                </li>
              </ul>
            </div>

            {/* Blok 3 */}
            <div className="p-5 rounded-2xl border border-line bg-surface space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-main uppercase tracking-wider">
                  Blok 3: Liveliness Dials
                </span>
                <span className="chip bg-kobalt-soft text-kobalt border-kobalt/30">Dideklarasikan</span>
              </div>
              <div className="space-y-2.5 text-xs text-muted">
                <div className="p-2.5 rounded-xl border border-line bg-sunken">
                  <div className="font-bold text-main">ENERGY: 2 (Fokus & Produktif)</div>
                  <div className="text-[11px] mt-0.5">Warna tenang, kontras tinggi untuk kenyamanan kerja harian.</div>
                </div>
                <div className="p-2.5 rounded-xl border border-line bg-sunken">
                  <div className="font-bold text-main">RHYTHM: 3 (Editorial Asimetris)</div>
                  <div className="text-[11px] mt-0.5">Layout 2-panel berbeda karakter: narasi brand di kiri, form fungsional di kanan.</div>
                </div>
                <div className="p-2.5 rounded-xl border border-line bg-sunken">
                  <div className="font-bold text-main">MOTION: 1 (Fungsional)</div>
                  <div className="text-[11px] mt-0.5">Transisi halus hanya saat klik/hover, patuh pada prefers-reduced-motion.</div>
                </div>
              </div>
            </div>

            {/* Blok 4 */}
            <div className="p-5 rounded-2xl border border-line bg-surface space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-main uppercase tracking-wider">
                  Blok 4: Craftsmanship & Identity
                </span>
                <span className="chip bg-hijau-soft text-hijau border-hijau/30">100% LULUS</span>
              </div>
              <ul className="space-y-2 text-xs text-muted">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-hijau shrink-0" />
                  <span><strong>R-20:</strong> Identitas lokal kuat: &quot;Mr. Bob Kampung Inggris • Pare, Kediri&quot;.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-hijau shrink-0" />
                  <span><strong>R-21:</strong> Dukungan penuh Dark Mode & Light Mode tanpa mengorbankan kontras WCAG.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-hijau shrink-0" />
                  <span><strong>R-38:</strong> Angka dan teks riil sesuai BLUEPRINT (Batas laporan 16.30 WIB, peran akun tim).</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-hijau shrink-0" />
                  <span><strong>Aksesibilitas:</strong> Dilengkapi toggle show/hide password, focus-visible outline, dan touch target &ge; 44px di mobile.</span>
                </li>
              </ul>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
