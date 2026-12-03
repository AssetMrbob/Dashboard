import { redirect } from "next/navigation";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import "@/components/spv3/theme.css";
import { LeaderDashboard } from "@/components/spv3/leader-dashboard";
import { loadLeaderFixture, loadLeaderLiveDashboard } from "@/lib/leader-loader";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import { AlertCircle, Lock, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Dashboard Leader",
  robots: { index: false, follow: false },
};

/**
 * Rute Pratinjau Terisolasi: /preview-dashboard/leader-v3
 * - Mendukung pratinjau visual fixture (Sosmed & Marketing).
 * - Mendukung autentikasi aktual jika login sebagai Leader / Super Admin (Read-Only murni).
 * - Mencegah akses oleh role Member biasa demi integritas data dan hak akses.
 */
export default async function LeaderV3Page({
  searchParams,
}: {
  searchParams: Promise<{
    tema?: string;
    tim?: "sosmed" | "marketing";
    mode?: "fixture" | "live";
  }>;
}) {
  const sp = await searchParams;
  if (process.env.NODE_ENV === "production" && sp.mode === "fixture") notFound();
  const initialTheme = sp.tema === "gelap" ? "dark" : "light";
  const teamSlug = sp.tim === "marketing" ? "marketing" : "sosmed";
  const forceFixture = sp.mode === "fixture";

  let liveUser: Profile | null = null;
  let supabaseClient = null;

  // 1. Cek sesi login aktual jika tidak dipaksa mode fixture
  if (
    !forceFixture &&
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const supabase = await createClient();
      supabaseClient = supabase;
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single<Profile>();

        if (prof?.active) {
          liveUser = prof;
        }
      }
    } catch {
      // Tidak terhubung / tidak login, fallback ke fixture
    }
  }

  // 2. Proteksi Hak Akses untuk Akun Login
  if (liveUser) {
    // Jika login sebagai Member biasa, tolak akses ke Dashboard Leader
    if (liveUser.role === "member") {
      return (
        <div
          data-spv3={initialTheme}
          className="flex min-h-dvh flex-col items-center justify-center bg-[var(--s3-canvas)] p-4 text-[var(--s3-text)]"
        >
          <div className="s3-surface flex max-w-[500px] flex-col items-center gap-4 rounded-[20px] p-8 text-center shadow-lg border border-[var(--s3-border)]">
            <div className="grid size-14 place-items-center rounded-2xl bg-[var(--s3-bad-soft)] text-[var(--s3-bad)]">
              <Lock className="size-8" aria-hidden />
            </div>
            <div>
              <h2 className="text-[20px] font-bold">Akses Khusus Leader & Super Admin</h2>
              <p className="mt-2 text-[13px] leading-relaxed text-[var(--s3-muted)]">
                Anda sedang masuk sebagai <strong>{liveUser.nickname}</strong> dengan peran{" "}
                <span className="font-bold text-[var(--s3-bad)]">Member / Staff</span>. Halaman ini merupakan dashboard
                operasional khusus Leader Tim.
              </p>
            </div>
            <div className="flex gap-2.5 mt-2">
              <Button variant="primary" asChild>
                <Link href="/preview-dashboard/staff-v3">Buka Dashboard Staff</Link>
              </Button>
              {process.env.NODE_ENV !== "production" && <Button variant="secondary" asChild>
                <Link href="/preview-dashboard/leader-v3?mode=fixture">Buka Mode Fixture</Link>
              </Button>}
            </div>
          </div>
        </div>
      );
    }

    // Jika Leader atau Super Admin, coba muat data aktual read-only
    if (supabaseClient && sp.mode !== "fixture") {
      const liveResult = await loadLeaderLiveDashboard(supabaseClient, liveUser);

      if (liveResult.success) {
        return (
          <LeaderDashboard
            initialData={liveResult.data}
            initialTheme={initialTheme}
          />
        );
      }

      // Jika gagal memuat data aktual (misal: belum terdaftar di tim), tampilkan status diagnostik
      return (
        <div
          data-spv3={initialTheme}
          className="flex min-h-dvh flex-col items-center justify-center bg-[var(--s3-canvas)] p-4 text-[var(--s3-text)]"
        >
          <div className="s3-surface flex max-w-[500px] flex-col items-center gap-4 rounded-[20px] p-8 text-center shadow-lg border border-[var(--s3-border)]">
            <div className="grid size-14 place-items-center rounded-2xl bg-[var(--s3-warn-soft)] text-[var(--s3-warn)]">
              <AlertCircle className="size-8" aria-hidden />
            </div>
            <div>
              <h2 className="text-[20px] font-bold">Informasi Pemuatan Data Tim</h2>
              <p className="mt-2 text-[13px] leading-relaxed text-[var(--s3-muted)]">
                {liveResult.error}
              </p>
            </div>
            <div className="flex gap-2.5 mt-2">
              {process.env.NODE_ENV !== "production" && <Button variant="primary" asChild>
                <Link href={`/preview-dashboard/leader-v3?mode=fixture&tim=${teamSlug}`}>
                  Buka Data Contoh Fixture
                </Link>
              </Button>}
            </div>
          </div>
        </div>
      );
    }
  }

  // 3. Mode Fixture (Default jika tidak ada akun login atau dibuka publik)
  if (process.env.NODE_ENV === "production") redirect("/login");
  const fixtureData = loadLeaderFixture(teamSlug);

  return (
    <LeaderDashboard
      initialData={fixtureData}
      initialTheme={initialTheme}
    />
  );
}
