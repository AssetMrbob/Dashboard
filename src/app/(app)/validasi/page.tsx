import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { cekError } from "@/lib/query-error";
import type { KpiIndicator, KpiRealisasi, Period } from "@/lib/types";
import { AntreanValidasi, type ItemValidasi } from "./antrean";

export const metadata = { title: "Validasi KPI" };

export default async function ValidasiPage() {
  const { supabase, profile } = await getMe();
  if (profile.role === "member") redirect("/scorecard");

  const { data: real, error } = await supabase.from("kpi_realisasi").select("*")
    .in("status", ["diajukan", "valid", "ditolak"])
    .order("updated_at", { ascending: false }).limit(200).returns<KpiRealisasi[]>();
  cekError(error, "realisasi KPI");
  const list = real ?? [];

  const indIds = [...new Set(list.map((r) => r.indicator_id))];
  const { data: inds, error: e2 } = indIds.length
    ? await supabase.from("kpi_indicators").select("*").in("id", indIds).returns<KpiIndicator[]>()
    : { data: [] as KpiIndicator[], error: null };
  cekError(e2, "indikator KPI");
  const periodIds = [...new Set((inds ?? []).map((i) => i.period_id))];
  const { data: periods, error: e3 } = periodIds.length
    ? await supabase.from("periods").select("*").in("id", periodIds).returns<Period[]>()
    : { data: [] as Period[], error: null };
  cekError(e3, "periode");
  const userIds = [...new Set(list.map((r) => r.user_id))];
  const { data: people, error: e4 } = userIds.length
    ? await supabase.from("profiles").select("id,nickname,job_title,avatar_url").in("id", userIds)
    : { data: [], error: null };
  cekError(e4, "anggota");

  const indMap = new Map((inds ?? []).map((i) => [i.id, i]));
  const perMap = new Map((periods ?? []).map((p) => [p.id, p]));
  const orang = new Map((people ?? []).map((p: { id: string; nickname: string; job_title: string; avatar_url: string | null }) => [p.id, p]));

  const items: ItemValidasi[] = list.flatMap((r) => {
    const ind = indMap.get(r.indicator_id);
    if (!ind) return [];
    const per = perMap.get(ind.period_id);
    const p = orang.get(r.user_id);
    return [{
      r, ind, nama: p?.nickname ?? "?",
      avatar: p?.avatar_url ?? null,
      jobTitle: p?.job_title ?? null,
      periode: per ? `${per.start_date} – ${per.end_date}` : "",
      milikSendiri: r.user_id === profile.id,
    }];
  });

  return <AntreanValidasi items={items} adalahAdmin={profile.role === "super_admin"} />;
}
