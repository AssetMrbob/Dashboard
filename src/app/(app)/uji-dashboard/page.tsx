import type { Metadata } from "next";
import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { loadDashboard } from "@/lib/dashboard";
import { AntiSlopDashboardClient } from "./dashboard-client";

export const metadata: Metadata = {
  title: "Uji Dashboard Anti-Slop • Creative Dashboard",
  description: "Uji coba antarmuka dashboard berorientasi keputusan dan bebas dari template AI slop",
};

export default async function UjiDashboardPage() {
  const { supabase, profile, teams } = await getMe();
  const isAdmin = profile.role === "super_admin";
  const members = await visibleMembers(supabase);
  const d = await loadDashboard(supabase, members, teams);

  const names: [string, { nickname: string; avatar: string | null }][] = members.map((m) => [
    m.id,
    { nickname: m.nickname, avatar: m.avatar_url },
  ]);

  return (
    <AntiSlopDashboardClient
      profile={profile}
      isAdmin={isAdmin}
      today={d.today}
      period={d.period}
      elapsedDays={d.elapsed.length}
      totalWorkdays={d.workdays.length}
      stats={d.stats}
      pendingCount={d.pending}
      trend={d.trend}
      activity={d.activity}
      names={names}
    />
  );
}
