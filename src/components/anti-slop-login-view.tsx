"use client";

import { useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  Eye,
  EyeOff,
  ShieldAlert,
  Clock,
  MapPin,
  CheckCircle2,
  Users,
  ChevronDown,
  Info,
} from "lucide-react";
import { QUICK_USERS, QUICK_GROUPS, type QuickUser } from "@/lib/quick-login-users";

type AntiSlopLoginViewProps = {
  isStandalone?: boolean;
  initialError?: string;
  initialState?: "normal" | "loading" | "error" | "nonaktif";
};

export function AntiSlopLoginView({
  isStandalone = false,
  initialError = "",
  initialState = "normal",
}: AntiSlopLoginViewProps) {
  const [selectedUser, setSelectedUser] = useState<QuickUser | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [activeTab, setActiveTab] = useState<"quick" | "manual">("quick");
  const [simulatedState, setSimulatedState] = useState<"normal" | "loading" | "error" | "nonaktif">(initialState);
  const [showSimNotice, setShowSimNotice] = useState(true);

  const handleSelectQuickUser = (user: QuickUser) => {
    setSelectedUser(user);
    const mockEmail = `${user.nickname.toLowerCase()}@mrbobkreatif.id`;
    setEmail(mockEmail);
    setPassword("••••••••••••");
  };

  return (
    <div className={`w-full bg-app text-main transition-colors ${isStandalone ? "min-h-screen" : "min-h-[720px] rounded-2xl border border-line overflow-hidden"}`}>
      {/* Banner informasi mode uji tampilan */}
      {showSimNotice && (
        <div className="bg-sunken border-b border-line px-4 py-2.5 flex items-center justify-between text-xs text-muted">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-kobalt inline-block animate-pulse" />
            <span className="font-semibold text-main">Mode Uji Tampilan (Anti-Slop):</span>
            <span>Halaman ini hanya purwarupa desain baru & tidak mengubah autentikasi utama.</span>
          </div>
          <div className="flex items-center gap-2">
            {isStandalone ? (
              <Link
                href="/uji-login"
                className="font-medium text-kobalt hover:underline flex items-center gap-1"
              >
                ← Kembali ke Lab Pengujian
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setShowSimNotice(false)}
                className="text-muted hover:text-main cursor-pointer"
                title="Tutup banner"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      )}

      {/* Grid Utama: Struktur 2-Kolom Asimetris (Editorial Split) */}
      <div className="grid lg:grid-cols-12 min-h-[calc(100%-41px)]">
        
        {/* Kolom Kiri: Brand & Konteks Kerja (Editorial Pane) */}
        <div className="lg:col-span-5 bg-sunken border-b lg:border-b-0 lg:border-r border-line p-6 sm:p-10 flex flex-col justify-between relative">
          <div>
            {/* Header Identitas Brand */}
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-kobalt text-white dark:text-black grid place-items-center shrink-0">
                <GraduationCap className="size-6" strokeWidth={2.2} />
              </div>
              <div>
                <div className="text-base font-extrabold tracking-tight text-main">
                  Mr. Bob Kampung Inggris
                </div>
                <div className="text-xs text-muted font-medium">
                  Divisi Creative Marketing
                </div>
              </div>
            </div>

            {/* Narasi Editorial Ruang Kerja */}
            <div className="mt-12 space-y-4">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-kobalt-soft text-kobalt">
                Workspace Internal Tim
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-main leading-snug">
                Pusat Produksi Konten & Akuntabilitas KPI Tim.
              </h1>
              <p className="text-sm text-muted leading-relaxed">
                Kelola to-do harian, jadwal kalender konten Instagram & TikTok, penulisan naskah, hingga evaluasi skor KPI dalam satu portal terpadu.
              </p>
            </div>

            {/* Info Operasional Riil (Bukan statistik palsu / AI metrics) */}
            <div className="mt-8 pt-8 border-t border-line space-y-3.5">
              <div className="text-xs font-bold uppercase tracking-wider text-muted">
                Konteks Operasional Hari Ini
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl border border-line bg-surface">
                  <div className="flex items-center gap-1.5 text-xs text-muted font-medium mb-1">
                    <Clock className="size-3.5 text-kobalt" />
                    <span>Laporan Harian</span>
                  </div>
                  <div className="text-sm font-bold text-main">Maks. 16.30 WIB</div>
                  <div className="text-[11px] text-muted mt-0.5">Pengingat jam 16.00</div>
                </div>

                <div className="p-3 rounded-xl border border-line bg-surface">
                  <div className="flex items-center gap-1.5 text-xs text-muted font-medium mb-1">
                    <MapPin className="size-3.5 text-kunyit-text" />
                    <span>Lokasi Tim</span>
                  </div>
                  <div className="text-sm font-bold text-main">Pare, Kediri</div>
                  <div className="text-[11px] text-muted mt-0.5">Jawa Timur</div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-line bg-surface flex items-start gap-3">
                <CheckCircle2 className="size-4 text-hijau shrink-0 mt-0.5" />
                <div className="text-xs text-muted leading-relaxed">
                  <span className="font-semibold text-main">Aturan KPI:</span> Setiap to-do yang dicentang otomatis terhitung sebagai unit progres kerja. To-do belum selesai dialihkan ke esok hari.
                </div>
              </div>
            </div>
          </div>

          {/* Footer Kiri */}
          <div className="mt-10 pt-6 border-t border-line flex items-center justify-between text-xs text-muted">
            <span>Creative Dashboard v0.2.0</span>
            <span>Hak Akses Terbatas</span>
          </div>
        </div>

        {/* Kolom Kanan: Area Form & Aksi Masuk (Action Pane) */}
        <div className="lg:col-span-7 p-6 sm:p-12 flex flex-col justify-center items-center bg-surface">
          <div className="w-full max-w-md space-y-6">
            
            {/* Judul Form */}
            <div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-main">
                Masuk ke Akun
              </h2>
              <p className="text-xs sm:text-sm text-muted mt-1 font-medium">
                Gunakan kredensial yang telah didaftarkan oleh SPV / Admin.
              </p>
            </div>

            {/* Notifikasi Status Simulasi */}
            {simulatedState === "error" && (
              <div className="p-3.5 rounded-xl bg-merah-soft text-merah border border-merah/20 text-xs font-semibold flex items-center gap-2">
                <ShieldAlert className="size-4 shrink-0" />
                <span>Email atau kata sandi tidak cocok. Silakan periksa kembali.</span>
              </div>
            )}

            {simulatedState === "nonaktif" && (
              <div className="p-3.5 rounded-xl bg-merah-soft text-merah border border-merah/20 text-xs font-semibold flex items-center gap-2">
                <ShieldAlert className="size-4 shrink-0" />
                <span>Akun Anda telah dinonaktifkan. Hubungi Bayu untuk mengaktifkan kembali.</span>
              </div>
            )}

            {/* Tab Pilihan Masuk Cepat vs Manual */}
            <div className="p-1 bg-sunken border border-line rounded-xl flex text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveTab("quick")}
                className={`flex-1 py-2 px-3 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeTab === "quick"
                    ? "bg-surface text-main shadow-xs font-extrabold"
                    : "text-muted hover:text-main"
                }`}
              >
                <Users className="size-3.5" />
                <span>Pilih Akun Tim (Uji)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("manual")}
                className={`flex-1 py-2 px-3 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeTab === "manual"
                    ? "bg-surface text-main shadow-xs font-extrabold"
                    : "text-muted hover:text-main"
                }`}
              >
                <span>Input Manual</span>
              </button>
            </div>

            {/* Mode Tab 1: Pemilih Akun Cepat */}
            {activeTab === "quick" && (
              <div className="space-y-4">
                <div className="text-xs text-muted flex items-center justify-between">
                  <span className="font-semibold text-main">Klik akun untuk mengisi otomatis:</span>
                  <span className="chip">{QUICK_USERS.length} Akun</span>
                </div>

                <div className="max-h-64 overflow-y-auto pr-1 space-y-3">
                  {QUICK_GROUPS.map((group) => {
                    const members = QUICK_USERS.filter(group.match);
                    if (!members.length) return null;
                    return (
                      <div key={group.key} className="space-y-1.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-muted px-1">
                          {group.label}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {members.map((u) => {
                            const isSelected = selectedUser?.nickname === u.nickname;
                            return (
                              <button
                                key={u.nickname}
                                type="button"
                                onClick={() => handleSelectQuickUser(u)}
                                className={`text-left p-2.5 rounded-xl border text-xs transition-all cursor-pointer flex items-center gap-2.5 ${
                                  isSelected
                                    ? "border-kobalt bg-kobalt-soft text-main font-semibold"
                                    : "border-line bg-surface hover:bg-sunken text-muted hover:text-main"
                                }`}
                              >
                                <span className={`size-7 rounded-lg grid place-items-center font-bold text-xs shrink-0 ${
                                  u.role === "super_admin"
                                    ? "bg-kobalt text-white dark:text-black"
                                    : u.role === "leader"
                                    ? "bg-kunyit text-white dark:text-black"
                                    : "bg-sunken text-main border border-line"
                                }`}>
                                  {u.nickname.slice(0, 1)}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="font-bold text-main truncate">{u.nickname}</div>
                                  <div className="text-[11px] text-muted truncate">{u.jobTitle}</div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {selectedUser && (
                  <div className="p-3 rounded-xl border border-kobalt/30 bg-kobalt-soft/50 text-xs flex items-center justify-between">
                    <div>
                      <div className="text-[11px] text-muted">Akun terpilih:</div>
                      <div className="font-extrabold text-main">
                        {selectedUser.fullName} ({selectedUser.jobTitle})
                      </div>
                    </div>
                    <span className="chip bg-surface text-kobalt border-kobalt/30">Terisi</span>
                  </div>
                )}
              </div>
            )}

            {/* Mode Tab 2 atau Form Fields */}
            <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
              <div>
                <label className="label" htmlFor="email-input">
                  Alamat Email Kantor
                </label>
                <input
                  id="email-input"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@mrbobkreatif.id"
                  className="input"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="label mb-0" htmlFor="password-input">
                    Kata Sandi
                  </label>
                  <span className="text-[11px] text-muted">Bawaan admin</span>
                </div>
                <div className="relative">
                  <input
                    id="password-input"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="input pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-main cursor-pointer"
                    aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSimulatedState(simulatedState === "loading" ? "normal" : "loading");
                    setTimeout(() => setSimulatedState("normal"), 2000);
                  }}
                  disabled={simulatedState === "loading"}
                  className="btn-primary w-full h-11 text-sm font-bold shadow-none"
                >
                  {simulatedState === "loading" ? "Memverifikasi Akun…" : "Masuk ke Dashboard Tim"}
                </button>
              </div>
            </form>

            {/* Bantuan Reset Kata Sandi */}
            <div className="p-3.5 rounded-xl border border-line bg-sunken/60 text-xs text-muted flex items-start gap-2.5">
              <Info className="size-4 text-kobalt shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <span className="font-semibold text-main">Lupa kata sandi?</span> Hubungi Bayu (SPV) secara langsung melalui WhatsApp internal. Sistem ini tidak menyediakan pemulihan kata sandi otomatis melalui email publik.
              </div>
            </div>

            {/* Tool Kontrol Status (Khusus Testing) */}
            <div className="pt-4 border-t border-line">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted mb-2">
                Uji Visual Kondisi Respons (Testing):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(["normal", "loading", "error", "nonaktif"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSimulatedState(st)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer capitalize ${
                      simulatedState === st
                        ? "border-kobalt bg-kobalt text-white dark:text-black"
                        : "border-line bg-surface text-muted hover:text-main"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
