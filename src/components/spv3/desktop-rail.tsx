"use client";

import * as React from "react";
import { Sun, Moon, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/brand-logo";
import type { Role } from "@/lib/types";
import { getRoleNavItems, type NavItemDef } from "@/lib/role-nav";

export { getRoleNavItems, type NavItemDef };

// Preserve the classic navigation order, with V3-only modules adjacent to
// their related group. Filter by the existing role navigation before sorting.
const order = [
  "/", "/todo", "/laporan", "/laporan-harian",
  "/target-kpi", "/target-mingguan", "/request",
  "/kalender", "/booking", "/naskah", "/qc",
  "/performa-clean", "/performa-clean?platform=instagram",
  "/performa-clean?platform=tiktok", "/preview-dashboard/trend-radar",
  "/anggota", "/validasi", "/scorecard", "/leaderboard",
  "/panduan", "/pengaturan",
];

export function DesktopRail({
  role = "super_admin",
  teamSlug,
  activeHref = "/",
  dark,
  onTheme,
  onNav,
  splitSocial = false,
  showLogout = false,
}: {
  role?: Role;
  teamSlug?: string;
  activeHref?: string;
  dark: boolean;
  onTheme: () => void;
  onNav?: (item: NavItemDef) => void;
  splitSocial?: boolean;
  showLogout?: boolean;
}) {
  const items = React.useMemo(() => {
    const { mainItems, moreItems } = getRoleNavItems(role, teamSlug, splitSocial);
    const rank = (href: string) => {
      const index = order.indexOf(href);
      return index < 0 ? order.length : index;
    };
    return [...mainItems, ...moreItems].sort((a,b) => rank(a.href) - rank(b.href));
  }, [role, teamSlug, splitSocial]);

  const itemClass = "s3-focus flex min-h-10 w-full shrink-0 items-center gap-2.5 rounded-[12px] px-2.5 text-left text-[13px] font-medium transition-colors duration-150 cursor-pointer";
  const inactiveClass = "text-[var(--s3-muted)] hover:bg-[var(--s3-soft)] hover:text-[var(--s3-text)]";
  const activeRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    const item = activeRef.current;
    const parent = item?.parentElement;
    if (item && parent) {
      const top = item.offsetTop - parent.offsetTop;
      if (top < parent.scrollTop) parent.scrollTop = top;
      else if (top + item.offsetHeight > parent.scrollTop + parent.clientHeight)
        parent.scrollTop = top + item.offsetHeight - parent.clientHeight;
    }
  }, [activeHref]);

  return (
    <nav aria-label="Menu utama" className="s3-surface s3-desktop-rail z-20 hidden flex-col p-2 md:flex">
      <div className="mb-2 flex h-12 shrink-0 items-center gap-2 border-b border-[var(--s3-border)] px-2 pb-2">
        <BrandLogo compact className="size-10 shrink-0" />
        <span className="text-[13px] font-bold text-[var(--s3-text)]">Creative Marketing</span>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden">
        {items.map((n) => {
          const isActive = activeHref === n.href || activeHref === n.previewHref;
          const Icon = n.icon;
          return (
            <button key={n.href} ref={isActive ? activeRef : undefined} type="button"
              aria-current={isActive ? "page" : undefined}
              onClick={() => onNav?.(n)}
              className={cn(itemClass, isActive ? "bg-[var(--s3-action)] font-semibold text-[var(--s3-on-action)]" : inactiveClass)}>
              <Icon className="size-[18px] shrink-0" strokeWidth={1.8} aria-hidden />
              <span className="min-w-0 break-words">{n.label}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-2 shrink-0 space-y-1 border-t border-[var(--s3-border)] pt-2">
        <button type="button" onClick={onTheme} className={cn(itemClass, inactiveClass)}>
          {dark ? <Sun className="size-[18px] shrink-0" aria-hidden /> : <Moon className="size-[18px] shrink-0" aria-hidden />}
          {dark ? "Mode terang" : "Mode gelap"}
        </button>
        {showLogout && <form action="/auth/logout" method="post">
          <button type="submit" className={cn(itemClass, "text-[var(--s3-bad)] hover:bg-[var(--s3-soft)]")}>
            <LogOut className="size-[18px] shrink-0" aria-hidden />Keluar
          </button>
        </form>}
      </div>
    </nav>
  );
}
