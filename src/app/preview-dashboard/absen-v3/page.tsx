import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadAbsences } from "@/lib/absences";
import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { addDays, todayWib, workdaysBetween } from "@/lib/date";
import { previewRoleHome } from "@/lib/preview-navigation";
import { effectiveFollowerTarget, isFollowerTarget } from "@/lib/follower-target-yoy";
import { loadFollowerBaseline } from "@/lib/follower-target-yoy-server";
import { ringkasFollowers, ringkasLikes, type CatatanAkun } from "@/lib/absen-sosmed";
import type { DailyReport, KpiIndicator, Period, Project, Todo } from "@/lib/types";
import { AbsenView, type SosmedCard } from "./view";
import { loadPublicationStates } from "@/lib/smo-publication";
import type { AbsenScriptMeta } from "@/lib/absen-output-summary";
import "@/components/spv3/theme.css";

export const metadata: Metadata = { title: "Absen", robots: { index: false, follow: false } };

const TARGET_LIKES_DEFAULT = 100000;

/**
 * Absen Leader: rangkuman pekerjaan tim per tanggal untuk dilaporkan ke SPV.
 * Teks laporan dikirim lewat WhatsApp seperti Laporan Harian.
 */
export default async function AbsenPage({ searchParams }: { searchParams: Promise<{ tema?: string; tim?: string; tanggal?: string }> }) {
  const { supabase, profile, team, teams } = await getMe();
  const sp = await searchParams;
  if (profile.role === "member") redirect(previewRoleHome(profile.role));
  const tim = profile.role === "super_admin" ? teams.find((t) => t.slug === (sp.tim ?? "sosmed")) ?? team : team;
  const today = todayWib();
  const date = sp.tanggal && /^\d{4}-\d{2}-\d{2}$/.test(sp.tanggal) && sp.tanggal <= today ? sp.tanggal : today;
  const members = (await visibleMembers(supabase)).filter((m) => !!tim && m.team_id === tim.id);
  const ids = members.map((m) => m.id);
  const isSosmed = tim?.slug === "sosmed";

  const { data: periods } = await supabase.from("periods").select("*").order("start_date", { ascending: false }).returns<Period[]>();
  const period = (periods ?? []).find((p) => p.start_date <= date && date <= p.end_date) ?? null;
  const mulai = period?.start_date ?? addDays(date, -27);

  const [todosRes, reportsRes, projectsRes, fmRes, postsRes, kpiRes] = await Promise.all([
    ids.length ? supabase.from("todos").select("*").in("user_id", ids).eq("date", date).order("sort_order").returns<Todo[]>() : Promise.resolve({ data: [] as Todo[], error: null }),
    ids.length ? supabase.from("daily_reports").select("*").in("user_id", ids).eq("date", date).returns<DailyReport[]>() : Promise.resolve({ data: [] as DailyReport[], error: null }),
    tim ? supabase.from("projects").select("*").eq("team_id", tim.id).eq("archived", false).neq("status", "selesai").order("deadline", { ascending: true, nullsFirst: false }).limit(30).returns<Project[]>() : Promise.resolve({ data: [] as Project[], error: null }),
    isSosmed ? supabase.from("follower_metrics").select("platform,recorded_date,followers_count,net_growth,sumber,catatan,likes_count").gte("recorded_date", addDays(mulai, -60)).lte("recorded_date", date).returns<CatatanAkun[]>() : Promise.resolve({ data: [] as CatatanAkun[], error: null }),
    isSosmed ? supabase.from("social_posts").select("platform,likes").eq("platform", "tiktok").gte("published_at", `${mulai}T00:00:00+07:00`).lte("published_at", `${date}T23:59:59+07:00`) : Promise.resolve({ data: [], error: null }),
    isSosmed && period ? supabase.from("kpi_indicators").select("*").eq("period_id", period.id).returns<KpiIndicator[]>() : Promise.resolve({ data: [] as KpiIndicator[], error: null }),
  ]);

  // Kolom likes_count datang dari migrasi 20261208110000; bila belum dipasang, baca tanpa kolom itu.
  let fmRows = fmRes.data ?? [];
  if (isSosmed && fmRes.error) {
    const { data } = await supabase.from("follower_metrics").select("platform,recorded_date,followers_count,net_growth,sumber,catatan").gte("recorded_date", addDays(mulai, -60)).lte("recorded_date", date).returns<CatatanAkun[]>();
    fmRows = data ?? [];
  }

  let sosmed: SosmedCard[] = [];
  if (isSosmed) {
    const rows = fmRows;
    const kpi = kpiRes.data ?? [];
    const leaderId = tim?.leader_id;
    const igInd = kpi.filter((k) => k.user_id === leaderId && isFollowerTarget(k));
    let igTarget: number | null = null;
    if (igInd.length === 1) {
      const t = Number(effectiveFollowerTarget(igInd[0], await loadFollowerBaseline(supabase, period)).target);
      igTarget = Number.isFinite(t) && t > 0 ? t : null;
    }
    const likesInd = kpi.filter((k) => /likes tiktok/i.test(k.name)).map((k) => Number(k.target)).filter((t) => t > 0);
    const likesVideo = ((postsRes.data ?? []) as { likes: number | null }[]).reduce((a, r) => a + (r.likes ?? 0), 0);
    sosmed = [
      { platform: "instagram", metric: "followers", target: igTarget, ...ringkasFollowers(rows, "instagram", date, mulai) },
      { platform: "tiktok", metric: "likes", target: likesInd.length ? Math.max(...likesInd) : TARGET_LIKES_DEFAULT, ...ringkasLikes(rows, "tiktok", date, mulai, likesVideo) },
    ];
  }

  const linkedTodoIds=(todosRes.data??[]).filter(t=>t.done&&!!t.work_url?.includes("/naskah-bersama/")).map(t=>t.id);
  const scriptMetadata: AbsenScriptMeta[]=[];
  let scriptMetadataError=false;
  for(let offset=0;offset<linkedTodoIds.length;offset+=500){
    const result=await supabase.rpc("absen_todo_script_metadata",{p_todo_ids:linkedTodoIds.slice(offset,offset+500)}).returns<AbsenScriptMeta[]>();
    if(result.error)scriptMetadataError=true;
    else if(Array.isArray(result.data))scriptMetadata.push(...result.data);
    else if(result.data!==null)scriptMetadataError=true;
  }
  const publicationStates=await loadPublicationStates(supabase,(todosRes.data??[]).flatMap(t=>t.publication_content_id?[t.publication_content_id]:[]));
  const absences = await loadAbsences(supabase, ids, date, date);
  const dates = workdaysBetween(addDays(today, -41), today).reverse();
  if (!dates.includes(date)) dates.unshift(date);

  return (
    <AbsenView
      me={profile}
      teamSlug={team?.slug}
      timSlug={tim?.slug ?? ""}
      teamName={tim?.name ?? "Tim"}
      teamPicker={profile.role === "super_admin" ? teams.filter((t) => ["sosmed", "marketing"].includes(t.slug)).map((t) => ({ slug: t.slug, name: t.name, active: t.id === tim?.id })) : []}
      today={today}
      date={date}
      dates={dates}
      periodStart={mulai}
      members={members}
      todos={todosRes.data ?? []}
      publicationStates={publicationStates}
      scriptMetadata={scriptMetadata}
      scriptMetadataError={scriptMetadataError}
      reports={reportsRes.data ?? []}
      absences={absences}
      projects={projectsRes.data ?? []}
      sosmed={sosmed}
      sosmedRows={fmRows}
      loadError={Boolean(todosRes.error || reportsRes.error || projectsRes.error)}
      theme={sp.tema === "gelap" ? "dark" : "light"}
    />
  );
}
