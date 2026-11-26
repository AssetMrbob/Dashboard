import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";
import type { AdsSnapshot } from "@/lib/ads-creative";
import { CreativeDashboard } from "./creative-dashboard";

export const metadata = { title: "Performa Creative Marketing" };

type SnapshotMeta = Omit<AdsSnapshot, "rows">;

export default async function CreativePage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { supabase, profile, team } = await getMe();
  if (profile.role !== "super_admin" && team?.slug !== "marketing") {
    return <p role="alert" className="card p-6 text-sm">Performa Creative hanya tersedia untuk tim Marketing.</p>;
  }
  const [members, { data: history, error: historyError }] = await Promise.all([
    visibleMembers(supabase, false),
    supabase.from("ads_creative_snapshots")
      .select("id,period_start,period_end,row_count,imported_at")
      .order("period_end", { ascending: false }).order("imported_at", { ascending: false })
      .limit(30).returns<SnapshotMeta[]>(),
  ]);
  if (historyError?.code === "42P01" || historyError?.code === "PGRST205") {
    return <p role="alert" className="card p-6 text-sm">Database Creative belum disiapkan. Jalankan migrasi 0020 sebelum mengimpor CSV.</p>;
  }
  cekError(historyError, "riwayat Creative");
  const sp = await searchParams;
  const wanted = Number(sp.s);
  const selected = Number.isSafeInteger(wanted) && (history ?? []).some((item) => item.id === wanted) ? wanted : history?.[0]?.id;
  let snapshot: AdsSnapshot | null = null;
  if (selected) {
    const { data, error } = await supabase.from("ads_creative_snapshots")
      .select("id,period_start,period_end,row_count,imported_at,rows")
      .eq("id", selected).single<AdsSnapshot>();
    cekError(error, "snapshot Creative");
    snapshot = data;
  }
  return <CreativeDashboard snapshot={snapshot} history={history ?? []} members={members} canImport={profile.role === "super_admin" || profile.role === "leader"} />;
}
