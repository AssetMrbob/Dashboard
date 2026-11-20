import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import type { Profile } from "@/lib/types";
import { MemberList } from "./member-list";

export default async function AnggotaPage() {
  const { supabase, profile, teams } = await getMe();
  if (profile.role === "member") redirect("/");
  const { data } = await supabase.from("profiles").select("*").order("active", { ascending: false })
    .order("role", { ascending: false }).order("nickname").returns<Profile[]>();
  return <MemberList me={profile} members={data ?? []} teams={teams} />;
}
