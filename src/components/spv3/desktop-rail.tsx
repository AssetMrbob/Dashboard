"use client";

import * as React from "react";
import { ChevronDown, PanelLeftClose, PanelLeftOpen, Sun, Moon, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/brand-logo";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Role } from "@/lib/types";
import { getRoleNavGroups, type NavItemDef } from "@/lib/role-nav";

export { getRoleNavItems, getRoleNavGroups, type NavItemDef } from "@/lib/role-nav";

const GROUP_STORAGE = "mrbob:v3-sidebar-groups";

export function DesktopRail({
  role = "super_admin",
  teamSlug,
  activeHref = "/",
  dark,
  onTheme,
  onNav,
  splitSocial = false,
  showLogout = false,
  collapsed = false,
  onToggleCollapsed,
}: {
  role?: Role;
  teamSlug?: string;
  activeHref?: string;
  dark: boolean;
  onTheme: () => void;
  onNav?: (item: NavItemDef) => void;
  splitSocial?: boolean;
  showLogout?: boolean;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}) {
  const groups = React.useMemo(() => getRoleNavGroups(role, teamSlug, splitSocial), [role, teamSlug, splitSocial]);
  const [closed, setClosed] = React.useState<string[]>([]);
  const id = React.useId();
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const isActive = (item: NavItemDef) => activeHref === item.href || activeHref === item.previewHref;
  const activeGroup = groups.find(group => group.items.some(isActive))?.id;

  React.useEffect(() => {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(GROUP_STORAGE) ?? "[]");
      if (Array.isArray(saved)) setClosed(saved.filter((entry): entry is string => typeof entry === "string" && entry !== activeGroup));
    } catch { /* Storage can be unavailable; keep groups expanded. */ }
  }, [activeGroup, activeHref]);

  function toggleGroup(groupId: string) {
    const next = closed.includes(groupId) ? closed.filter(value => value !== groupId) : [...closed, groupId];
    setClosed(next);
    try { sessionStorage.setItem(GROUP_STORAGE, JSON.stringify(next)); } catch { /* UI still works. */ }
  }

  React.useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const item = container.querySelector<HTMLElement>('[aria-current="page"]') ?? container.querySelector<HTMLElement>('[data-active-category="true"]');
    if (!item) return;
    const viewport = container.getBoundingClientRect();
    const rect = item.getBoundingClientRect();
    if (rect.top < viewport.top) container.scrollTop += rect.top - viewport.top;
    else if (rect.bottom > viewport.bottom) container.scrollTop += rect.bottom - viewport.bottom;
  }, [activeHref, collapsed, closed]);

  const itemClass = cn(
    "s3-focus flex min-h-10 w-full shrink-0 items-center rounded-[12px] text-[13px] font-medium transition-colors duration-150 cursor-pointer",
    collapsed ? "justify-center px-0" : "gap-2.5 px-2.5 text-left"
  );
  const inactiveClass = "text-[var(--s3-muted)] hover:bg-[var(--s3-soft)] hover:text-[var(--s3-text)]";
  const activeClass = "bg-[var(--s3-action)] font-semibold text-[var(--s3-on-action)]";

  function navItem(item: NavItemDef) {
    const Icon = item.icon;
    const button = (
      <button type="button" aria-label={item.label} aria-current={isActive(item) ? "page" : undefined}
        onClick={() => onNav?.(item)}
        className={cn(itemClass, isActive(item) ? activeClass : inactiveClass)}>
        <Icon className="size-[18px] shrink-0" strokeWidth={1.8} aria-hidden />
        {!collapsed && <span className="min-w-0 break-words">{item.label}</span>}
      </button>
    );
    return collapsed
      ? <Tooltip key={item.href}><TooltipTrigger asChild>{button}</TooltipTrigger><TooltipContent side="right">{item.label}</TooltipContent></Tooltip>
      : <React.Fragment key={item.href}>{button}</React.Fragment>;
  }

  const toggleLabel = collapsed ? "Perluas sidebar" : "Perkecil sidebar";
  const toggleButton = (
    <button type="button" aria-label={toggleLabel} aria-expanded={!collapsed} onClick={onToggleCollapsed}
      className="s3-focus grid size-9 shrink-0 place-items-center rounded-[10px] text-[var(--s3-muted)] hover:bg-[var(--s3-soft)] hover:text-[var(--s3-text)]">
      {collapsed ? <PanelLeftOpen className="size-5" aria-hidden /> : <PanelLeftClose className="size-5" aria-hidden />}
    </button>
  );
  const themeLabel = dark ? "Mode terang" : "Mode gelap";
  return (
    <nav aria-label="Menu utama" className="s3-surface s3-desktop-rail z-20 hidden flex-col p-2 md:flex">
      <div className={cn("mb-2 flex shrink-0 items-center gap-1.5 border-b border-[var(--s3-border)] pb-2", collapsed ? "flex-col" : "min-h-12 px-1")}>
        <BrandLogo compact className="size-9 shrink-0" />
        {!collapsed && <span className="min-w-0 flex-1 text-[12px] font-bold leading-tight text-[var(--s3-text)]">Creative Marketing</span>}
        {onToggleCollapsed && <Tooltip><TooltipTrigger asChild>{toggleButton}</TooltipTrigger><TooltipContent side="right">{toggleLabel}</TooltipContent></Tooltip>}
      </div>
      <div ref={scrollRef} className="relative flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden">
        {groups.map(group => {
          const open = !closed.includes(group.id);
          const containsActive = group.id === activeGroup;
          const groupId = id + "-" + group.id;
          return <div key={group.id} className={cn("shrink-0", collapsed && "border-b border-[var(--s3-border)] pb-1 last:border-b-0")}>
            {!collapsed && <button type="button" aria-expanded={open} aria-controls={groupId}
              data-active-category={containsActive ? "true" : undefined}
              onClick={() => toggleGroup(group.id)}
              className={cn("s3-focus flex min-h-8 w-full items-center justify-between gap-1 rounded-lg px-2 text-left text-[11px] font-semibold hover:bg-[var(--s3-soft)]", containsActive ? "text-[var(--s3-action-text)]" : "text-[var(--s3-muted)]")}>
              <span>{group.title}</span>
              <ChevronDown className={cn("size-3.5 shrink-0 transition-transform", !open && "-rotate-90")} aria-hidden />
            </button>}
            <div id={groupId} hidden={!collapsed && !open}>
              <div className="flex flex-col gap-1">{group.items.map(navItem)}</div>
            </div>
          </div>;
        })}
      </div>
      <div className="mt-2 shrink-0 space-y-1 border-t border-[var(--s3-border)] pt-2">
        <Tooltip><TooltipTrigger asChild>
          <button type="button" onClick={onTheme} aria-label={themeLabel} className={cn(itemClass, inactiveClass)}>
            {dark ? <Sun className="size-[18px] shrink-0" aria-hidden /> : <Moon className="size-[18px] shrink-0" aria-hidden />}
            {!collapsed && themeLabel}
          </button>
        </TooltipTrigger><TooltipContent side="right">{themeLabel}</TooltipContent></Tooltip>
        {showLogout && <form action="/auth/logout" method="post">
          <Tooltip><TooltipTrigger asChild>
            <button type="submit" aria-label="Keluar" className={cn(itemClass, "text-[var(--s3-bad)] hover:bg-[var(--s3-soft)]")}>
              <LogOut className="size-[18px] shrink-0" aria-hidden />{!collapsed && "Keluar"}
            </button>
          </TooltipTrigger><TooltipContent side="right">Keluar</TooltipContent></Tooltip>
        </form>}
      </div>
    </nav>
  );
}
