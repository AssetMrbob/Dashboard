import Link from "next/link";
import type { Jaringan } from "@/lib/performa";

export type SosmedBagian = "performa" | "kompetitor" | "komentar" | "dm";

const bagian: { id: SosmedBagian; label: string }[] = [
  { id: "performa", label: "Performa" },
  { id: "kompetitor", label: "Kompetitor" },
  { id: "komentar", label: "Komentar" },
  { id: "dm", label: "DM" },
];

export function SosmedTabs({ platform, aktif }: { platform: Jaringan; aktif: SosmedBagian }) {
  const dasar = `/performa/${platform}`;
  return (
    <nav aria-label={`Bagian ${platform === "instagram" ? "Instagram" : "TikTok"}`} className="flex flex-wrap gap-2">
      {bagian.map(({ id, label }) => (
        <Link
          key={id}
          href={id === "performa" ? dasar : `${dasar}/${id}`}
          aria-current={aktif === id ? "page" : undefined}
          className={`tap rounded-xl border px-4 py-2 text-sm font-bold ${aktif === id ? "border-kobalt bg-kobalt-soft text-kobalt" : "border-control bg-surface text-main hover:border-kobalt"}`}
        >
          {label}
        </Link>
      ))}
      <span aria-disabled="true" title="Menunggu akses insight dari langganan Claude" className="rounded-xl border border-dashed border-control bg-sunken px-4 py-2 text-sm font-bold text-muted opacity-70">
        Explore Insights · segera hadir
      </span>
    </nav>
  );
}
