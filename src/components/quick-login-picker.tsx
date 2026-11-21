"use client";
import { useId, useState, useTransition } from "react";
import clsx from "clsx";
import { Avatar } from "@/components/avatar";
import { QUICK_GROUPS, type QuickUser } from "@/lib/quick-login-users";
import { quickLogin, switchUser } from "@/app/login/quick-actions";

/**
 * Kartu akun (LOGIN CEPAT, MODE UJI). Dipakai di halaman login (mode "login")
 * dan di dialog Ganti pengguna (mode "switch"). Tidak memegang password apa pun:
 * klik hanya mengirim nickname ke server action, yang memeriksa semuanya lagi.
 */
export function QuickLoginPicker({ users, mode, currentNickname }: {
  users: QuickUser[];
  mode: "login" | "switch";
  currentNickname?: string;
}) {
  const [pending, start] = useTransition();
  const [chosen, setChosen] = useState<string | null>(null);
  const [error, setError] = useState("");
  const errId = useId();

  function pick(nickname: string) {
    if (pending) return;
    setError("");
    setChosen(nickname);
    start(async () => {
      try {
        const r = await (mode === "login" ? quickLogin(nickname) : switchUser(nickname));
        // Berhasil = server mengalihkan halaman (redirect); yang kembali ke sini hanya galat.
        if (r?.error) { setError(r.error); setChosen(null); }
      } catch (e) {
        // Redirect Next.js dilempar sebagai galat khusus: jangan ditelan.
        if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) throw e;
        setError("Koneksi gagal. Coba lagi."); setChosen(null);
      }
    });
  }

  return (
    <div className="space-y-4">
      {QUICK_GROUPS.map((g) => {
        const list = users.filter(g.match);
        if (!list.length) return null;
        return (
          <section key={g.key} aria-label={g.label}>
            <h3 className="text-xs font-semibold text-muted mb-1.5">{g.label}</h3>
            <ul className="grid grid-cols-2 gap-2">
              {list.map((x) => {
                const current = x.nickname === currentNickname;
                return (
                  <li key={x.nickname}>
                    <button
                      type="button"
                      onClick={() => pick(x.nickname)}
                      disabled={pending || current}
                      aria-current={current ? "true" : undefined}
                      aria-describedby={error ? errId : undefined}
                      className={clsx(
                        "w-full min-h-11 flex items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer disabled:cursor-default",
                        current ? "border-kobalt bg-kobalt-soft" : "border-line bg-surface hover:bg-sunken disabled:opacity-60",
                        pending && chosen === x.nickname && "opacity-100 border-kobalt",
                      )}
                    >
                      <Avatar name={x.nickname} url={null} size={32} />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-bold truncate">{x.nickname}</span>
                        <span className="block text-[11px] text-muted truncate">
                          {current ? "Sedang dipakai" : pending && chosen === x.nickname ? "Masuk…" : x.jobTitle}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <p id={errId} role="status" aria-live="polite" className={clsx("text-sm", error ? "text-merah" : "sr-only")}>
        {error || (pending ? "Memproses…" : "")}
      </p>
    </div>
  );
}
