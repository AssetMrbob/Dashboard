"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Eye, Loader2, PencilLine } from "lucide-react";
import type { NaskahBersama } from "@/lib/naskah-bersama";

const BlockEditor = dynamic(() => import("@/components/block-editor"), {
  ssr: false,
  loading: () => <div className="h-60 animate-pulse rounded-xl bg-[var(--s3-nested)]" />,
});

export function SharedScript({ token, naskah }: { token: string; naskah: NaskahBersama }) {
  const edit = naskah.access === "edit";
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");
  const version = useRef(naskah.updated_at);
  const pending = useRef<unknown[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef(false);
  const locked = useRef(false);

  useEffect(() => { document.documentElement.dataset.spv3 = "light"; return () => { delete document.documentElement.dataset.spv3; }; }, []);

  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (saving.current || locked.current) return;
    while (pending.current) {
      const content = pending.current;
      pending.current = null;
      saving.current = true;
      setState("saving");
      const res = await fetch("/api/naskah-bersama", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, content, expected: version.current }) }).catch(() => null);
      saving.current = false;
      const out = res ? await res.json().catch(() => ({})) : {};
      if (!res || !res.ok) {
        pending.current = pending.current ?? content;
        if (res?.status === 409 || res?.status === 403) locked.current = true;
        setState("idle");
        setError(out.error || "Koneksi terputus. Perubahan belum tersimpan.");
        return;
      }
      version.current = out.updated_at;
      setError("");
      setState("saved");
    }
  }, [token]);

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") void flush(); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [flush]);

  function onChange(blocks: unknown[]) {
    pending.current = blocks;
    setState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, 1000);
  }

  return (
    <main data-spv3="light" className="min-h-dvh bg-[var(--s3-card)] px-5 py-10 text-[var(--s3-text)] sm:px-8">
      <div className="mx-auto w-full max-w-[740px]">
        <div className="mb-5 flex flex-wrap items-center gap-2 text-[12px] text-[var(--s3-muted)]">
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--s3-soft)] px-2.5 py-1 font-semibold text-[var(--s3-action-text)]">
            {edit ? <><PencilLine className="size-3.5" aria-hidden />Bisa edit</> : <><Eye className="size-3.5" aria-hidden />Hanya lihat</>}
          </span>
          <span>{naskah.script_kind === "ad" ? "Naskah iklan" : "Naskah konten"}{naskah.subtitle ? ` · ${naskah.subtitle}` : ""}</span>
          <span role="status" aria-live="polite" className="ml-auto inline-flex items-center gap-1">
            {state === "saving" && <><Loader2 className="size-3.5 animate-spin" aria-hidden />Menyimpan</>}
            {state === "saved" && <><Check className="size-3.5" aria-hidden />Tersimpan</>}
          </span>
        </div>
        <h1 className="text-[30px] font-bold leading-tight tracking-tight sm:text-[40px]">{naskah.title || "Tanpa judul"}</h1>
        {error && <p role="alert" className="mt-3 rounded-xl bg-[var(--s3-bad-soft)] px-3 py-2 text-[13px] text-[var(--s3-bad)]">{error}</p>}
        <div className="mt-6 -mx-3">
          <BlockEditor initial={naskah.content} editable={edit} onChange={edit ? onChange : undefined} userId="shared" allowUpload={false} useSpvTheme />
        </div>
      </div>
    </main>
  );
}
