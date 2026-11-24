import { getMe } from "@/lib/auth";
import type { QcItem, QcRound } from "@/lib/qc";
import { QcDashboard, type LeaderOption } from "./qc-dashboard";

export const metadata = { title: "Quality Control (QC)" };

export default async function QcPage() {
  const { supabase, profile } = await getMe();
  const [itemsRes, leadersRes] = await Promise.all([
    supabase
      .from("qc_items")
      .select("*, rounds:qc_rounds(*)")
      .order("created_at", { ascending: false })
      .limit(300),
    supabase.rpc("qc_leader_options"),
  ]);

  const items = ((itemsRes.data ?? []) as QcItem[]).map((i) => ({
    ...i,
    rounds: [...((i.rounds ?? []) as QcRound[])].sort((a, b) => a.round_no - b.round_no),
  }));
  const leaders = (leadersRes.data ?? []) as LeaderOption[];
  const gagal = Boolean(itemsRes.error);

  return <QcDashboard me={profile} items={items} leaders={leaders} loadError={gagal} />;
}
