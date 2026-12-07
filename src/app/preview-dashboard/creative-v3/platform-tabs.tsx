import Link from "next/link";

export type CreativePlatform = "meta" | "google" | "tiktok";

const TABS: { id: CreativePlatform; label: string; sumber: string }[] = [
  { id: "meta", label: "Meta", sumber: "CSV" },
  { id: "google", label: "Google Ads", sumber: "Otomatis" },
  { id: "tiktok", label: "TikTok Ads", sumber: "Otomatis" },
];

export function parsePlatform(v: string | undefined): CreativePlatform {
  return v === "google" || v === "tiktok" ? v : "meta";
}

export function PlatformTabs({ active, basePath = "/performa/creative" }: { active: CreativePlatform; basePath?: string }) {
  return (
    <nav aria-label="Platform iklan" className="flex gap-1 overflow-x-auto border-b border-line">
      {TABS.map((t) => (
        <Link
          key={t.id}
          href={t.id === "meta" ? basePath : `${basePath}?platform=${t.id}`}
          aria-current={t.id === active ? "page" : undefined}
          className={
            "tap -mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-bold " +
            (t.id === active ? "border-kobalt text-main" : "border-transparent text-muted hover:text-main")
          }
        >
          {t.label}
          <span className="rounded-full bg-surface-sunken px-2 py-0.5 text-[10px] font-bold text-muted">{t.sumber}</span>
        </Link>
      ))}
    </nav>
  );
}
