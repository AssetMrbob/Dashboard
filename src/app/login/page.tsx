import { LoginForm } from "./login-form";
import { quickLoginUsers } from "@/lib/quick-login";
import { QuickLoginPicker } from "@/components/quick-login-picker";
import { QuickLoginBanner } from "@/components/quick-login-banner";

export const metadata = { title: "Masuk" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ nonaktif?: string }> }) {
  const sp = await searchParams;
  // LOGIN CEPAT (MODE UJI): diputuskan di server. Ke klien hanya dikirim daftar tampilan akun, tidak pernah password/env.
  const quickUsers = quickLoginUsers();
  const quick = quickUsers.length > 0;
  return (
    <div className="min-h-dvh grid place-items-center px-4 py-10 bg-app">
      {quick && <QuickLoginBanner className="fixed top-0 inset-x-0 z-50" />}
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="text-lg font-semibold tracking-tight">Creative<span className="text-muted font-normal ml-1">Dashboard</span></div>
          <p className="text-sm text-muted mt-1">{quick ? "Pilih akun untuk mencoba" : "Masuk dengan akun dari Bayu"}</p>
        </div>
        <div className="card p-6">
          {sp.nonaktif && <p className="mb-4 text-sm text-merah">Akun Anda nonaktif. Hubungi Bayu.</p>}
          {quick ? (
            <>
              <h2 className="text-sm font-bold mb-3">Login cepat (mode uji)</h2>
              <QuickLoginPicker users={quickUsers} mode="login" />
              <details className="mt-5 border-t border-line pt-4">
                <summary className="text-sm font-medium text-muted cursor-pointer min-h-11 flex items-center">Masuk dengan email</summary>
                <div className="pt-3"><LoginForm /></div>
              </details>
            </>
          ) : (
            <LoginForm />
          )}
        </div>
        <p className="text-xs text-muted text-center mt-6">Lupa password? Minta Bayu untuk reset.</p>
      </div>
    </div>
  );
}
