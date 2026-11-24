import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { QcDashboard } from "./qc-dashboard";

export const metadata = { title: "Quality Control (QC)" };

export default async function QcPage() {
  const { supabase, profile } = await getMe();
  const members = await visibleMembers(supabase, false);

  return <QcDashboard me={profile} members={members} />;
}
