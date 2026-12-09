import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { todayWib } from "@/lib/date";
import { cekError } from "@/lib/query-error";
import type { Profile } from "@/lib/types";
import type { MarketingRequest, RequestTracking } from "@/lib/requests";
import { RequestPreview } from "./preview";
import "@/components/spv3/theme.css";

export const metadata = { title: "Marketing Request", robots: { index: false, follow: false } };

export default async function RequestPage({ searchParams }: { searchParams: Promise<{ r?: string; tema?: string; mode?: string; kelola?: string }> }) {
  const { supabase, profile, team, teams } = await getMe();
  const sp = await searchParams;
  const marketing = teams.find((t) => t.slug === "marketing");
  const isMarketing = profile.role === "super_admin" || team?.slug === "marketing";
  const canManage = profile.role === "super_admin" || (profile.role === "leader" && team?.slug === "marketing");
  // Tim Marketing: link ?r=<id> (mis. dari notifikasi) membuka halaman dokumen request. ?kelola=1 membuka dialog crosscheck.
  if (isMarketing && sp.r && /^[0-9a-f-]{36}$/i.test(sp.r) && !sp.kelola) redirect(`/preview-dashboard/request-v3/${sp.r}${sp.tema === "gelap" ? "?tema=gelap" : ""}`);
  const [trackingRes, requestsRes, membersRes, progressRes] = await Promise.all([
    supabase.from("marketing_request_tracking").select("*").order("created_at", { ascending: false }).returns<RequestTracking[]>(),
    isMarketing ? supabase.from("marketing_requests").select("*").order("created_at", { ascending: false }).returns<MarketingRequest[]>() : Promise.resolve({ data: [], error: null }),
    isMarketing && marketing ? supabase.from("profiles").select("*").eq("team_id", marketing.id).eq("active", true).order("nickname").returns<Profile[]>() : Promise.resolve({ data: [], error: null }),
    supabase.from("projects").select("request_id,progress,project_tasks!inner(id)").not("request_id","is",null).returns<{request_id:string;progress:number}[]>(),
  ]);
  cekError(trackingRes.error, "tracking request");
  cekError(requestsRes.error, "request marketing");
  cekError(membersRes.error, "PIC marketing");
  return <RequestPreview key={`${profile.id}-${sp.mode}`} operational={canManage && todoOperationalEnabled(process.env.NODE_ENV,sp.mode)} me={profile} teamSlug={team?.slug} initialTheme={sp.tema === "gelap" ? "dark" : "light"} isMarketing={isMarketing} canManage={canManage} initialRequestId={sp.r ?? null}
    today={todayWib()} projectProgress={Object.fromEntries((progressRes.data??[]).map(p=>[p.request_id,p.progress]))} requests={requestsRes.data ?? []} tracking={trackingRes.data ?? []} members={membersRes.data ?? []} />;
}
