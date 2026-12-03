"use client";
import { useActionState, useState } from "react";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { login } from "./actions";

const field = "w-full h-12 rounded-lg border border-[#D6DEE2] bg-white px-3.5 text-[15px] text-[#172126] placeholder:text-[#849098] outline-none transition-colors focus:border-[#0C819D] focus:ring-2 focus:ring-[#0C819D]/15 dark:border-[#394147] dark:bg-[#1D2024] dark:text-[#F1F3F5] dark:placeholder:text-[#89949B] dark:focus:border-[#35B9DA] dark:focus:ring-[#35B9DA]/20";
const label = "mb-2 block text-sm font-medium text-[#26343B] dark:text-[#D8DFE3]";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, { error: "" });
  const [showPassword, setShowPassword] = useState(false);
  return (
    <form action={action} className="space-y-5" aria-busy={pending}>
      <div>
        <label className={label} htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required placeholder="nama@email.com" className={field} aria-invalid={!!state.error} aria-describedby={state.error ? "login-error" : undefined} />
      </div>
      <div>
        <label className={label} htmlFor="password">Password</label>
        <div className="relative">
          <input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required placeholder="Masukkan password" className={field + " pr-14"} aria-invalid={!!state.error} aria-describedby={state.error ? "login-error" : undefined} />
          <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "Sembunyikan password" : "Lihat password"} aria-pressed={showPassword} className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-lg text-[#617078] hover:text-[#172126] dark:text-[#A6B0B7] dark:hover:text-white">
            {showPassword ? <EyeOff className="size-[18px]" aria-hidden="true" /> : <Eye className="size-[18px]" aria-hidden="true" />}
          </button>
        </div>
      </div>
      {state.error && <p id="login-error" role="alert" className="rounded-lg border border-merah/20 bg-merah-soft px-3 py-2.5 text-sm text-merah">{state.error}</p>}
      <button type="submit" disabled={pending} className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0C819D] text-sm font-semibold text-white transition-colors hover:bg-[#086D86] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#35B9DA] dark:text-[#10242B] dark:hover:bg-[#64CBE4]">
        {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
        {pending ? "Memproses…" : "Masuk"}
      </button>
    </form>
  );
}
