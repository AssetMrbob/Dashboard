import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { cekError } from "@/lib/query-error";
import { formatDate } from "@/lib/date";
import { grade, skorAkhir, skorIndikator, skorKpi } from "@/lib/skor";
import type { KpiIndicator, KpiRealisasi, Period, Profile } from "@/lib/types";
import { CetakTombol } from "./cetak-tombol";

export const metadata = { title: "Rapor KPI" };
const fmt = (n: number, d = 1) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);

export default async function RaporPage({ searchParams }: { searchParams: Promise<{ u?: string; p?: string }> }) {
  const { supabase, profile } = await getMe();
  const sp = await searchParams;
  const uid = sp.u ?? profile.id;

  // RLS menentukan siapa yang boleh dibaca; bila tidak boleh, profil tidak ditemukan.
  const { data: user } = await supabase.from("profiles").select("*").eq("id", uid).maybeSingle<Profile>();
  // Tanpa ?p=, pakai periode berjalan (bukan periode "akan datang" yang tanggalnya paling baru).
  const { data: periods, error } = sp.p
    ? await supabase.from("periods").select("*").eq("id", sp.p).returns<Period[]>()
    : await supabase.from("periods").select("*").order("start_date", { ascending: false }).limit(3).returns<Period[]>();
  cekError(error, "periode");
  const period = periods?.find((p) => p.status === "berjalan") ?? periods?.find((p) => p.status !== "akan_datang") ?? periods?.[0];
  if (!user || !period) notFound();

  const { data: inds, error: e2 } = await supabase.from("kpi_indicators").select("*")
    .eq("user_id", user.id).eq("period_id", period.id).order("sort_order").returns<KpiIndicator[]>();
  cekError(e2, "target KPI");
  const ids = (inds ?? []).map((i) => i.id);
  const { data: real, error: e3 } = ids.length
    ? await supabase.from("kpi_realisasi").select("*").in("indicator_id", ids).returns<KpiRealisasi[]>()
    : { data: [] as KpiRealisasi[], error: null };
  cekError(e3, "realisasi KPI");
  const rm = new Map((real ?? []).map((r) => [r.indicator_id, r]));

  // Rapor resmi hanya memakai realisasi yang sudah valid.
  const rows = (inds ?? []).map((i) => {
    const r = rm.get(i.id);
    const valid = r?.status === "valid";
    const x = { weight: Number(i.weight), target: Number(i.target), direction: i.direction, realisasi: valid && r ? Number(r.nilai) : null };
    return { i, r, valid, x, skor: skorIndikator(x), akhir: skorAkhir(x) };
  });
  const total = skorKpi(rows.map((r) => r.x));
  const g = grade(total);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-4 print:hidden"><h1 className="text-2xl font-extrabold">Rapor KPI</h1><CetakTombol /></div>
      <div className="card p-6 print:shadow-none print:border-0">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div>
            <div className="text-xs text-muted">Rapor KPI</div>
            <div className="text-2xl font-extrabold">{user.full_name}</div>
            <div className="text-sm text-muted">{user.job_title} · Periode {formatDate(period.start_date)} – {formatDate(period.end_date, { day: "numeric", month: "short", year: "numeric" })}</div>
          </div>
          <div className="text-right">
            <div className="text-4xl font-extrabold">{fmt(total)}</div>
            <div className="text-sm">{g ? `Grade ${g}` : "Tanpa grade"}</div>
          </div>
        </div>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-muted border-b border-line">
            <th className="py-2 pr-2">Indikator</th><th className="py-2 px-2 text-right">Bobot</th><th className="py-2 px-2 text-right">Target</th>
            <th className="py-2 px-2 text-right">Realisasi</th><th className="py-2 px-2 text-right">Skor</th><th className="py-2 pl-2 text-right">Skor akhir</th></tr></thead>
          <tbody>
            {rows.map(({ i, r, valid, skor, akhir }) => (
              <tr key={i.id} className="border-b border-line align-top">
                <td className="py-2 pr-2">{i.name}{r && !valid && <span className="block text-xs text-kunyit">belum valid, tidak dihitung</span>}</td>
                <td className="py-2 px-2 text-right tabular-nums">{fmt(Number(i.weight), 2)}%</td>
                <td className="py-2 px-2 text-right tabular-nums">{fmt(Number(i.target), 2)}</td>
                <td className="py-2 px-2 text-right tabular-nums">{valid && r ? fmt(Number(r.nilai), 2) : "–"}</td>
                <td className="py-2 px-2 text-right tabular-nums">{skor === null ? "–" : fmt(skor)}</td>
                <td className="py-2 pl-2 text-right tabular-nums font-medium">{fmt(akhir, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-muted mt-4">Hanya realisasi berstatus valid yang dihitung. Dicetak {formatDate(new Date().toISOString().slice(0, 10), { day: "numeric", month: "long", year: "numeric" })}.</p>
      </div>
    </div>
  );
}
