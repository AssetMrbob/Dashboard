import { LoginForm } from "./login-form";

export const metadata = { title: "Masuk" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ nonaktif?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="min-h-dvh grid place-items-center px-4 bg-app">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="text-lg font-semibold tracking-tight">Creative<span className="text-muted font-normal ml-1">Dashboard</span></div>
          <p className="text-sm text-muted mt-1">Masuk dengan akun dari Bayu</p>
        </div>
        <div className="card p-6">
          {sp.nonaktif && <p className="mb-4 text-sm text-merah">Akun Anda nonaktif. Hubungi Bayu.</p>}
          <LoginForm />
        </div>
        <p className="text-xs text-muted text-center mt-6">Lupa password? Minta Bayu untuk reset.</p>
      </div>
    </div>
  );
}
