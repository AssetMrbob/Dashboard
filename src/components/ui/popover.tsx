"use client";

import * as React from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";
import "./phone-overlays.css";

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;

export function PopoverContent({ className, align = "start", sideOffset = 6, ...props }: React.ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        collisionPadding={12}
        className={cn(
          "s3-glass-overlay z-[60] rounded-[14px] border border-[var(--s3-border)] bg-[var(--s3-card)] p-2 text-[var(--s3-text)] shadow-[0_18px_40px_-16px_rgb(0_0_0/0.35)] outline-none font-sans",
          className
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}
