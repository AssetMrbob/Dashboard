import { LoginForm } from "./login-form";
import { quickLoginUsers } from "@/lib/quick-login";
import { QuickLoginPicker } from "@/components/quick-login-picker";
import { QuickLoginBanner } from "@/components/quick-login-banner";
import { BrandLogo } from "@/components/brand-logo";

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
          <div className="mb-8 flex items-center gap-3.5">
            <BrandLogo className="size-16 sm:size-20" />
            <div>
              <p className="text-[16px] font-semibold tracking-tight">Creative Dashboard</p>
              <p className="mt-0.5 text-xs text-[#617078] dark:text-[#A6B0B7]">Creative Marketing</p>
            </div>
          </div>
          <div className="mb-7">
            <h1 id="login-heading" className="text-[30px] font-bold leading-tight tracking-[-0.035em]">Masuk</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#617078] dark:text-[#A6B0B7]">Gunakan akun internal tim.</p>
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
    </main>
  );
}
