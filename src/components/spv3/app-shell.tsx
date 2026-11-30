"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  House,
  ListTodo,
  Send,
  Target,
  CalendarDays,
  ShieldCheck,
  ChartNoAxesCombined,
  Users,
  BadgeCheck,
  Trophy,
  Flag,
  ClipboardList,
  FileText,
  BookOpen,
  Settings,
  Sun,
  Moon,
  Info,
} from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { DesktopRail, getRoleNavItems, type NavItemDef } from "./desktop-rail";
import { MobileBottomNav } from "./mobile-bottom-nav";
import type { Role } from "@/lib/types";

export interface AppShellProps {
  role?: Role;
  teamSlug?: string;
  activeHref?: string;
  initialTheme?: "light" | "dark";
  children: React.ReactNode;
  banner?: React.ReactNode;
  isPreview?: boolean;
}

export function AppShell({
  role = "super_admin",
  teamSlug,
  activeHref = "/",
  initialTheme = "light",
  children,
  banner,
  isPreview = true,
}: AppShellProps) {
  const router = useRouter();
  const [theme, setTheme] = React.useState<"light" | "dark">(initialTheme);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [navNotice, setNavNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    const root = document.documentElement;
    root.dataset.spv3 = theme;
    return () => { delete root.dataset.spv3; };
  }, [theme]);

  const dark = theme === "dark";
  const toggleTheme = React.useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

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
        ? getRoleNavItems(role, teamSlug).mainItems.find((entry) => entry.href === mobileHref[item])
        : item;
      const href = navItem?.href;
      const previewHref = navItem?.previewHref;

      // Jika ada previewHref khusus dan kita berada dalam mode preview
      if (isPreview && previewHref) {
        router.push(previewHref);
        return;
      }

      // Jika dalam preview dan mengklik menu yang belum ada rute preview tersendiri
      if (isPreview && href && href !== "/") {
        setNavNotice(
          `Navigasi ke "${label}" (${href}) berada di rute aplikasi utama. Pada mode preview terisolasi SPV V3, rute aktif yang siap diuji adalah:\n• Dashboard SPV (/preview-dashboard/spv-v3 & spv-live)\n• Dashboard Leader (/preview-dashboard/leader-v3)\n• Dashboard Staff (/preview-dashboard/staff-v3)\n• To-do Board (/preview-dashboard/todo-v3)`
        );
        return;
      }

      if (href) {
        router.push(href);
      } else {
        setNavNotice(`Navigasi ke "${label}" (dalam pengembangan)`);
      }
    },
    [isPreview, role, router, teamSlug]
  );

  const isMember = role === "member";
  const isSosmed = !teamSlug || teamSlug === "sosmed";

  // Grup navigasi untuk MoreNavDialog
  const navGroups = React.useMemo(() => {
    const operationalItems = [
      { href: "/target-kpi", label: "Target KPI", icon: Target, desc: "Target dan capaian KPI tim" },
      { href: "/scorecard", label: "KPI Scorecard", icon: BadgeCheck, desc: "Evaluasi kinerja berkala" },
      { href: "/leaderboard", label: "Leaderboard", icon: Trophy, desc: "Peringkat produktivitas tim" },
    ];

    if (!isMember) {
      if (isSosmed) {
        operationalItems.splice(1, 0, {
          href: "/performa-clean",
          label: "Performa Sosmed",
          icon: ChartNoAxesCombined,
          desc: "Analitik konten dan metrik",
        });
      }
      operationalItems.splice(2, 0, {
        href: "/anggota",
        label: "Anggota",
        icon: Users,
        desc: "Daftar dan performa anggota",
      });
      operationalItems.splice(3, 0, {
        href: "/validasi",
        label: "Validasi KPI",
        icon: BadgeCheck,
        desc: "Validasi bukti pelaporan KPI",
      });
    }

    const planningItems = [
      { href: "/target-mingguan", label: "Target Mingguan", icon: Flag, desc: "Papan sprint mingguan" },
      { href: "/request", label: "Request Marketing", icon: ClipboardList, desc: "Permintaan materi promosi" },
      { href: "/naskah", label: "Buat Naskah", icon: FileText, desc: "Editor naskah konten" },
      { href: "/panduan", label: "Panduan KPI", icon: BookOpen, desc: "Dokumentasi aturan KPI" },
      { href: "/pengaturan", label: "Pengaturan", icon: Settings, desc: "Preferensi akun dan sistem" },
    ];

    return [
      { title: "Halaman Utama & Kinerja", items: operationalItems },
      { title: "Perencanaan & Dokumen", items: planningItems },
    ];
  }, [isMember, isSosmed]);

  return (
    <TooltipProvider delayDuration={150}>
      <div
        data-spv3={theme}
        className="min-h-dvh bg-[var(--s3-canvas)] text-[var(--s3-text)] antialiased transition-colors duration-150"
      >
        {banner}

        <div className="s3-shell-layout">
          <DesktopRail
            role={role}
            teamSlug={teamSlug}
            activeHref={activeHref}
            dark={dark}
            onTheme={toggleTheme}
            onNav={handleNav}
          />

          <main className="flex min-w-0 flex-1 flex-col gap-4">
            {children}
          </main>
        </div>

        <MobileBottomNav
          activeTab={
            activeHref === "/" || activeHref.includes("dashboard")
              ? "Beranda"
              : activeHref.includes("todo")
              ? "To-do"
              : activeHref.includes("laporan")
              ? "Laporan"
              : activeHref.includes("target")
              ? "Target"
              : "Lainnya"
          }
          role={role}
          onNav={(label) => handleNav(label)}
          onOpenMore={() => setMoreOpen(true)}
        />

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
                              {it.desc}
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
            </div>
          </DialogContent>
        </Dialog>

        {/* Dialog Pemberitahuan Navigasi Preview */}
        <Dialog open={Boolean(navNotice)} onOpenChange={(o) => !o && setNavNotice(null)}>
          <DialogContent
            open={Boolean(navNotice)}
            size="lg"
            title="Pemberitahuan Navigasi Preview"
            description="Informasi rute preview terisolasi"
          >
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3 rounded-xl bg-[var(--s3-soft)] p-3 text-[13px] leading-relaxed text-[var(--s3-text)]">
                <Info className="mt-0.5 size-5 shrink-0 text-[var(--s3-action-text)]" />
                <div className="whitespace-pre-line">{navNotice}</div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="primary" onClick={() => setNavNotice(null)}>
                  Tutup
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}
