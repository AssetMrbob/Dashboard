import clsx from "clsx";

/** Banner tipis penanda MODE UJI. Hanya dirender bila quickLoginEnabled() (diputuskan di server). Kontras token kunyit >= 4,5:1. */
export function QuickLoginBanner({ className }: { className?: string }) {
  return (
    <div role="status" className={clsx("h-7 flex items-center justify-center px-3 text-[11px] sm:text-xs font-semibold border-b border-kunyit/40 bg-kunyit-soft text-kunyit-text", className)}>
      <span className="truncate">
        MODE UJI<span className="hidden sm:inline"> · login cepat aktif</span> · jangan dipakai untuk data asli
      </span>
    </div>
  );
}
