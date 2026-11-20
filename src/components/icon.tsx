import {
  Home, CheckSquare, Send, Target, Flag, CalendarDays, BarChart3, Users, BadgeCheck,
  LayoutGrid, Trophy, BookOpen, Settings, type LucideIcon,
} from "lucide-react";

const MAP: Record<string, LucideIcon> = {
  home: Home, check: CheckSquare, send: Send, target: Target, flag: Flag,
  calendar: CalendarDays, chart: BarChart3, users: Users, badge: BadgeCheck,
  grid: LayoutGrid, trophy: Trophy, book: BookOpen, settings: Settings,
};

export function NavIcon({ name, className }: { name: string; className?: string }) {
  const I = MAP[name] ?? Home;
  return <I className={className} strokeWidth={1.75} />;
}
