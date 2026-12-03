"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Sun, Moon, Menu, X, LogOut } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { DesktopRail, getRoleNavItems, getRoleNavGroups, type NavItemDef } from "./desktop-rail";
import { MobileBottomNav } from "./mobile-bottom-nav";
import type { Role } from "@/lib/types";
import { resolvePreviewNavigation } from "@/lib/preview-navigation";
import { useTheme } from "next-themes";
import { V3NotificationBell } from "./notification-center";
import { BrandLogo } from "@/components/brand-logo";

type ShellTheme = "light" | "dark";
const AppShellThemeContext = React.createContext<{ theme: ShellTheme; setTheme: (theme: ShellTheme) => void } | null>(null);
export function useAppShellTheme() {
  const value = React.useContext(AppShellThemeContext);
  if (!value) throw new Error("useAppShellTheme requires AppShell");
  return value;
}

/** Notification action for dashboard headers, sharing the shell's active theme. */
export function DashboardHeaderNotification({ role }: { role: Role }) {
  const { theme } = useAppShellTheme();
  return <V3NotificationBell role={role} theme={theme} />;
}

export interface AppShellProps {
  role?: Role;
  teamSlug?: string;
  activeHref?: string;
  initialTheme?: "light" | "dark";
  children: React.ReactNode;
  banner?: React.ReactNode;
  isPreview?: boolean;
  focusMode?: boolean;
  dataFixture?: boolean;
  notificationInHeader?: boolean;
}

export function AppShell({
  role = "super_admin",
  teamSlug,
  activeHref = "/",
  initialTheme = "light",
  children,
  banner,
  isPreview = true,
  focusMode = false,
  dataFixture = false,
  notificationInHeader = false,
}: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [theme, setLocalTheme] = React.useState<"light" | "dark">(initialTheme);
  const {resolvedTheme,setTheme:setStoredTheme}=useTheme();
  const actualMode=isPreview&&!dataFixture&&searchParams.get("mode")==="operasional"&&process.env.NODE_ENV==="development";
  const setTheme=React.useCallback((next:"light"|"dark")=>{setLocalTheme(next);if(actualMode)setStoredTheme(next);},[actualMode,setStoredTheme]);
  React.useEffect(()=>{setLocalTheme(initialTheme);},[initialTheme]);
  React.useEffect(()=>{if(actualMode&&!searchParams.has("tema")&&(resolvedTheme==="dark"||resolvedTheme==="light"))setLocalTheme(resolvedTheme);},[actualMode,resolvedTheme,searchParams]);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [focusNavOpen, setFocusNavOpen] = React.useState(false);
  const [railCollapsed, setRailCollapsed] = React.useState(false);
  React.useEffect(() => {
    try { setRailCollapsed(sessionStorage.getItem("mrbob:v3-sidebar-collapsed") === "true"); } catch { /* Default expanded. */ }
  }, []);
  function toggleRail() {
    const next = !railCollapsed;
    setRailCollapsed(next);
    try { sessionStorage.setItem("mrbob:v3-sidebar-collapsed", String(next)); } catch { /* UI still works. */ }
  }

  React.useEffect(() => {
    const root = document.documentElement;
    root.dataset.spv3 = theme;
    return () => { delete root.dataset.spv3; };
  }, [theme]);

  const showLogout = !dataFixture && searchParams.get("mode") !== "fixture" && pathname !== "/preview-dashboard/spv-v3" && pathname !== "/preview-dashboard/todo-v3-fixture";
  const dark = theme === "dark";
  const toggleTheme = React.useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme,setTheme]);

  const handleNav = React.useCallback(
    (item: NavItemDef | string) => {
      const label = typeof item === "string" ? item : item.label;

      if (label === "Lainnya") {
        setMoreOpen(true);
        return;
      }

      const mobileHref: Record<string, string> = {
        Beranda: "/",
        "Dashboard Saya": "/",
        "Dashboard Tim": "/",
        "To-do": "/todo",
        Laporan: "/laporan",
        "Laporan Harian": "/laporan",
        "Laporan Tim": "/laporan",
        Kalender: "/kalender",
        "Kalender Konten": "/kalender",
        Target: "/target-kpi",
        "Target KPI": "/target-kpi",
      };
      const navItem = typeof item === "string"
        ? getRoleNavItems(role, teamSlug, isPreview).mainItems.find((entry) => entry.href === mobileHref[item])
        : item;
      const href = navItem?.href;
      if (!href) return;
      const destination = isPreview ? resolvePreviewNavigation(href,{role,pathname,mode:searchParams.get("mode"),fixture:dataFixture,theme,memberId:searchParams.get("u"),teamSlug:searchParams.get("tim")??teamSlug}) : href;
      if(!destination){window.alert("Modul ini belum tersedia dalam mode contoh. Buka dashboard aktual secara terpisah untuk melihat data asli.");return;}
      router.push(destination);
    },
    [isPreview, pathname, role, router, searchParams, teamSlug, theme, dataFixture]
  );

  const navGroups = React.useMemo(() => {
    return getRoleNavGroups(role, teamSlug, isPreview);
  }, [role, teamSlug, isPreview]);

  return (
    <TooltipProvider delayDuration={150}>
      <div
        data-spv3={theme}
        className="min-h-dvh bg-[var(--s3-canvas)] text-[var(--s3-text)] antialiased transition-colors duration-150"
      >
        {banner}

        <div className={`s3-shell-layout${focusMode ? " s3-shell-layout--focus" : ""}${railCollapsed ? " s3-shell-layout--collapsed" : ""}`}>
          {!focusMode && <DesktopRail
            role={role}
            teamSlug={teamSlug}
            activeHref={activeHref}
            splitSocial={isPreview}
            dark={dark}
            onTheme={toggleTheme}
            onNav={handleNav}
            showLogout={showLogout}
            collapsed={railCollapsed}
            onToggleCollapsed={toggleRail}
          />}

          <main className={`flex min-w-0 flex-1 flex-col ${focusMode ? "gap-0" : "gap-4"}`}>
            {showLogout && isPreview && !notificationInHeader && <div className="flex items-center justify-between md:justify-end"><BrandLogo compact className="size-10 md:hidden" /><V3NotificationBell role={role} theme={theme}/></div>}
            <AppShellThemeContext.Provider value={{ theme, setTheme }}>{children}</AppShellThemeContext.Provider>
          </main>
        </div>

        {!focusMode && <MobileBottomNav
          activeTab={
            activeHref === "/" || (activeHref.includes("dashboard") && activeHref !== "/preview-dashboard/trend-radar")
              ? "Beranda"
              : activeHref.includes("todo")
              ? "To-do"
              : activeHref.includes("laporan")
              ? "Laporan"
              : activeHref.includes("kalender")
              ? "Kalender"
              : activeHref.includes("target")
              ? "Target"
              : "Lainnya"
          }
          role={role}
          teamSlug={teamSlug}
          onNav={(label) => handleNav(label)}
          onOpenMore={() => setMoreOpen(true)}
        />}

        {focusMode && <DialogPrimitive.Root open={focusNavOpen} onOpenChange={setFocusNavOpen}>
          <DialogPrimitive.Trigger asChild>
            <button type="button" aria-label="Buka navigasi" title="Buka navigasi" className="s3-focus fixed left-3 top-3 z-40 grid size-10 place-items-center rounded-xl bg-[var(--s3-card)] text-[var(--s3-text)] shadow-sm hover:bg-[var(--s3-soft)]">
              <Menu className="size-5" aria-hidden />
            </button>
          </DialogPrimitive.Trigger>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[var(--s3-overlay)]" />
            <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex w-[min(340px,88vw)] flex-col overflow-y-auto border-r border-[var(--s3-border)] bg-[var(--s3-card)] p-5 text-[var(--s3-text)] shadow-xl outline-none">
              <div className="mb-5 flex items-center justify-between">
                <DialogPrimitive.Title className="text-[16px] font-bold">Navigasi</DialogPrimitive.Title>
                <DialogPrimitive.Description className="sr-only">Pilih halaman aplikasi atau ganti tema.</DialogPrimitive.Description>
                <DialogPrimitive.Close className="s3-focus grid size-9 place-items-center rounded-lg hover:bg-[var(--s3-soft)]" aria-label="Tutup navigasi"><X className="size-5" /></DialogPrimitive.Close>
              </div>
              {navGroups.map((group) => <div key={group.title} className="mb-5">
                <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--s3-muted)]">{group.title}</h3>
                <div className="space-y-1">{group.items.map((item) => <button key={item.href} type="button" onClick={() => { setFocusNavOpen(false); handleNav(item); }}
                  className={`s3-focus flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold hover:bg-[var(--s3-soft)] ${activeHref === item.href ? "bg-[var(--s3-soft)] text-[var(--s3-action-text)]" : ""}`}>
                  <item.icon className="size-4 shrink-0" aria-hidden />{item.label}
                </button>)}</div>
              </div>)}
              <button type="button" onClick={toggleTheme} className="s3-focus mt-auto flex w-full items-center gap-3 rounded-xl border border-[var(--s3-border)] px-3 py-2.5 text-left text-[13px] font-semibold hover:bg-[var(--s3-soft)]">
                {dark ? <Sun className="size-4" /> : <Moon className="size-4" />} Mode {dark ? "Terang" : "Gelap"}
              </button>
              {showLogout && <div className="mt-2"><form action="/auth/logout" method="post"><button type="submit" className="s3-focus flex w-full items-center gap-3 rounded-xl border border-[var(--s3-border)] px-3 py-2.5 text-left text-[13px] font-semibold text-[var(--s3-bad)] hover:bg-[var(--s3-soft)]"><LogOut className="size-4 shrink-0" aria-hidden />Keluar</button></form></div>}
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>}

        {/* Dialog Menu Lainnya */}
        <Dialog open={moreOpen} onOpenChange={(o) => !o && setMoreOpen(false)}>
          <DialogContent
            open={moreOpen}
            size="lg"
            title="Menu Navigasi"
            description="Pilih menu untuk berpindah halaman"
          >
            <div className="flex flex-col gap-6">
              {navGroups.map((g) => (
                <div key={g.title}>
                  <h4 className="mb-2.5 text-[12px] font-bold uppercase tracking-wider text-[var(--s3-muted)]">
                    {g.title}
                  </h4>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {g.items.map((it) => {
                      const ItemIcon = it.icon;
                      return (
                        <button
                          key={it.href}
                          type="button"
                          onClick={() => {
                            setMoreOpen(false);
                            handleNav({ label: it.label, href: it.href, icon: it.icon });
                          }}
                          className="s3-focus flex items-center gap-3 rounded-[14px] bg-[var(--s3-nested)] p-3 text-left transition-colors duration-150 hover:bg-[var(--s3-soft)] cursor-pointer"
                        >
                          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--s3-card)] text-[var(--s3-action-text)] shadow-sm">
                            <ItemIcon className="size-4" aria-hidden />
                          </span>
                          <span className="min-w-0 flex-1">
                            <strong className="block text-[13px] font-semibold text-[var(--s3-text)]">
                              {it.label}
                            </strong>
                            <span className="block truncate text-[11px] text-[var(--s3-muted)]">
                              {it.href}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="border-t border-[var(--s3-border)] pt-4">
                <h4 className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[var(--s3-muted)]">
                  Tema Tampilan
                </h4>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="s3-focus flex w-full items-center justify-between rounded-[14px] bg-[var(--s3-nested)] p-3 text-left transition-colors duration-150 hover:bg-[var(--s3-soft)] cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--s3-card)] text-[var(--s3-action-text)] shadow-sm">
                      {dark ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
                    </span>
                    <div>
                      <strong className="block text-[13px] font-semibold text-[var(--s3-text)]">
                        Mode Tampilan
                      </strong>
                      <span className="text-[11px] text-[var(--s3-muted)]">
                        Saat ini: {dark ? "Mode Gelap" : "Mode Terang"}
                      </span>
                    </div>
                  </div>
                  <span className="rounded-lg bg-[var(--s3-card)] px-3 py-1 text-[12px] font-bold text-[var(--s3-action-text)] shadow-sm">
                    Ganti ke {dark ? "Terang" : "Gelap"}
                  </span>
                </button>
              </div>
              {showLogout && <div className="border-t border-[var(--s3-border)] pt-4"><form action="/auth/logout" method="post"><button type="submit" className="s3-focus flex w-full items-center gap-3 rounded-xl border border-[var(--s3-border)] px-3 py-2.5 text-left text-[13px] font-semibold text-[var(--s3-bad)] hover:bg-[var(--s3-soft)]"><LogOut className="size-4 shrink-0" aria-hidden />Keluar</button></form></div>}
            </div>
          </DialogContent>
        </Dialog>

      </div>
    </TooltipProvider>
  );
}
