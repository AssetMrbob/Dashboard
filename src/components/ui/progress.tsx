"use client";

import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { EASE } from "@/components/spv3/motion";

/** Progress shadcn/ui: bergerak halus ke nilai akhir sekali saat muncul. */
export function Progress({ value, className, tone = "brand", ...props }: React.ComponentProps<typeof ProgressPrimitive.Root> & { value: number; tone?: "brand" | "warn" | "bad" }) {
  const reduce = useReducedMotion();
  const v = Math.max(0, Math.min(100, value));
  const color = tone === "warn" ? "var(--s3-warn-fill)" : tone === "bad" ? "var(--s3-bad)" : "var(--s3-brand)";
  return (
    <ProgressPrimitive.Root value={v} className={cn("relative h-2 w-full overflow-hidden rounded-full bg-[var(--s3-track)]", className)} {...props}>
      <ProgressPrimitive.Indicator asChild>
        <motion.div
          className="h-full rounded-full"
          style={{ background: color }}
          initial={{ width: reduce ? `${v}%` : "0%" }}
          animate={{ width: `${v}%` }}
          transition={{ duration: reduce ? 0 : 0.8, ease: EASE }}
        />
      </ProgressPrimitive.Indicator>
    </ProgressPrimitive.Root>
  );
}
