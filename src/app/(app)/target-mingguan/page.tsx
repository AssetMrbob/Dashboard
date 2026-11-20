import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { todayWib } from "@/lib/date";
import type { Profile, Project } from "@/lib/types";
import { Board } from "./board";

export default async function TargetMingguanPage({ searchParams }: { searchParams: Promise<{ u?: string }> }) {
  const { supabase, profile } = await getMe();
  const sp = await searchParams;
  const members: Profile[] = profile.role === "member" ? [profile] : await visibleMembers(supabase, false);
  const filterUser = members.some((m) => m.id === sp.u) ? sp.u! : profile.role === "member" ? profile.id : "semua";

  let q = supabase.from("projects")
    .select("id,user_id,team_id,title,status,progress,kind,deadline,completed_at,target_value,actual_value,target_unit,approval,icon,sort_order,updated_at")
    .order("sort_order", { ascending: true });
  if (filterUser !== "semua") q = q.eq("user_id", filterUser);
  const { data } = await q.returns<Project[]>();

  return (
    <Board
      key={filterUser}
      me={profile}
      members={members}
      filterUser={filterUser}
      initial={data ?? []}
      today={todayWib()}
    />
  );
}
