import { LoginForm } from "./login-form";
import { quickLoginUsers } from "@/lib/quick-login";
import { QuickLoginPicker } from "@/components/quick-login-picker";
import { QuickLoginBanner } from "@/components/quick-login-banner";
import "./login.css";

export const metadata = { title: "Masuk • Creative Marketing" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ nonaktif?: string }>;
}) {
  const sp = await searchParams;
  const quickUsers = quickLoginUsers();
  const quick = quickUsers.length > 0;

  return (
    <main className={`login-page${quick ? " login-page--quick" : ""}`}>
      {quick && <QuickLoginBanner className="fixed top-0 inset-x-0 z-50" />}
      <section className="login-panel" aria-labelledby="login-heading">
          <div className="login-intro">
            <h1 id="login-heading">Masuk</h1>
            <p>Masuk ke dashboard Creative Marketing.</p>
          </div>
          {sp.nonaktif && (
            <div role="alert" className="login-error mb-5">
              Akun dinonaktifkan. Hubungi SPV untuk mengaktifkannya kembali.
            </div>
          )}
          {quick && (
            <div className="login-quick">
              <h2>Mode Pengujian · Login Cepat</h2>
              <QuickLoginPicker users={quickUsers} mode="login" />
            </div>
          )}
          <LoginForm />
          <p className="login-help">Lupa kata sandi? Hubungi SPV untuk reset akun.</p>
      </section>
    </main>
  );
}
