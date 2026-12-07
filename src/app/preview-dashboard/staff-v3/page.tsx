import { redirect } from "next/navigation";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import "@/components/spv3/theme.css";
import { StaffDashboard } from "@/components/spv3/staff-dashboard";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { loadStaffFixture, loadStaffLiveDashboard } from "@/lib/staff-loader";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import { AlertCircle, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: { absolute: "Creative Dashboard" },
  robots: { index: false, follow: false },
};

/**
 * Rute Pratinjau Terisolasi: /preview-dashboard/staff-v3
 * - Ruang kerja produktivitas personal staf/anggota tim.
 * - Mendukung simulasi fixture untuk berbagai peran pekerjaan (Creator, Editor, Desainer, Marketing).
 * - Menampilkan data aktual read-only jika login sebagai Member.
 * - Mencegah impersonasi data pribadi oleh Super Admin / Leader demi kepatuhan privasi.
 */
export default async function StaffV3Page({
  searchParams,
}: {
  searchParams: Promise<{
    tema?: string;
    u?: string;
    mode?: "fixture" | "live" | "operasional";
  }>;
}) {
  const sp = await searchParams;
  if (process.env.NODE_ENV === "production" && sp.mode === "fixture") notFound();
  const initialTheme = sp.tema === "gelap" ? "dark" : "light";
  const fixtureMemberId = sp.u || "m-a";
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

  // 2. Proteksi Impersonasi: Super Admin / Leader tidak boleh mengakses data pribadi staf di rute live
  if (liveUser) {
    if (liveUser.role === "super_admin" || liveUser.role === "leader") {
      if (sp.mode !== "fixture") {
        return (
          <div
            data-spv3={initialTheme}
            className="flex min-h-dvh flex-col items-center justify-center bg-[var(--s3-canvas)] p-4 text-[var(--s3-text)]"
          >
            <div className="s3-surface flex max-w-[520px] flex-col items-center gap-4 rounded-[20px] p-8 text-center shadow-lg border border-[var(--s3-border)]">
              <div className="grid size-14 place-items-center rounded-2xl bg-[var(--s3-soft)] text-[var(--s3-action-text)]">
                <ShieldCheck className="size-8" aria-hidden />
              </div>
              <div>
                <h2 className="text-[20px] font-bold">Pemberitahuan Hak Akses Staf</h2>
                <p className="mt-2 text-[13px] leading-relaxed text-[var(--s3-muted)]">
                  Anda sedang masuk sebagai <strong>{liveUser.nickname}</strong> dengan peran{" "}
                  <strong>{liveUser.role === "super_admin" ? "Super Admin" : "Leader"}</strong>. Sesuai protokol
                  keamanan Phase 08, akun pimpinan tidak diperkenankan mengimpersonasi data pribadi staf secara diam-diam.
                </p>
                <p className="mt-2 text-[12px] text-[var(--s3-muted)]">
                  Untuk mengevaluasi antarmuka ruang kerja staf, silakan buka mode pratinjau fixture yang terisolasi.
                </p>
              </div>
              <div className="flex gap-2.5 mt-2">
                {process.env.NODE_ENV !== "production" && <Button variant="primary" asChild>
                  <Link href={`/preview-dashboard/staff-v3?mode=fixture&u=${fixtureMemberId}`}>
                    Buka Mode Fixture Staf
                  </Link>
                </Button>}
                <Button variant="secondary" asChild>
                  <Link href="/preview-dashboard/leader-v3">Kembali ke Dashboard Leader</Link>
                </Button>
              </div>
            </div>
          </div>
        );
      }
    } else if (liveUser.role === "member" && supabaseClient && sp.mode !== "fixture") {
      // Member mengakses data riil pribadinya secara read-only
      const liveResult = await loadStaffLiveDashboard(supabaseClient, liveUser);

      if (liveResult.success) {
        return (
          <StaffDashboard
            initialData={liveResult.data}
            operational={todoOperationalEnabled(process.env.NODE_ENV,sp.mode)}
            initialTheme={initialTheme}
          />
        );
      }

      // Tampilkan error jika data gagal dimuat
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
              <h2 className="text-[20px] font-bold">Informasi Pemuatan Data Staf</h2>
              <p className="mt-2 text-[13px] leading-relaxed text-[var(--s3-muted)]">
                {liveResult.error}
              </p>
            </div>
            <div className="flex gap-2.5 mt-2">
              {process.env.NODE_ENV !== "production" && <Button variant="primary" asChild>
                <Link href={`/preview-dashboard/staff-v3?mode=fixture&u=${fixtureMemberId}`}>
                  Buka Data Contoh Fixture
                </Link>
              </Button>}
            </div>
          </div>
        </div>
      );
    }
  }

  // 3. Mode Fixture (Default jika tidak ada akun login atau dibuka via ?mode=fixture)
  if (process.env.NODE_ENV === "production") redirect("/login");
  const fixtureData = loadStaffFixture(fixtureMemberId);

  return (
    <StaffDashboard
      initialData={fixtureData}
      initialTheme={initialTheme}
    />
  );
}
