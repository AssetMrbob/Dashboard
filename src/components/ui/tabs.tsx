"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

export const Tabs = TabsPrimitive.Root;

export function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn("inline-flex max-w-full gap-1 overflow-x-auto rounded-[14px] bg-[var(--s3-nested)] p-1", className)}
      {...props}
    />
  );
}
export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "s3-focus h-10 shrink-0 rounded-[10px] px-4 text-[13px] font-semibold text-[var(--s3-muted)] transition-colors duration-150 cursor-pointer",
        "hover:text-[var(--s3-text)] data-[state=active]:bg-[var(--s3-card)] data-[state=active]:text-[var(--s3-action-text)] data-[state=active]:shadow-[var(--s3-shadow)]",
        className
      )}
      {...props}
    />
  );
}
export function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content className={cn("mt-5 outline-none", className)} {...props} />;
}
