import { LoginForm } from "./login-form";
import { quickLoginUsers } from "@/lib/quick-login";
import { QuickLoginPicker } from "@/components/quick-login-picker";
import { QuickLoginBanner } from "@/components/quick-login-banner";
import { GraduationCap } from "lucide-react";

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
    <main className="flex min-h-dvh flex-col bg-white text-[#172126] dark:bg-[#121416] dark:text-[#F1F3F5]">
      {quick && <QuickLoginBanner className="fixed top-0 inset-x-0 z-50" />}
      <div className="flex flex-1 items-center justify-center px-6 py-12 sm:py-16">
        <section className="w-full max-w-[380px]" aria-labelledby="login-heading">
          <div className="mb-9 flex items-center gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#0C819D] text-white dark:bg-[#35B9DA] dark:text-[#10242B]">
              <GraduationCap className="size-6" strokeWidth={1.8} aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight">Creative Dashboard</p>
              <p className="mt-0.5 text-xs text-[#617078] dark:text-[#A6B0B7]">Mr.BOB Kampung Inggris</p>
            </div>
          </div>
          <div className="mb-7">
            <h1 id="login-heading" className="text-[30px] font-bold leading-tight tracking-[-0.035em]">Masuk</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#617078] dark:text-[#A6B0B7]">Masuk ke workspace Creative Marketing.</p>
          </div>
          {sp.nonaktif && (
            <div role="alert" className="mb-5 rounded-lg border border-merah/20 bg-merah-soft p-3 text-sm text-merah">
              Akun dinonaktifkan. Hubungi SPV untuk mengaktifkannya kembali.
            </div>
          )}
          {quick && (
            <div className="mb-6 space-y-3 rounded-xl border border-line bg-sunken p-4">
              <p className="text-xs font-semibold text-muted">Mode Pengujian · Login Cepat</p>
              <QuickLoginPicker users={quickUsers} mode="login" />
            </div>
          )}
          <LoginForm />
          <p className="mt-6 text-center text-xs leading-relaxed text-[#617078] dark:text-[#A6B0B7]">
            Lupa kata sandi? Hubungi SPV untuk reset akun.
          </p>
        </section>
      </div>
      <footer className="px-6 pb-6 text-center text-[11px] text-[#617078] dark:text-[#A6B0B7]">Workspace internal tim Creative Marketing</footer>
    </main>
  );
}
