"use client";

import * as React from "react";
import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { cn } from "@/lib/utils";

export function Avatar({ name, src, size = 38, className }: { name: string; src?: string | null; size?: number; className?: string }) {
  const initial = name.replace(/^Anggota\s+/, "").slice(0, 2).toUpperCase();
  return (
    <AvatarPrimitive.Root className={cn("inline-flex shrink-0 overflow-hidden rounded-full", className)} style={{ width: size, height: size }}>
      {src ? <AvatarPrimitive.Image src={src} alt="" className="size-full object-cover" /> : null}
      <AvatarPrimitive.Fallback
        className="grid size-full place-items-center bg-[var(--s3-action)] font-bold text-[var(--s3-on-action)]"
        style={{ fontSize: Math.round(size * 0.36) }}
      >
        {initial}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}
