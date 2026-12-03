import {
  House,
  ListTodo,
  Send,
  Target,
  CalendarDays,
  CalendarClock,
  ShieldCheck,
  ChartNoAxesCombined,
  Radar,
  Users,
  BadgeCheck,
  Trophy,
  Flag,
  ClipboardList,
  FileText,
  BookOpen,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { InstagramMark, TikTokMark } from "@/components/spv3/social-icons";
import type { Role } from "@/lib/types";

export type NavItemDef = {
  href: string;
  label: string;
  icon: LucideIcon;
  previewHref?: string;
  roles?: Role[];
  teams?: ("sosmed" | "marketing")[];
};

export function getRoleNavItems(role: Role = "super_admin", teamSlug?: string, splitSocial = false) {
  const isMember = role === "member";
  const isLeader = role === "leader";
  const isSosmed = !teamSlug || teamSlug === "sosmed";

  const mainItems: NavItemDef[] = [
    {
      href: "/",
      label: isMember ? "Dashboard Saya" : "Dashboard Tim",
      icon: House,
      previewHref: isMember
        ? "/preview-dashboard/staff-v3"
        : isLeader
        ? "/preview-dashboard/leader-v3"
        : "/preview-dashboard/spv-v3",
    },
    {
      href: "/todo",
      label: "To-do",
      icon: ListTodo,
      previewHref: "/preview-dashboard/todo-v3",
    },
    {
      href: "/laporan",
      label: isMember ? "Laporan Harian" : "Laporan Tim",
      icon: Send,
    },
    {
      href: "/target-kpi",
      label: "Target KPI",
      icon: Target,
    },
  ];

  if (!isMember) {
    if (isSosmed) {
      mainItems.push({ href: "/kalender", label: "Kalender Konten", icon: CalendarDays });
    }
    mainItems.push({ href: "/qc", label: "Quality Control", icon: ShieldCheck });
    if (isSosmed) {
      if (splitSocial) {
        mainItems.push({ href: "/performa-clean?platform=instagram", label: "Performa Instagram", icon: InstagramMark });
        mainItems.push({ href: "/performa-clean?platform=tiktok", label: "Performa TikTok", icon: TikTokMark });
      } else mainItems.push({ href: "/performa-clean", label: "Performa Sosmed", icon: ChartNoAxesCombined });
    }
    if (splitSocial && role === "super_admin") mainItems.push({ href: "/preview-dashboard/trend-radar", label: "Trend Radar", icon: Radar });
    mainItems.push({ href: "/anggota", label: "Anggota", icon: Users });
    mainItems.push({ href: "/scorecard", label: "KPI Scorecard", icon: BadgeCheck });
  } else {
    mainItems.push({ href: "/scorecard", label: "KPI Scorecard", icon: BadgeCheck });
    mainItems.push({ href: "/leaderboard", label: "Leaderboard", icon: Trophy });
    if (isSosmed) {
      mainItems.push({ href: "/kalender", label: "Kalender Konten", icon: CalendarDays });
    }
    mainItems.push({ href: "/qc", label: "Quality Control", icon: ShieldCheck });
  }

  const moreItems: NavItemDef[] = [
    { href: "/target-mingguan", label: "Target Mingguan", icon: Flag },
    { href: "/request", label: "Request Marketing", icon: ClipboardList },
    { href: "/naskah", label: "Buat Naskah", icon: FileText },
  ];

  if (splitSocial) moreItems.unshift({href:"/booking",label:"Jadwal Take & Booking",icon:CalendarClock});
  if (splitSocial && isLeader) moreItems.unshift({href:"/laporan-harian",label:"Laporan Harian Saya",icon:Send});
  if (!isMember) {
    moreItems.push({ href: "/validasi", label: "Validasi KPI", icon: BadgeCheck });
    moreItems.push({ href: "/leaderboard", label: "Leaderboard", icon: Trophy });
  }

  moreItems.push({ href: "/panduan", label: "Panduan KPI", icon: BookOpen });
  moreItems.push({ href: "/pengaturan", label: "Pengaturan", icon: Settings });

  return { mainItems, moreItems };
}


/** Presentation groups for existing V3 routes. No permission changes. */
export function getRoleNavGroups(role: Role = "super_admin", teamSlug?: string, splitSocial = false) {
  const { mainItems, moreItems } = getRoleNavItems(role, teamSlug, splitSocial);
  const items = [...mainItems, ...moreItems];
  const definitions = [
    { id: "utama", title: "Utama", hrefs: ["/"] },
    { id: "harian", title: "Kerja Harian", hrefs: ["/todo", "/laporan", "/laporan-harian"] },
    { id: "target", title: "Target", hrefs: ["/target-kpi", "/target-mingguan", "/request"] },
    { id: "konten", title: "Konten & QC", hrefs: ["/kalender", "/booking", "/naskah", "/qc"] },
    { id: "sosmed", title: "Sosmed", hrefs: ["/performa-clean", "/performa-clean?platform=instagram", "/performa-clean?platform=tiktok", "/preview-dashboard/trend-radar"] },
    { id: "tim", title: "Tim & Kinerja", hrefs: ["/anggota", "/validasi", "/scorecard", "/leaderboard"] },
    { id: "bantuan", title: "Bantuan & Pengaturan", hrefs: ["/panduan", "/pengaturan"] },
  ];
  const groups = definitions.map(({ id, title, hrefs }) => ({
    id, title,
    items: hrefs.flatMap(href => items.filter(item => item.href === href)),
  })).filter(group => group.items.length > 0);
  const assigned = new Set(groups.flatMap(group => group.items.map(item => item.href)));
  const remaining = items.filter(item => !assigned.has(item.href));
  // Future routes remain visible in the scroll area even before categorization.
  if (remaining.length) groups.push({ id: "tambahan", title: "Menu Tambahan", items: remaining });
  return groups;
}
