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
  Layers,
  FileCode2,
  Maximize2,
  Image as ImageIcon,
} from "lucide-react";
import { AntiSlopLoginView } from "@/components/anti-slop-login-view";

export default function UjiLoginPage() {
  const [activeTab, setActiveTab] = useState<"preview" | "compare" | "rules">("preview");
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      
      {/* Header Halaman Pengujian */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 rounded-2xl border border-line bg-surface">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-kobalt-soft text-kobalt mb-2">
            <ImageIcon className="size-3.5" />
            <span>Anti-Slop Clean Centered Layout</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-main">
            Uji Coba Halaman Login (Minimalis di Tengah)
          </h1>
          <p className="text-sm text-muted mt-1 max-w-2xl leading-relaxed">
            Sesuai referensi: login card ringkas & sederhana di posisi tengah tanpa teks ornamen berlebih, dengan latar belakang ilustrasi gedung Mr. Bob Kampung Inggris ber-overlay agar kontras teks tetap optimal.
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

      {/* Kontrol Tab */}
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
            <span>Bedah Aturan Anti-Slop</span>
          </button>
        </div>

        {/* Viewport switch saat tab preview aktif */}
        {activeTab === "preview" && (
          <div className="flex items-center gap-1 bg-surface border border-line p-1 rounded-xl text-xs font-semibold">
            <span className="text-[11px] text-muted px-2 font-medium">Ukuran:</span>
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
                Ukuran tampilan: <strong className="text-main uppercase">{viewport}</strong>
              </span>
            </div>
            <div className="text-[11px]">
              Klik tombol &quot;Buka Layar Penuh&quot; di atas untuk pratinjau seperti halaman login asli.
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
        <div className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            
            {/* Desain Lama */}
            <div className="p-6 rounded-2xl border border-merah/25 bg-merah-soft/20 space-y-4">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-merah text-white">
                  Desain Lama (Sebelum)
                </span>
                <span className="text-xs font-semibold text-merah flex items-center gap-1">
                  <XCircle className="size-3.5" />
                  Karakter AI Slop
                </span>
              </div>
              <h2 className="text-base font-bold text-main">
                Latar Polos + Radial Blur Orb
              </h2>
              <ul className="space-y-2.5 text-xs text-muted leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-merah font-bold shrink-0">1.</span>
                  <span>
                    <strong className="text-main">AI Glow Orb:</strong> Menggunakan lingkaran blur biru/ungu acak (<code>bg-kobalt/10 blur-3xl</code>) yang mengambang di latar polos.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-merah font-bold shrink-0">2.</span>
                  <span>
                    <strong className="text-main">Tanpa Nuansa Brand:</strong> Tidak ada visual atmosferik yang menunjukkan bahwa ini adalah Mr. Bob Kampung Inggris.
                  </span>
                </li>
              </ul>
            </div>

            {/* Desain Baru */}
            <div className="p-6 rounded-2xl border border-hijau/30 bg-hijau-soft/25 space-y-4">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-hijau text-white">
                  Desain Baru (Anti-Slop + Referensi Gambar)
                </span>
                <span className="text-xs font-semibold text-hijau flex items-center gap-1">
                  <CheckCircle2 className="size-3.5" />
                  Clean & Contextual
                </span>
              </div>
              <h2 className="text-base font-bold text-main">
                Latar Ilustrasi Gedung + Kartu Login Ringkas
              </h2>
              <ul className="space-y-2.5 text-xs text-muted leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-hijau font-bold shrink-0">1.</span>
                  <span>
                    <strong className="text-main">Latar Gedung Mr. Bob:</strong> Menampilkan ilustrasi resmi gedung Mr. Bob Kampung Inggris secara penuh (full-bleed).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-hijau font-bold shrink-0">2.</span>
                  <span>
                    <strong className="text-main">Dimmer Gradient Lembut:</strong> Menggunakan layer overlay gelap transparan (<code>bg-black/60</code>) sehingga teks dan kartu login tidak bertabrakan dengan warna gambar gedung.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-hijau font-bold shrink-0">3.</span>
                  <span>
                    <strong className="text-main">Bebas Informasi Berlebihan:</strong> Kartu di tengah berukuran kecil (<code>max-w-[380px]</code>), hanya memuat elemen esensial: Judul, Pemilih Akun Uji, Form Email & Password, dan Tombol Masuk.
                  </span>
                </li>
              </ul>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: BEDAH ATURAN ANTI-SLOP                                            */}
      {/* ========================================================================= */}
      {activeTab === "rules" && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl border border-line bg-surface space-y-2">
            <h2 className="text-base font-bold text-main">
              Penerapan Kaidah Anti-Slop (miqdadbadjuber/anti-slop)
            </h2>
            <p className="text-xs text-muted leading-relaxed">
              Desain ini mengikuti prinsip anti-slop: <em>&quot;A beautiful UI is DESIGN.md&apos;s job, and yours&quot;</em>. Ketika diberikan aset grafis asli (gambar gedung Mr. Bob), anti-slop bertugas memastikan layout tetap terarah, tidak ada elemen dekorasi buatan yang berlebihan, dan kontras warna memenuhi standar aksesibilitas.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-line bg-surface space-y-2 text-xs">
              <div className="font-bold text-main">✓ Tanpa Ornamen AI Tak Berfungsi</div>
              <div className="text-muted leading-relaxed">
                Tidak ada teks panjang yang memenuhi layar, tidak ada widget statistik bohongan, dan tidak ada lencana kapsul (pill badge) klise.
              </div>
            </div>

            <div className="p-4 rounded-xl border border-line bg-surface space-y-2 text-xs">
              <div className="font-bold text-main">✓ Kontras Teks & Latar (Legibility)</div>
              <div className="text-muted leading-relaxed">
                Layer overlay gelap transparan dengan sedikit backdrop blur menjaga agar gambar gedung tetap terlihat indah di latar belakang tanpa mengorbankan keterbacaan form login.
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
