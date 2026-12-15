"use client";

import * as React from "react";
import { ChevronDown, LogOut, Moon, PanelLeftClose, PanelLeftOpen, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Role } from "@/lib/types";
import { getRoleNavItems, type NavItemDef } from "@/lib/role-nav";

export { getRoleNavItems, type NavItemDef };

// Preserve the existing navigation order and role filtering inside each group.
const order = [
  "/", "/todo", "/project", "/meeting-ai", "/laporan", "/absen", "/laporan-harian",
  "/target-kpi", "/scorecard", "/leaderboard", "/request",
  "/kalender", "/naskah", "/qc", "/booking",
  "/performa-clean", "/performa-clean?platform=instagram",
  "/performa-clean?platform=tiktok", "/preview-dashboard/trend-radar",
  "/anggota", "/validasi",
  "/marketing-calendar", "/performa/creative", "/performa/youtube",
  "/ai-usage", "/access-management", "/panduan", "/pengaturan",
];

const groups = [
  { id: "daily", label: "Kerja Harian", hrefs: ["/todo", "/project", "/meeting-ai", "/laporan", "/absen", "/laporan-harian"] },
  { id: "target", label: "Target", hrefs: ["/target-kpi", "/scorecard", "/leaderboard", "/request"] },
  { id: "content", label: "Konten & QC", hrefs: ["/kalender", "/naskah", "/qc", "/booking"] },
  { id: "performance", label: "Performa", hrefs: ["/performa-clean", "/performa-clean?platform=instagram", "/performa-clean?platform=tiktok", "/preview-dashboard/trend-radar"] },
  { id: "marketing", label: "Marketing", hrefs: ["/marketing-calendar", "/performa/creative", "/performa/youtube"] },
  { id: "team", label: "Tim & KPI", hrefs: ["/anggota", "/validasi"] },
  { id: "admin", label: "Administrasi", hrefs: ["/ai-usage", "/access-management"] },
  { id: "other", label: "Lainnya", hrefs: ["/panduan", "/pengaturan"] },
] as const;

export function DesktopRail({
  role = "super_admin",
  teamSlug,
  activeHref = "/",
  dark,
  onTheme,
  onNav,
  hrefOf,
  splitSocial = false,
  showLogout = false,
  collapsed = false,
  onToggleCollapsed,
  topBarMode = false,
  canSeeLeaderboard = true,
}: {
  role?: Role;
  teamSlug?: string;
  activeHref?: string;
  dark: boolean;
  onTheme: () => void;
  onNav?: (item: NavItemDef) => void;
  /** Alamat tujuan menu untuk "Buka di tab baru" (aplikasi desktop). */
  hrefOf?: (item: NavItemDef) => string | undefined;
  splitSocial?: boolean;
  showLogout?: boolean;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  topBarMode?: boolean;
  canSeeLeaderboard?: boolean;
}) {
  const items = React.useMemo(() => {
    const { mainItems, moreItems } = getRoleNavItems(role, teamSlug, splitSocial, canSeeLeaderboard);
    const rank = (href: string) => {
      const index = order.indexOf(href);
      return index < 0 ? order.length : index;
    };
    return [...mainItems, ...moreItems].filter((item) => !topBarMode || item.href !== "/pengaturan").sort((a, b) => rank(a.href) - rank(b.href));
  }, [role, teamSlug, splitSocial, topBarMode, canSeeLeaderboard]);

  const sections = React.useMemo(() => {
    const known = new Set<string>(groups.flatMap((group) => group.hrefs));
    const extra = items.filter((item) => item.href !== "/" && !known.has(item.href));
    return groups.map((group) => ({
      id: group.id,
      label: group.label,
      items: [
        ...items.filter((item) => group.hrefs.some((href) => href === item.href)),
        ...(group.id === "other" ? extra : []),
      ],
    })).filter((group) => group.items.length > 0);
  }, [items]);
  const dashboard = items.find((item) => item.href === "/");
  const activeGroup = sections.find((group) => group.items.some((item) => activeHref === item.href || activeHref === item.previewHref))?.id;
  const [closedGroups, setClosedGroups] = React.useState<Set<string>>(() => new Set());
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const activeRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!activeGroup) return;
    setClosedGroups((current) => {
      if (!current.has(activeGroup)) return current;
      const next = new Set(current);
      next.delete(activeGroup);
      return next;
    });
  }, [activeGroup]);

  React.useEffect(() => {
    const item = activeRef.current;
    const scroll = scrollRef.current;
    if (!item || !scroll) return;
    const itemRect = item.getBoundingClientRect();
    const scrollRect = scroll.getBoundingClientRect();
    if (itemRect.top < scrollRect.top) scroll.scrollTop -= scrollRect.top - itemRect.top;
    else if (itemRect.bottom > scrollRect.bottom) scroll.scrollTop += itemRect.bottom - scrollRect.bottom;
  }, [activeHref, collapsed, closedGroups]);

  const itemClass = cn(
    "s3-focus s3-rail-item flex min-h-10 w-full shrink-0 items-center gap-2.5 rounded-[12px] text-left text-[13px] font-medium cursor-pointer",
    collapsed ? "justify-center px-0" : "px-2.5"
  );
  const inactiveClass = "text-[var(--s3-muted)] hover:bg-[var(--s3-soft)] hover:text-[var(--s3-text)]";

  const renderItem = (item: NavItemDef, revealIndex = 0) => {
    const isActive = activeHref === item.href || activeHref === item.previewHref;
    const Icon = item.icon;
    const button = <button key={item.href} type="button" ref={isActive ? activeRef : undefined}
      aria-label={collapsed ? item.label : undefined} aria-current={isActive ? "page" : undefined}
      data-open-href={hrefOf?.(item)}
      onClick={() => onNav?.(item)}
      style={{ "--s3-rail-index": Math.min(revealIndex, 16) } as React.CSSProperties}
      className={cn(itemClass, isActive ? "bg-[var(--s3-action)] font-semibold text-[var(--s3-on-action)]" : inactiveClass)}>
      <span className="s3-rail-icon-glass grid size-7 shrink-0 place-items-center rounded-[9px]">
        <Icon className="s3-rail-icon size-[18px]" strokeWidth={1.8} aria-hidden />
      </span>
      {!collapsed && <span className="s3-rail-label min-w-0 break-words" style={{ animationDelay: `${75 + Math.min(revealIndex, 12) * 10}ms` }}>{item.label}</span>}
    </button>;
    return collapsed ? <Tooltip key={item.href}><TooltipTrigger asChild>{button}</TooltipTrigger><TooltipContent side="right" sideOffset={14} className="s3-rail-flyout"><Icon className="size-[18px] shrink-0" strokeWidth={1.8} aria-hidden /><span>{item.label}</span></TooltipContent></Tooltip> : button;
  };

  return (
    <nav aria-label="Menu utama" data-collapsed={collapsed ? "true" : "false"} className="s3-surface s3-desktop-rail s3-premium-rail z-20 hidden flex-col p-2 md:flex">
      <div className={cn("mb-2 flex h-12 shrink-0 items-center border-b border-[var(--s3-border)] pb-2", collapsed ? "justify-center" : "gap-2 px-1")}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" onClick={onToggleCollapsed} aria-label={collapsed ? "Perluas sidebar" : "Perkecil sidebar"}
              aria-expanded={!collapsed} aria-controls="s3-desktop-nav-items"
              className="s3-focus s3-rail-toggle grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-[var(--s3-muted)] hover:text-[var(--s3-text)]">
              {collapsed ? <PanelLeftOpen className="size-4" aria-hidden /> : <PanelLeftClose className="size-4" aria-hidden />}
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">{collapsed ? "Perluas sidebar" : "Perkecil sidebar"}</TooltipContent>
        </Tooltip>
        {!collapsed && <span className="s3-rail-label min-w-0 flex-1 truncate text-[13px] font-bold">Creative Marketing</span>}
      </div>
      <div id="s3-desktop-nav-items" ref={scrollRef} className="s3-rail-scroll relative flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden">
        {dashboard && renderItem(dashboard)}
        {sections.map((group, groupIndex) => (
          <section key={group.id} aria-label={group.label} className="min-w-0">
            {collapsed ? <div aria-hidden className="mx-2 my-2 border-t border-[var(--s3-border)]" /> :
              <button type="button" aria-expanded={!closedGroups.has(group.id)} aria-controls={`s3-nav-${group.id}`}
                onClick={() => setClosedGroups((current) => {
                  const next = new Set(current);
                  if (next.has(group.id)) next.delete(group.id);
                  else next.add(group.id);
                  return next;
                })}
                className="s3-focus s3-rail-group mt-2 flex min-h-8 w-full cursor-pointer items-center justify-between rounded-lg px-2 text-left text-[11px] font-semibold text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]">
                <span className="s3-rail-label" style={{ animationDelay: `${85 + groupIndex * 22}ms` }}>{group.label}</span>
                <ChevronDown className={cn("size-3.5 transition-transform duration-150", closedGroups.has(group.id) && "-rotate-90")} aria-hidden />
              </button>}
            <div id={`s3-nav-${group.id}`} hidden={!collapsed && closedGroups.has(group.id)} className={cn("space-y-1", !collapsed && "pl-1")}>
              {group.items.map((item, itemIndex) => renderItem(item, 1 + groupIndex * 3 + itemIndex))}
            </div>
          </section>
        ))}
      </div>
      {!topBarMode && <div className="mt-2 shrink-0 space-y-1 border-t border-[var(--s3-border)] pt-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" onClick={onTheme} aria-label={collapsed ? (dark ? "Mode terang" : "Mode gelap") : undefined}
              className={cn(itemClass, inactiveClass)}>
              <span className="s3-rail-icon-glass grid size-7 shrink-0 place-items-center rounded-[9px]">
                {dark ? <Sun className="size-[18px]" aria-hidden /> : <Moon className="size-[18px]" aria-hidden />}
              </span>
              {!collapsed && (dark ? "Mode terang" : "Mode gelap")}
            </button>
          </TooltipTrigger>
          {collapsed && <TooltipContent side="right">{dark ? "Mode terang" : "Mode gelap"}</TooltipContent>}
        </Tooltip>
        {showLogout && <form action="/auth/logout" method="post">
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="submit" aria-label={collapsed ? "Keluar" : undefined}
                className={cn(itemClass, "text-[var(--s3-bad)] hover:bg-[var(--s3-soft)]")}>
                <span className="s3-rail-icon-glass grid size-7 shrink-0 place-items-center rounded-[9px]">
                  <LogOut className="size-[18px]" aria-hidden />
                </span>
                {!collapsed && "Keluar"}
              </button>
            </TooltipTrigger>
            {collapsed && <TooltipContent side="right">Keluar</TooltipContent>}
          </Tooltip>
        </form>}
      </div>}
    </nav>
  );
}
