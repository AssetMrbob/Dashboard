"use client";

import * as React from "react";
import { House, ListTodo, Send, CalendarDays, Target, Ellipsis, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/types";

export type NavItem = {
  label: string;
  icon: LucideIcon;
  active?: boolean;
  onClick: () => void;
};

export function MobileBottomNav({
  activeTab = "Beranda",
  role = "super_admin",
  teamSlug,
  onNav,
  onOpenMore,
}: {
  activeTab?: string;
  role?: Role;
  teamSlug?:string;
  onNav?: (label: string) => void;
  onOpenMore?: () => void;
}) {
  const isMember = role === "member";

  const items: NavItem[] = isMember
    ? [
        { label: "Beranda", icon: House, active: activeTab === "Beranda" || activeTab === "Dashboard Saya", onClick: () => onNav?.("Dashboard Saya") },
        { label: "To-do", icon: ListTodo, active: activeTab === "To-do", onClick: () => onNav?.("To-do") },
        { label: "Laporan", icon: Send, active: activeTab === "Laporan Harian" || activeTab === "Laporan", onClick: () => onNav?.("Laporan Harian") },
        { label: "Target", icon: Target, active: activeTab === "Target KPI" || activeTab === "Target", onClick: () => onNav?.("Target KPI") },
        { label: "Lainnya", icon: Ellipsis, active: activeTab === "Lainnya", onClick: () => onOpenMore?.() },
      ]
    : [
        { label: "Beranda", icon: House, active: activeTab === "Beranda" || activeTab === "Dashboard Tim", onClick: () => onNav?.("Dashboard Tim") },
        { label: "To-do", icon: ListTodo, active: activeTab === "To-do", onClick: () => onNav?.("To-do") },
        { label: "Laporan", icon: Send, active: activeTab === "Laporan Tim" || activeTab === "Laporan", onClick: () => onNav?.("Laporan Tim") },
        ...(teamSlug==="marketing" ? [{label:"Target",icon:Target,active:activeTab==="Target",onClick:()=>onNav?.("Target KPI")}] : [{ label: "Kalender", icon: CalendarDays, active: activeTab === "Kalender Konten" || activeTab === "Kalender", onClick: () => onNav?.("Kalender Konten") }]),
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
              ? "text-[var(--s3-action-text)] font-semibold"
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
