"use client";

import * as React from "react";
import { House, ListTodo, Send, CalendarDays, Ellipsis, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type NavItem = {
  label: string;
  icon: LucideIcon;
  active?: boolean;
  onClick: () => void;
};

export function MobileBottomNav({
  activeTab = "Beranda",
  onNav,
  onOpenMore,
}: {
  activeTab?: string;
  onNav?: (label: string) => void;
  onOpenMore?: () => void;
}) {
  const items: NavItem[] = [
    { label: "Beranda", icon: House, active: activeTab === "Beranda", onClick: () => onNav?.("Beranda") },
    { label: "To-do", icon: ListTodo, active: activeTab === "To-do", onClick: () => onNav?.("To-do") },
    { label: "Laporan", icon: Send, active: activeTab === "Laporan Tim", onClick: () => onNav?.("Laporan Tim") },
    { label: "Kalender", icon: CalendarDays, active: activeTab === "Kalender Konten", onClick: () => onNav?.("Kalender Konten") },
    { label: "Lainnya", icon: Ellipsis, active: activeTab === "Lainnya", onClick: () => onOpenMore?.() },
  ];

  return (
    <nav
      aria-label="Navigasi bawah mobile"
      className={cn(
        "fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] inset-x-3 z-30 md:hidden",
        "s3-surface flex items-center justify-around px-2 py-1.5",
        "bg-[var(--s3-card)] border border-[var(--s3-border)]",
        "shadow-[0_8px_30px_rgb(0_0_0/0.14)] dark:shadow-[0_8px_30px_rgb(0_0_0/0.5)]",
        "rounded-[22px]"
      )}
    >
      {items.map((it) => (
        <button
          key={it.label}
          type="button"
          onClick={it.onClick}
          aria-label={it.label}
          aria-current={it.active ? "page" : undefined}
          className={cn(
            "s3-focus flex flex-1 flex-col items-center justify-center gap-1 py-1 min-h-[48px] rounded-xl transition-colors cursor-pointer",
            it.active
              ? "text-[var(--s3-action)] font-semibold"
              : "text-[var(--s3-muted)] hover:text-[var(--s3-text)] hover:bg-[var(--s3-nested)]"
          )}
        >
          <it.icon className="size-5 shrink-0" strokeWidth={it.active ? 2.2 : 1.8} aria-hidden />
          <span className="text-[11px] leading-tight tracking-tight">{it.label}</span>
        </button>
      ))}
    </nav>
  );
}
