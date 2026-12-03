"use client";
import { useActionState, useState } from "react";
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { login } from "./actions";

async function loginWithTransition(previous: { error: string }, formData: FormData) {
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    await new Promise<void>((resolve) => window.setTimeout(resolve, 760));
  }
  return login(previous, formData);
}

export function LoginForm() {
  const [state, action, pending] = useActionState(loginWithTransition, { error: "" });
  const [showPassword, setShowPassword] = useState(false);
  return (
    <form action={action} className="login-form" aria-busy={pending}>
      <div>
        <label className="login-label" htmlFor="email">Alamat email</label>
        <div className="login-field-wrap">
          <Mail className="login-field-icon" aria-hidden="true" />
          <input id="email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required placeholder="nama@email.com" className="login-field" aria-invalid={!!state.error} aria-describedby={state.error ? "login-error" : undefined} />
        </div>
      </div>
      <div>
        <label className="login-label" htmlFor="password">Password</label>
        <div className="login-field-wrap login-password">
          <LockKeyhole className="login-field-icon" aria-hidden="true" />
          <input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required placeholder="Masukkan password" className="login-field" aria-invalid={!!state.error} aria-describedby={state.error ? "login-error" : undefined} />
          <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "Sembunyikan password" : "Lihat password"} aria-pressed={showPassword} className="login-password-toggle">
            {showPassword ? <EyeOff className="size-[18px]" aria-hidden="true" /> : <Eye className="size-[18px]" aria-hidden="true" />}
          </button>
        </div>
      </div>
      {state.error && <p id="login-error" role="alert" className="login-error">{state.error}</p>}
      <button type="submit" disabled={pending} className="login-submit">
        {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
        {pending ? "Memproses…" : "Masuk"}
        {!pending && <ArrowRight className="size-4" aria-hidden="true" />}
      </button>
      {pending && <div className="login-transition" role="status" aria-live="polite"><span className="login-transition-mark" aria-hidden="true" /><strong>Memeriksa akun</strong><span>Menyiapkan dashboard…</span></div>}
    </form>
  );
}
