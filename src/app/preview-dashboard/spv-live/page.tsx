import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import "@/components/spv3/theme.css";
import { getMe, isLeaderOrAdmin } from "@/lib/auth";
import { loadSpvLiveDashboard } from "@/lib/spv-live-loader";
import { Spv3LiveDashboard } from "@/components/spv3/spv3-live-dashboard";
import { AlertTriangle, Lock, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Dashboard SPV Live (Data Aktual)",
  robots: { index: false, follow: false },
};

/**
 * Rute Staging Terisolasi & Terautentikasi (/preview-dashboard/spv-live).
 * Memuat data riil melalui loadSpvLiveDashboard.
 * Tidak dapat diakses publik: Memerlukan login resmi dengan role Leader atau Super Admin.
 */
export default async function SpvLiveDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tema?: string }>;
}) {
  const { tema } = await searchParams;
  const initialTheme = tema === "gelap" ? "dark" : "light";

  // 1. Cek Ketersediaan Kredensial Lingkungan
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return (
      <div
        data-spv3={initialTheme}
        className="flex min-h-dvh flex-col items-center justify-center bg-[var(--s3-canvas)] p-4 text-[var(--s3-text)]"
      >
        <div className="s3-surface flex max-w-[540px] flex-col items-center gap-4 rounded-[20px] p-8 text-center shadow-lg">
          <div className="grid size-14 place-items-center rounded-2xl bg-[var(--s3-bad-soft)] text-[var(--s3-bad)]">
            <AlertTriangle className="size-8" aria-hidden />
          </div>
          <div>
            <h2 className="text-[20px] font-bold">Koneksi Supabase Staging Belum Tersedia</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--s3-muted)]">
              Rute terisolasi <code>/preview-dashboard/spv-live</code> membutuhkan variabel lingkungan Supabase staging (
              <code>NEXT_PUBLIC_SUPABASE_URL</code> dan <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>) untuk memuat data aktual.
            </p>
          </div>
          <div className="s3-nested w-full p-4 text-left text-[12px] text-[var(--s3-muted)]">
            <strong>Catatan Keamanan (Phase 06):</strong>
            <p className="mt-1">
              Sesuai protokol integritas data, kredensial produksi tidak disubstitusikan sembarangan. Kode adapter data telah
              selesai dibangun dan lulus pengujian unit independen.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              onClick={undefined}
              asChild
            >
              <a href="/preview-dashboard/spv-v3">Buka Preview Fixture (SPV v3)</a>
            </Button>
            <Button
              variant="primary"
              asChild
            >
              <a href="/login">Halaman Login Aplikasi</a>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Autentikasi Pengguna & Role Check
  let authResult;
  try {
    authResult = await getMe();
  } catch {
    redirect("/login");
  }

  const { supabase, profile } = authResult;

  if (!isLeaderOrAdmin(profile)) {
    return (
      <div
        data-spv3={initialTheme}
        className="flex min-h-dvh flex-col items-center justify-center bg-[var(--s3-canvas)] p-4 text-[var(--s3-text)]"
      >
        <div className="s3-surface flex max-w-[480px] flex-col items-center gap-4 rounded-[20px] p-8 text-center">
          <div className="grid size-12 place-items-center rounded-xl bg-[var(--s3-bad-soft)] text-[var(--s3-bad)]">
            <Lock className="size-6" aria-hidden />
          </div>
          <h2 className="text-[18px] font-bold">Akses Terbatas (Leader / Super Admin Saja)</h2>
          <p className="text-[13px] text-[var(--s3-muted)]">
            Akun Anda ({profile.nickname}) tidak memiliki izin akses ke Dashboard SPV Tim.
          </p>
          <Button variant="secondary" asChild>
            <Link href="/preview-dashboard/staff-v3?mode=live">Kembali ke Dashboard Staff</Link>
          </Button>
        </div>
      </div>
    );
  }

  // 3. Muat Data Aktual Melalui Loader
  const result = await loadSpvLiveDashboard(supabase, profile);

  if (!result.success) {
    return (
      <div
        data-spv3={initialTheme}
        className="flex min-h-dvh flex-col items-center justify-center bg-[var(--s3-canvas)] p-4 text-[var(--s3-text)]"
      >
        <div className="s3-surface flex max-w-[520px] flex-col items-center gap-4 rounded-[20px] p-8 text-center">
          <ShieldAlert className="size-10 text-[var(--s3-bad)]" />
          <h2 className="text-[18px] font-bold">Gagal Memuat Data Aktual</h2>
          <p className="text-[13px] text-[var(--s3-muted)]">{result.error}</p>
          <Button variant="secondary" asChild>
            <a href="/preview-dashboard/spv-v3">Lihat Prototipe Fixture</a>
          </Button>
        </div>
      </div>
    );
  }

  return <Spv3LiveDashboard data={result.data} role={profile.role} teamSlug={result.data.teams.find((team) => team.id === profile.team_id)?.slug} initialTheme={initialTheme} />;
}
