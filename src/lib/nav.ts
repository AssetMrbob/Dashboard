import type { Profile, Team } from "@/lib/types";

export type NavItem = { href: string; label: string; icon: string; soon?: boolean };
export type NavGroup = { label: string; items: NavItem[] };

/**
 * Menu sesuai role (BLUEPRINT bagian 7). `soon` = belum dibangun → halaman "segera hadir".
 * Sidebar mengumpulkan semua menu `soon` ke satu grup "Segera hadir" yang bisa dilipat.
 */
export function buildNav(p: Profile, team: Team | null): NavGroup[] {
  const isAdmin = p.role === "super_admin";
  const isLeader = p.role === "leader";
  const isSosmed = team?.slug === "sosmed";
  const groups: NavGroup[] = [];

  groups.push({
    label: "Utama",
    items: [{ href: "/", label: isAdmin || isLeader ? "Dashboard Tim" : "Dashboard Saya", icon: "home" }],
  });

  // Super admin tidak mengisi laporan (fills_daily=false, supaya tidak masuk hitungan disiplin),
  // tetapi boleh membuka To-do semua anggota. Laporan Harian tetap hanya untuk yang wajib lapor.
  if (p.fills_daily || isAdmin) {
    const kerja: NavItem[] = [{ href: "/todo", label: "To-do", icon: "check" }];
    if (p.fills_daily) kerja.push({ href: "/laporan", label: "Laporan Harian", icon: "send" });
    else kerja.push({ href: "/laporan", label: "Laporan Tim", icon: "send" });
    groups.push({ label: "Kerja Harian", items: kerja });
  }

  groups.push({
    label: "Target",
    items: [
      { href: "/target-kpi", label: "Target KPI", icon: "target" },
      { href: "/target-mingguan", label: "Target Mingguan", icon: "flag" },
    ],
  });

  if (isAdmin || isSosmed) {
    groups.push({
      label: "Konten",
      items: [
        { href: "/kalender", label: "Kalender Konten", icon: "calendar" },
        { href: "/performa", label: "Performa Konten", icon: "chart", soon: true },
      ],
    });
  }

  const tim: NavItem[] = [];
  if (isAdmin || isLeader) {
    tim.push(
      { href: "/anggota", label: "Anggota", icon: "users" },
      { href: "/validasi", label: "Validasi KPI", icon: "badge", soon: true },
      { href: "/scorecard", label: "KPI Scorecard", icon: "grid", soon: true },
    );
  }
  tim.push({ href: "/leaderboard", label: "Leaderboard", icon: "trophy", soon: true });
  groups.push({ label: "Tim & Kinerja", items: tim });

  groups.push({
    label: "Bantuan",
    items: [
      { href: "/panduan", label: "Panduan KPI", icon: "book", soon: true },
      { href: "/pengaturan", label: "Pengaturan", icon: "settings" },
    ],
  });
  return groups;
}

