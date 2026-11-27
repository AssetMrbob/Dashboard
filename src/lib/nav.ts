import type { Profile, Team } from "@/lib/types";

export type NavItem = { href: string; label: string; icon: string; soon?: boolean; disabled?: boolean; children?: NavItem[] };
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
      { href: "/request", label: "Request Marketing", icon: "calendar" },
    ],
  });

  if (isAdmin || isSosmed) {
    groups.push({
      label: "Konten",
      items: [
        { href: "/kalender", label: "Kalender Konten", icon: "calendar" },
        { href: "/naskah", label: "Buat Naskah", icon: "naskah" },
        { href: "/qc", label: "Quality Control (QC)", icon: "qc" },
      ],
    });
    groups.push({
      label: "Sosmed",
      items: [
        { href: "/performa-clean", label: "Sosmed Clean (Nexus)", icon: "sparkles" },
        { href: "/performa/overview", label: "Ringkasan Sosmed", icon: "dashboard" },
        ...(["instagram", "tiktok"] as const).map((platform) => ({
          href: `/performa/${platform}`,
          label: platform === "instagram" ? "Instagram" : "TikTok",
          icon: platform,
          children: [
            { href: `/performa/${platform}`, label: "Performa", icon: "grid" },
            { href: `/performa/${platform}/kompetitor`, label: "Kompetitor", icon: "users" },
            { href: `/performa/${platform}/komentar`, label: "Komentar", icon: "send" },
            { href: `/performa/${platform}/dm`, label: "DM", icon: "send" },
            { href: `/performa/${platform}/explore-insights`, label: "Explore Insights · segera hadir", icon: "flask", disabled: true },
          ],
        })),
      ],
    });
  } else {
    groups.push({
      label: "Kreatif & QC",
      items: [
        { href: "/naskah", label: "Buat Naskah", icon: "naskah" },
        { href: "/qc", label: "Quality Control (QC)", icon: "qc" },
      ],
    });
  }

  if (isAdmin || team?.slug === "marketing") {
    groups.push({ label: "Performa Marketing", items: [
      { href: "/performa/creative", label: "Creative Iklan", icon: "dashboard" },
    ] });
  }

  const tim: NavItem[] = [];
  if (isAdmin || isLeader) {
    tim.push(
      { href: "/anggota", label: "Anggota", icon: "users" },
      { href: "/validasi", label: "Validasi KPI", icon: "badge" },
    );
  }
  tim.push(
    { href: "/scorecard", label: "KPI Scorecard", icon: "grid" },
    { href: "/leaderboard", label: "Leaderboard", icon: "trophy" },
  );
  groups.push({ label: "Tim & Kinerja", items: tim });

  groups.push({
    label: "Bantuan & Uji",
    items: [
      { href: "/panduan", label: "Panduan KPI", icon: "book" },
      { href: "/pengaturan", label: "Pengaturan", icon: "settings" },
      { href: "/uji-dashboard", label: "Uji Dashboard (Task Dasher)", icon: "dashboard" },
      { href: "/uji-login", label: "Uji Login (Anti-Slop)", icon: "flask" },
    ],
  });
  return groups;
}

