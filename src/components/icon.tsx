import {
  Home, CheckSquare, Send, Target, Flag, CalendarDays, BarChart3, Users, BadgeCheck,
  LayoutGrid, Trophy, BookOpen, Settings, Camera, Video, FileText, ClipboardCheck, FlaskConical, LayoutDashboard, Sparkles, type LucideIcon,
} from "lucide-react";

const MAP: Record<string, LucideIcon> = {
  home: Home, check: CheckSquare, send: Send, target: Target, flag: Flag,
  calendar: CalendarDays, chart: BarChart3, users: Users, badge: BadgeCheck,
  grid: LayoutGrid, trophy: Trophy, book: BookOpen, settings: Settings,
  instagram: Camera, tiktok: Video, docs: FileText, naskah: FileText, qc: ClipboardCheck,
  flask: FlaskConical, test: FlaskConical, dashboard: LayoutDashboard, sparkles: Sparkles,
};

export function NavIcon({ name, className }: { name: string; className?: string }) {
  const I = MAP[name] ?? Home;
  return <I className={className} strokeWidth={1.75} />;
}
