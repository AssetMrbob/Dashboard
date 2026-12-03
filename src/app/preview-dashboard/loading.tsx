"use client";

import * as React from "react";
import "@/components/spv3/theme.css";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/**
 * Route-loading skeleton. The V3 colour tokens only exist under `[data-spv3]`,
 * which AppShell sets after the page mounts. The skeleton therefore carries its
 * own `data-spv3-boot` marker: theme.css resolves it from the `dark` class that
 * next-themes puts on <html> before first paint, so the server-rendered HTML is
 * already in the right theme (no light flash on dark reload/navigation).
 * `?tema=` still wins when present.
 */
export default function Loading() {
  useIsomorphicLayoutEffect(() => {
    const root = document.documentElement;
    const requested = new URLSearchParams(window.location.search).get("tema");
    const dark = requested === "gelap" ? true : requested === "terang" ? false : root.classList.contains("dark") || root.dataset.spv3 === "dark";
    root.dataset.spv3 = dark ? "dark" : "light";
  }, []);

  return (
    <main
      data-spv3-boot=""
      role="status"
      aria-busy="true"
      aria-label="Memuat dashboard"
      className="min-h-dvh bg-[var(--s3-canvas)] p-5 text-[var(--s3-text)]"
    >
      <div className="mx-auto max-w-[1280px] animate-pulse space-y-4 motion-reduce:animate-none">
        <div className="h-8 w-48 rounded-lg bg-[var(--s3-nested)]" />
        <div className="h-28 rounded-2xl border border-[var(--s3-border)] bg-[var(--s3-card)]" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-24 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)]" />
          ))}
        </div>
        <div className="h-56 rounded-2xl border border-[var(--s3-border)] bg-[var(--s3-card)]" />
        <p className="text-center text-xs text-[var(--s3-muted)]">Memuat dashboard…</p>
      </div>
    </main>
  );
}
