import { ArrowDownRight, ArrowUpRight, Minus, Sparkles } from "lucide-react";
import type { SocialPulse } from "@/lib/social-pulse";

export function PrimaryInsight({ pulse }: { pulse: SocialPulse }) {
  const Icon = pulse.tone === "up" ? ArrowUpRight : pulse.tone === "down" ? ArrowDownRight : pulse.tone === "flat" ? Minus : Sparkles;
  const tone = pulse.tone === "up" ? "text-hijau bg-hijau-soft" : pulse.tone === "down" ? "text-merah bg-merah-soft" : "text-kobalt bg-kobalt-soft";
  return (
    <section aria-label="Insight utama periode" className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-start gap-3.5">
        <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-lg ${tone}`}><Icon className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-extrabold uppercase tracking-[.12em] text-muted">Insight utama · otomatis</p>
          <h2 className="mt-1 text-lg font-extrabold leading-snug tracking-tight text-main">{pulse.headline}</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{pulse.reason}</p>
          <p className="mt-2 text-xs leading-relaxed text-main"><strong>Langkah berikutnya:</strong> {pulse.action}</p>
          <p className="mt-2 text-[11px] tabular-nums text-muted">{pulse.evidence} · dugaan, bukan sebab yang sudah terbukti</p>
        </div>
      </div>
    </section>
  );
}
