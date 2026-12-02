"use client";

import { Progress } from "@/components/ui/progress";
import { Hint } from "@/components/ui/tooltip";

/** Bar progres + tooltip "a dari b (x%)". Hanya dipakai bila penyebutnya jelas. */
export function Meter({ value, total, label, tone, className }: { value: number; total: number; label: string; tone?: "brand" | "warn" | "bad"; className?: string }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <Hint label={<span><strong>{label}</strong><span className="block">{value} dari {total} · {pct}%</span></span>}>
      <span tabIndex={0} className="s3-focus block rounded-full py-1" aria-label={`${label}: ${value} dari ${total}, ${pct}%`}>
        <Progress value={pct} tone={tone} className={className} />
      </span>
    </Hint>
  );
}

/** Bar persen (mis. disiplin) dengan penjelasan penyebut di tooltip. */
export function PercentMeter({ pct, label, detail, className }: { pct: number; label: string; detail: string; className?: string }) {
  return (
    <Hint label={<span><strong>{label} {pct}%</strong><span className="block">{detail}</span></span>}>
      <span tabIndex={0} className="s3-focus block rounded-full py-1" aria-label={`${label} ${pct}%. ${detail}`}>
        <Progress value={pct} className={className} />
      </span>
    </Hint>
  );
}
