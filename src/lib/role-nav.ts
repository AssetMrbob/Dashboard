import {
  House,
  ListTodo,
  Send,
  Target,
  CalendarDays,
  CalendarClock,
  ShieldCheck,
  ChartNoAxesCombined,
  Megaphone,
  MonitorPlay,
  Radar,
  Users,
  BadgeCheck,
  Trophy,
  ClipboardList,
  ClipboardCheck,
  FileText,
  BookOpen,
  Settings,
  FolderKanban,
  NotebookTabs,
  Cpu,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import { InstagramMark, TikTokMark } from "@/components/spv3/social-icons";
import { CreativeAIMark } from "@/components/creative-ai/logo";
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
      href: "/project",
      label: "Project",
      icon: FolderKanban,
      previewHref: "/preview-dashboard/project-v3",
    },
    { href: "/meeting-ai", label: "Meeting AI", icon: NotebookTabs },
    ...(splitSocial ? [{ href: "/creative-ai", label: "Creative AI", icon: CreativeAIMark, previewHref: "/preview-dashboard/creative-ai" }] : []),
    {
      href: "/laporan",
      label: isMember ? "Laporan Harian" : "Laporan Tim",
      icon: Send,
    },
    ...(isLeader || role === "super_admin" ? [{ href: "/absen", label: "Absen", icon: ClipboardCheck }] : []),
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
    // Staff already reaches the personal Scorecard through Target KPI.
    mainItems.push({ href: "/leaderboard", label: "Leaderboard", icon: Trophy });
    if (isSosmed) {
      mainItems.push({ href: "/kalender", label: "Kalender Konten", icon: CalendarDays });
    }
    mainItems.push({ href: "/qc", label: "Quality Control", icon: ShieldCheck });
    // Semua anggota Sosmed melihat performa akun, bukan hanya Leader.
    if (teamSlug === "sosmed") {
      if (splitSocial) {
        mainItems.push({ href: "/performa-clean?platform=instagram", label: "Performa Instagram", icon: InstagramMark });
        mainItems.push({ href: "/performa-clean?platform=tiktok", label: "Performa TikTok", icon: TikTokMark });
      } else mainItems.push({ href: "/performa-clean", label: "Performa Sosmed", icon: ChartNoAxesCombined });
    }
  }

  const moreItems: NavItemDef[] = [
    { href: "/request", label: "Request", icon: ClipboardList },
    { href: "/naskah", label: "Buat Naskah", icon: FileText },
  ];

  // Performa Marketing: Creative Iklan (Meta CSV + Google/TikTok Ads API) dan YouTube.
  if (role === "super_admin" || teamSlug === "marketing") {
    mainItems.push({ href: "/marketing-calendar", label: "Marketing Calendar", icon: CalendarDays, previewHref: "/preview-dashboard/marketing-calendar" });
    mainItems.push({ href: "/performa/creative", label: "Creative Iklan", icon: Megaphone, previewHref: "/preview-dashboard/creative-v3" });
    mainItems.push({ href: "/performa/youtube", label: "YouTube", icon: MonitorPlay, previewHref: "/preview-dashboard/youtube-v3" });
  }

  if (splitSocial) moreItems.unshift({href:"/booking",label:"Jadwal Take & Booking",icon:CalendarClock});
  if (splitSocial && isLeader) moreItems.unshift({href:"/laporan-harian",label:"Laporan Harian Saya",icon:Send});
  if (!isMember) {
    moreItems.push({ href: "/validasi", label: "Validasi KPI", icon: BadgeCheck });
    moreItems.push({ href: "/leaderboard", label: "Leaderboard", icon: Trophy });
  }

  moreItems.push({ href: "/panduan", label: "Panduan KPI", icon: BookOpen });
  if (role === "super_admin" && splitSocial) moreItems.push({ href: "/ai-usage", label: "AI Control Center", icon: Cpu, previewHref: "/preview-dashboard/ai-usage" });
  if (role === "super_admin" && splitSocial) moreItems.push({ href: "/creative-ai-management", label: "Creative AI Management", icon: SlidersHorizontal, previewHref: "/preview-dashboard/creative-ai-management" });
  moreItems.push({ href: "/pengaturan", label: "Pengaturan", icon: Settings });

  return { mainItems, moreItems };
}
