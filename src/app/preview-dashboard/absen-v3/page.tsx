import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { addDays, todayWib } from "@/lib/date";
import { previewRoleHome } from "@/lib/preview-navigation";
import type { DailyReport, Project, Todo } from "@/lib/types";
import { AbsenView, type SosmedGrowth } from "./view";
import "@/components/spv3/theme.css";

export const metadata: Metadata = { title: "Absen", robots: { index: false, follow: false } };

type Daily = { platform: "instagram" | "tiktok"; metric_date: string; followers: number | null };
type Manual = { platform: string; recorded_date: string; followers_count: number; net_growth: number };

/**
 * Absen Leader: rangkuman pekerjaan tim hari ini untuk dilaporkan ke SPV.
 * Hanya SELECT; teks laporan dikirim lewat WhatsApp seperti Laporan Harian.
 */
export default async function AbsenPage({ searchParams }: { searchParams: Promise<{ tema?: string; tim?: string }> }) {
  const { supabase, profile, team, teams } = await getMe();
  const sp = await searchParams;
  if (profile.role === "member") redirect(previewRoleHome(profile.role));
  const tim = profile.role === "super_admin" ? teams.find((t) => t.slug === (sp.tim ?? "sosmed")) ?? team : team;
  const today = todayWib();
  const members = (await visibleMembers(supabase)).filter((m) => !!tim && m.team_id === tim.id);
  const ids = members.map((m) => m.id);
  const isSosmed = tim?.slug === "sosmed";
  const weekAgo = addDays(today, -7);

  const [todosRes, reportsRes, projectsRes, dailyRes, manualRes, postsRes] = await Promise.all([
    ids.length ? supabase.from("todos").select("*").in("user_id", ids).eq("date", today).order("sort_order").returns<Todo[]>() : Promise.resolve({ data: [] as Todo[], error: null }),
    ids.length ? supabase.from("daily_reports").select("*").in("user_id", ids).eq("date", today).returns<DailyReport[]>() : Promise.resolve({ data: [] as DailyReport[], error: null }),
    tim ? supabase.from("projects").select("*").eq("team_id", tim.id).eq("archived", false).neq("status", "selesai").order("deadline", { ascending: true, nullsFirst: false }).limit(30).returns<Project[]>() : Promise.resolve({ data: [] as Project[], error: null }),
    isSosmed ? supabase.from("social_daily").select("platform,metric_date,followers").gte("metric_date", addDays(today, -10)).order("metric_date", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    isSosmed ? supabase.from("follower_metrics").select("platform,recorded_date,followers_count,net_growth").gte("recorded_date", addDays(today, -10)).order("recorded_date", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    isSosmed ? supabase.from("social_posts").select("platform,likes").gte("published_at", `${weekAgo}T00:00:00+07:00`) : Promise.resolve({ data: [], error: null }),
  ]);

  const sosmed: SosmedGrowth[] = isSosmed
    ? (["instagram", "tiktok"] as const).map((platform) => {
        const api = ((dailyRes.data ?? []) as Daily[]).filter((r) => r.platform === platform && r.followers != null);
        const manual = ((manualRes.data ?? []) as Manual[]).filter((r) => r.platform === platform);
        const likes = ((postsRes.data ?? []) as { platform: string; likes: number }[]).filter((r) => r.platform === platform).reduce((a, r) => a + (r.likes ?? 0), 0);
        if (api.length) {
          const [last, prev] = api;
          return { platform, followers: last.followers, growth: prev ? (last.followers ?? 0) - (prev.followers ?? 0) : null, asOf: last.metric_date, source: "api" as const, likes7: likes };
        }
        if (manual.length) return { platform, followers: manual[0].followers_count, growth: manual[0].net_growth, asOf: manual[0].recorded_date, source: "manual" as const, likes7: likes };
        return { platform, followers: null, growth: null, asOf: null, source: null, likes7: likes };
      })
    : [];

  return (
    <AbsenView
      me={profile}
      teamSlug={team?.slug}
      teamName={tim?.name ?? "Tim"}
      teamPicker={profile.role === "super_admin" ? teams.filter((t) => ["sosmed", "marketing"].includes(t.slug)).map((t) => ({ slug: t.slug, name: t.name, active: t.id === tim?.id })) : []}
      today={today}
      members={members}
      todos={todosRes.data ?? []}
      reports={reportsRes.data ?? []}
      projects={projectsRes.data ?? []}
      sosmed={sosmed}
      loadError={Boolean(todosRes.error || reportsRes.error || projectsRes.error)}
      theme={sp.tema === "gelap" ? "dark" : "light"}
    />
  );
}
