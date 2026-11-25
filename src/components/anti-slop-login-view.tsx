"use client";

import { useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  Eye,
  EyeOff,
  ShieldAlert,
  Users,
  ChevronDown,
  ArrowRight,
  Maximize2,
} from "lucide-react";
import { QUICK_USERS, type QuickUser } from "@/lib/quick-login-users";

type AntiSlopLoginViewProps = {
  isStandalone?: boolean;
};

export function AntiSlopLoginView({ isStandalone = false }: AntiSlopLoginViewProps) {
  const [selectedNickname, setSelectedNickname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSelectQuickUser = (nickname: string) => {
    setSelectedNickname(nickname);
    if (!nickname) {
      setEmail("");
      setPassword("");
      return;
    }
    const found = QUICK_USERS.find((u) => u.nickname === nickname);
    if (found) {
      setEmail(`${found.nickname.toLowerCase()}@mrbobkreatif.id`);
      setPassword("••••••••••••");
      setErrorMessage("");
    }
  };

  const handleSimulateLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setErrorMessage("Email wajib diisi.");
      return;
    }
    setErrorMessage("");
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
    }, 1200);
  };

  return (
    <div className={`relative w-full overflow-hidden flex flex-col justify-between ${
      isStandalone ? "min-h-screen" : "min-h-[640px] sm:min-h-[720px] rounded-2xl border border-line"
    }`}>
      {/* 1. Gambar Latar Belakang Gedung Mr. Bob (Full-Bleed) */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-100 transition-transform duration-700"
        style={{ backgroundImage: `url('/bg-mrbob.jpg')` }}
        aria-hidden
      />

      {/* 2. Layer Overlay / Dimmer Penyesuai Opacity (Biar Gak Nabrak Teks) */}
      <div
        className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/45 to-black/75 backdrop-blur-[1.5px]"
        aria-hidden
      />

      {/* 3. Header Minimalis (Navigasi Ringan) */}
      <header className="relative z-10 w-full px-5 py-4 sm:px-8 sm:py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-lg bg-kobalt text-white grid place-items-center shadow-sm">
            <GraduationCap className="size-5" strokeWidth={2.2} />
          </div>
          <div className="text-white font-extrabold text-sm tracking-tight drop-shadow-sm">
            Mr. Bob <span className="font-normal opacity-80 text-xs">Creative</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isStandalone ? (
            <Link
              href="/uji-login"
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold backdrop-blur-md border border-white/15 transition-colors"
            >
              ← Kembali ke Dashboard
            </Link>
          ) : (
            <Link
              href="/uji-login-fullscreen"
              target="_blank"
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold backdrop-blur-md border border-white/15 transition-colors flex items-center gap-1.5"
            >
              <Maximize2 className="size-3.5" />
              <span>Layar Penuh</span>
            </Link>
          )}
        </div>
      </header>

      {/* 4. Area Login Sederhana di Tengah (Kecil, Ramping, & Bersih) */}
      <main className="relative z-10 w-full flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-[380px] bg-surface/95 dark:bg-surface/90 backdrop-blur-xl border border-white/20 dark:border-white/10 rounded-2xl p-6 sm:p-7 shadow-[0_12px_40px_rgb(0_0_0_/_0.35)] space-y-5">
          
          {/* Header Kartu */}
          <div className="text-center space-y-1">
            <h1 className="text-xl font-black tracking-tight text-main">
              Masuk ke Dashboard
            </h1>
            <p className="text-xs text-muted font-medium">
              Creative Marketing • Mr. Bob Pare
            </p>
          </div>

          {/* Alert Error jika ada */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-merah-soft text-merah border border-merah/20 text-xs font-semibold flex items-center gap-2">
              <ShieldAlert className="size-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Pemilih Cepat Akun Tim (Ringkas, Khusus Mode Uji) */}
          <div className="bg-sunken border border-line rounded-xl p-2.5 space-y-1.5">
            <label htmlFor="quick-user-select" className="block text-[11px] font-bold uppercase tracking-wider text-muted">
              Mode Uji: Pilih Akun
            </label>
            <div className="relative">
              <select
                id="quick-user-select"
                value={selectedNickname}
                onChange={(e) => handleSelectQuickUser(e.target.value)}
                className="w-full h-8 text-xs font-semibold bg-surface border border-control rounded-lg px-2.5 pr-8 appearance-none cursor-pointer text-main focus:outline-none focus:border-kobalt"
              >
                <option value="">-- Pilih Akun untuk Mengisi Otomatis --</option>
                {QUICK_USERS.map((u) => (
                  <option key={u.nickname} value={u.nickname}>
                    {u.nickname} ({u.jobTitle})
                  </option>
                ))}
              </select>
              <ChevronDown className="size-3.5 text-muted absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Form Login Sederhana */}
          <form onSubmit={handleSimulateLogin} className="space-y-3.5">
            <div>
              <label className="label text-xs mb-1" htmlFor="input-email">
                Email
              </label>
              <input
                id="input-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@mrbobkreatif.id"
                autoComplete="email"
                className="input h-10 text-xs"
                required
              />
            </div>

            <div>
              <label className="label text-xs mb-1" htmlFor="input-password">
                Password
              </label>
              <div className="relative">
                <input
                  id="input-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  autoComplete="current-password"
                  className="input h-10 text-xs pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-main cursor-pointer"
                  aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full h-10 text-xs font-bold rounded-xl mt-1 shadow-sm"
            >
              {isLoading ? "Memproses…" : "Masuk"}
            </button>
          </form>

          {/* Footer Kartu Bantuan */}
          <div className="pt-2 border-t border-line text-center">
            <p className="text-[11px] text-muted font-medium">
              Lupa kata sandi? Hubungi <strong className="text-main">Bayu (SPV)</strong>
            </p>
          </div>

        </div>
      </main>

      {/* 5. Footer Bawah Minimalis */}
      <footer className="relative z-10 w-full py-3 px-6 text-center text-[11px] text-white/60 drop-shadow-sm">
        <span>© 2026 Mr. Bob Kampung Inggris • Pare, Kediri</span>
      </footer>
    </div>
  );
}
