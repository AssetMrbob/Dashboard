import type { Profile, Team } from "@/lib/types";

export type NavItem = { href: string; label: string; icon: string; phase?: number };
export type NavGroup = { label: string; items: NavItem[] };

/** Menu sesuai role (BLUEPRINT bagian 7). `phase` = belum dibangun → halaman placeholder. */
export function buildNav(p: Profile, team: Team | null): NavGroup[] {
  const isAdmin = p.role === "super_admin";
  const isLeader = p.role === "leader";
  const isSosmed = team?.slug === "sosmed";
  const groups: NavGroup[] = [];

  groups.push({
    label: "Utama",
    items: [{ href: "/", label: isAdmin || isLeader ? "Dashboard Tim" : "Dashboard Saya", icon: "home" }],
  });

  if (p.fills_daily) {
    groups.push({
      label: "Kerja Harian",
      items: [
        { href: "/todo", label: "To-do", icon: "check" },
        { href: "/laporan", label: "Laporan Harian", icon: "send" },
      ],
    });
  }

  groups.push({
    label: "Target",
    items: [
      { href: "/target-kpi", label: "Target KPI", icon: "target" },
      { href: "/target-mingguan", label: "Target Mingguan", icon: "flag", phase: 3 },
    ],
  });

  if (isAdmin || isSosmed) {
    groups.push({
      label: "Konten",
      items: [
        { href: "/kalender", label: "Kalender Konten", icon: "calendar", phase: 4 },
        { href: "/performa", label: "Performa Konten", icon: "chart", phase: 5 },
      ],
    });
  }

  const tim: NavItem[] = [];
  if (isAdmin || isLeader) {
    tim.push(
      { href: "/anggota", label: "Anggota", icon: "users" },
      { href: "/validasi", label: "Validasi KPI", icon: "badge", phase: 6 },
      { href: "/scorecard", label: "KPI Scorecard", icon: "grid", phase: 6 },
    );
  }
  tim.push({ href: "/leaderboard", label: "Leaderboard", icon: "trophy", phase: 6 });
  groups.push({ label: "Tim & Kinerja", items: tim });

  groups.push({
    label: "Bantuan",
    items: [
      { href: "/panduan", label: "Panduan KPI", icon: "book", phase: 6 },
      { href: "/pengaturan", label: "Pengaturan", icon: "settings" },
    ],
  });
  return groups;
}

export function canAccessPath(path: string, groups: NavGroup[]) {
  if (path === "/") return true;
  return groups.some((g) => g.items.some((i) => i.href !== "/" && path.startsWith(i.href)));
}
