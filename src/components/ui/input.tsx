import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.ComponentProps<"input">;

export function Input({ className, type = "text", ...props }: InputProps) {
  const recessed = !["checkbox", "radio", "range", "file", "color"].includes(type);
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "s3-focus flex h-10 w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3.5 py-2 text-[13px] font-medium text-[var(--s3-text)] placeholder:text-[var(--s3-muted)] transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        recessed && "s3-control",
        className
      )}
      {...props}
    />
  );
}
