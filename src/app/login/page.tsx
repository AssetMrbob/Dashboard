import { LoginForm } from "./login-form";
import { quickLoginUsers } from "@/lib/quick-login";
import { QuickLoginPicker } from "@/components/quick-login-picker";
import { QuickLoginBanner } from "@/components/quick-login-banner";
import { GraduationCap, ShieldCheck } from "lucide-react";

export const metadata = { title: "Masuk • Creative Dashboard" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ nonaktif?: string }>;
}) {
  const sp = await searchParams;
  const quickUsers = quickLoginUsers();
  const quick = quickUsers.length > 0;

  return (
    <div className="min-h-dvh flex flex-col justify-center items-center px-4 py-12 bg-app relative overflow-hidden">
      {/* Latar Belakang Aksen Glow Lembut */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-kobalt/10 rounded-full blur-3xl pointer-events-none" />

      {quick && <QuickLoginBanner className="fixed top-0 inset-x-0 z-50" />}

      <div className="w-full max-w-md relative z-10">
        <div className="mb-8 text-center space-y-2">
          <div className="size-14 rounded-2xl bg-kobalt text-white dark:text-black grid place-items-center mx-auto shadow-lg shadow-kobalt/20">
            <GraduationCap className="size-7" strokeWidth={2.2} />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-main pt-2">
            Creative Dashboard
          </h1>
          <p className="text-xs text-muted font-medium">
            Mr. Bob Kampung Inggris • Workspace Internal Tim
          </p>
        </div>

        <div className="card p-6 sm:p-8 shadow-md border-[color-mix(in_srgb,var(--border)_80%,transparent)] backdrop-blur-sm bg-surface/95 space-y-5">
          {sp.nonaktif && (
            <div className="p-3.5 rounded-xl bg-merah-soft text-merah border border-merah/20 text-xs font-semibold text-center">
              Akun Anda telah dinonaktifkan. Hubungi Bayu untuk mengaktifkan kembali.
            </div>
          )}

          {quick ? (
            <>
              <div className="border-b border-line pb-3">
                <div className="text-xs font-bold uppercase tracking-wider text-muted">Mode Pengujian</div>
                <div className="text-sm font-black text-main mt-0.5">Pilih Akun Login Cepat</div>
              </div>

              <QuickLoginPicker users={quickUsers} mode="login" />

              <details className="border-t border-line pt-4 group">
                <summary className="text-xs font-bold text-muted hover:text-main cursor-pointer flex items-center justify-between py-1 transition-colors">
                  <span>Atau masuk manual dengan email & password</span>
                  <span className="text-kobalt font-extrabold group-open:rotate-180 transition-transform">↓</span>
                </summary>
                <div className="pt-4">
                  <LoginForm />
                </div>
              </details>
            </>
          ) : (
            <LoginForm />
          )}
        </div>

        <div className="flex items-center justify-center gap-1.5 text-xs text-muted text-center mt-6">
          <ShieldCheck className="size-3.5 text-kobalt" />
          <span>Lupa kata sandi? Hubungi Bayu untuk melakukan reset akun.</span>
        </div>
      </div>
    </div>
  );
}
