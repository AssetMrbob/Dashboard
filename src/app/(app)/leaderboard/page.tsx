import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";
import { susunPeringkat } from "@/lib/leaderboard";
import { formatDate } from "@/lib/date";
import type { KpiIndicator, KpiRealisasi, Period } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Trophy } from "lucide-react";
import clsx from "clsx";

export const metadata = { title: "Leaderboard" };
const fmt = (n: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(n);

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { supabase, profile, teams } = await getMe();
  const sp = await searchParams;
  const { data: periods, error } = await supabase.from("periods").select("*").order("start_date", { ascending: false }).returns<Period[]>();
  cekError(error, "periode");
  const period = periods?.find((p) => p.id === sp.p) ?? periods?.find((p) => p.status === "berjalan") ?? periods?.[0];

  const members = profile.role === "member" ? [profile] : await visibleMembers(supabase, false);
  const { data: inds, error: e2 } = period
    ? await supabase.from("kpi_indicators").select("*").eq("period_id", period.id).returns<KpiIndicator[]>()
    : { data: [] as KpiIndicator[], error: null };
  cekError(e2, "target KPI");
  const ids = (inds ?? []).map((i) => i.id);
  const { data: real, error: e3 } = ids.length
    ? await supabase.from("kpi_realisasi").select("*").in("indicator_id", ids).returns<KpiRealisasi[]>()
    : { data: [] as KpiRealisasi[], error: null };
  cekError(e3, "realisasi KPI");

  const realMap = new Map((real ?? []).map((r) => [r.indicator_id, r]));
  const tim = new Map(teams.map((t) => [t.id, t.name]));
  const baris = susunPeringkat(members.map((m) => ({
    id: m.id, nama: m.nickname, tim: m.team_id ? tim.get(m.team_id) ?? "" : "Admin",
    indikator: (inds ?? []).filter((i) => i.user_id === m.id).map((i) => {
      const r = realMap.get(i.id);
      return { weight: Number(i.weight), target: Number(i.target), direction: i.direction,
               realisasi: r ? Number(r.nilai) : null, valid: r?.status === "valid" };
    }),
  })));

  return (
    <div>
      <PageHeader title="Leaderboard" subtitle={period
        ? `Periode ${formatDate(period.start_date)} – ${formatDate(period.end_date, { day: "numeric", month: "short", year: "numeric" })}. Hanya realisasi yang sudah valid dihitung.`
        : "Belum ada periode."} />
      <div className="card overflow-hidden">
        {baris.length === 0 ? (
          <div className="text-center py-12 px-4"><Trophy className="size-8 mx-auto text-muted mb-2" />
            <p className="text-sm text-muted">Belum ada target KPI yang bisa diperingkat di periode ini.</p></div>
        ) : (
          <ol className="divide-y divide-line">
            {baris.map((b) => (
              <li key={b.id} className={clsx("px-5 py-3 flex items-center gap-4", b.id === profile.id && "bg-kobalt-soft")}>
                <span className="w-8 text-lg font-extrabold tabular-nums">{b.peringkat}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{b.nama}{b.id === profile.id && <span className="text-muted font-normal"> (saya)</span>}</div>
                  <div className="text-xs text-muted">{b.tim} · {b.valid}/{b.total} indikator valid</div>
                </div>
                <span className="text-xl font-extrabold tabular-nums">{fmt(b.skor)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
      {profile.role === "member" && <p className="text-xs text-muted mt-3">Kamu hanya melihat skormu sendiri. Peringkat semua tim dilihat oleh leader dan Bayu.</p>}
    </div>
  );
}
