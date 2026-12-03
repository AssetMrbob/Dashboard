"use client";

import * as React from "react";
import { Ellipsis, Sun, Moon, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/brand-logo";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Role } from "@/lib/types";
import { getRoleNavItems, type NavItemDef } from "@/lib/role-nav";

export { getRoleNavItems, type NavItemDef };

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
  const { mainItems, moreItems } = React.useMemo(
    () => getRoleNavItems(role, teamSlug, splitSocial),
    [role, teamSlug, splitSocial]
  );

  const itemClass =
    "s3-focus grid size-11 shrink-0 place-items-center rounded-[14px] transition-colors duration-150 cursor-pointer";

  return (
    <nav
      aria-label="Menu utama"
      className="s3-surface s3-desktop-rail z-20 hidden flex-col p-2 md:flex"
    >
      <div className="mb-2 grid h-11 shrink-0 place-items-center border-b border-[var(--s3-border)] pb-2"><BrandLogo compact className="size-10" /></div>
      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden">
      {mainItems.map((n) => {
        const isActive = activeHref === n.href || (n.previewHref && activeHref === n.previewHref);
        const Icon = n.icon;
        return (
          <Tooltip key={n.href}>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={n.label}
                aria-current={isActive ? "page" : undefined}
                onClick={() => onNav?.(n)}
                className={cn(
                  itemClass,
                  isActive
                    ? "bg-[var(--s3-action)] text-[var(--s3-on-action)]"
                    : "text-[var(--s3-muted)] hover:bg-[var(--s3-soft)] hover:text-[var(--s3-text)]"
                )}
              >
                <Icon className="size-5" strokeWidth={1.8} aria-hidden />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">{n.label}</TooltipContent>
          </Tooltip>
        );
      })}

      <Popover>
        <PopoverTrigger
          className={cn(itemClass, "text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]")}
          aria-label="Menu lainnya"
        >
          <Ellipsis className="size-5" aria-hidden />
        </PopoverTrigger>
        <PopoverContent side="right" className="w-[220px] p-1.5">
          {moreItems.map((n) => {
            const MoreIcon = n.icon;
            return (
              <button
                key={n.href}
                type="button"
                onClick={() => onNav?.(n)}
                className="s3-focus flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-[13px] font-medium text-[var(--s3-text)] hover:bg-[var(--s3-nested)]"
              >
                <MoreIcon className="size-4 text-[var(--s3-muted)]" aria-hidden />
                <span>{n.label}</span>
              </button>
            );
          })}
        </PopoverContent>
      </Popover>
      </div>

      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onTheme}
            aria-label={dark ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
            className={cn(itemClass, "text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]")}
          >
            {dark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">{dark ? "Mode terang" : "Mode gelap"}</TooltipContent>
      </Tooltip>
      {showLogout && <form action="/auth/logout" method="post" className="mt-1"><Tooltip>
        <TooltipTrigger asChild><button type="submit" aria-label="Keluar" className={cn(itemClass, "text-[var(--s3-bad)] hover:bg-[var(--s3-soft)]")}><LogOut className="size-5" aria-hidden /></button></TooltipTrigger>
        <TooltipContent side="right">Keluar</TooltipContent>
      </Tooltip></form>}
    </nav>
  );
}
