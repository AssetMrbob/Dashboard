import clsx from "clsx";
import Link from "next/link";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "@fontsource/poppins/800.css";
import "@fontsource/poppins/900.css";
import { Crown, Medal, Trophy, Users, Gauge, BadgeCheck, TrendingUp } from "lucide-react";
import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";
import { susunPeringkat, type BarisPeringkat } from "@/lib/leaderboard";
import { grade } from "@/lib/skor";
import { formatDate } from "@/lib/date";
import type { KpiIndicator, KpiRealisasi, Period, Profile } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { PeriodSelect } from "./period-select";

export const metadata = { title: "Leaderboard" };
const fmt = (n: number, d = 1) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);

/** Warna skor mengikuti grade rapor (A/B hijau, C oranye, di bawahnya merah); selalu disertai huruf grade. */
function nada(skor: number): { warna: string; grade: string } {
  const g = grade(skor);
  if (g === "A" || g === "B") return { warna: "var(--lb-ok)", grade: g };
  if (g === "C") return { warna: "var(--lb-mid)", grade: g };
  if (skor > 0) return { warna: "var(--lb-bad)", grade: "–" };
  return { warna: "var(--muted)", grade: "–" };
}

function Stat({ icon: Icon, label, value, sub, warna }: { icon: typeof Users; label: string; value: string; sub?: string; warna: string }) {
  return (
    <li className="glass p-4 min-w-0">
      <div className="lb-stat-bar" style={{ background: warna }} aria-hidden />
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted">
        <Icon className="size-3.5" aria-hidden />{label}
      </div>
      <div className="mt-2 text-[30px] leading-none font-black tracking-tight tabular-nums">{value}</div>
      {sub && <div className="mt-1.5 text-xs text-muted">{sub}</div>}
    </li>
  );
}

type Orang = BarisPeringkat & { avatar: string | null; slug: string | null; saya: boolean };

const warnaSkor = (skor: number) => nada(skor).warna;
const inisial = (nama: string) => nama.slice(0, 2).toUpperCase();

/** Foto bila ada; kalau tidak, inisial di atas warna tema (bukan emoji). */
function Foto({ o, ukuran }: { o: Orang; ukuran: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (o.avatar) return <img src={o.avatar} alt={o.nama} />;
  return <div className="grid place-items-center font-black bg-kobalt-soft text-kobalt" style={{ fontSize: ukuran }}>{inisial(o.nama)}</div>;
}

function Podium({ top, href }: { top: Orang[]; href: (id: string) => string }) {
  // Urutan tampil: juara 2, juara 1, juara 3 (juara 1 di tengah).
  const susunan = [top[1], top[0], top[2]].filter(Boolean) as Orang[];
  return (
    <ol className={clsx("lb-podium", top.length === 1 && "n1", top.length === 2 && "n2")} aria-label="Tiga peringkat teratas">
      {susunan.map((o) => {
        const rank = top.indexOf(o) + 1;
        return (
          <li key={o.id} className="contents">
            <Link href={href(o.id)} className={`podium-col rank-${rank}`}>
              <div className="podium-avatar-wrap">
                <div className="podium-medal" aria-hidden>{rank === 1 ? <Crown className="size-full" fill="currentColor" /> : <Medal className="size-full" fill="currentColor" />}</div>
                <div className="podium-avatar"><Foto o={o} ukuran={rank === 1 ? 28 : rank === 2 ? 22 : 20} /></div>
              </div>
              <div className="podium-name-label"><span className="sr-only">Peringkat {rank}: </span>{o.nama}</div>
              <div className="podium-pillar">
                <div className="pillar-rate">{fmt(o.skor)}</div>
                <div className="pillar-rate-label">Skor KPI</div>
              </div>
              <div className="podium-platform" />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { supabase, profile, teams } = await getMe();
  const sp = await searchParams;
  const { data: periods, error } = await supabase.from("periods").select("*").order("start_date", { ascending: false }).returns<Period[]>();
  cekError(error, "periode");
  const period = periods?.find((p) => p.id === sp.p) ?? periods?.find((p) => p.status === "berjalan") ?? periods?.[0];

  const members: Profile[] = profile.role === "member" ? [profile] : await visibleMembers(supabase, false);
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
  const tim = new Map(teams.map((t) => [t.id, t]));
  const orangMap = new Map(members.map((m) => [m.id, m]));
  const baris = susunPeringkat(members.map((m) => ({
    id: m.id, nama: m.nickname, tim: m.team_id ? tim.get(m.team_id)?.name ?? "" : "Admin",
    indikator: (inds ?? []).filter((i) => i.user_id === m.id).map((i) => {
      const r = realMap.get(i.id);
      return { weight: Number(i.weight), target: Number(i.target), direction: i.direction,
               realisasi: r ? Number(r.nilai) : null, valid: r?.status === "valid" };
    }),
  })));

  const semua: Orang[] = baris.map((b) => {
    const m = orangMap.get(b.id);
    return { ...b, avatar: m?.avatar_url ?? null, slug: m?.team_id ? tim.get(m.team_id)?.slug ?? null : null, saya: b.id === profile.id };
  });
  const berskor = semua.filter((o) => o.skor > 0);
  const top = berskor.slice(0, 3);
  const sisa = semua.filter((o) => !top.includes(o));

  const rata = semua.length ? semua.reduce((s, o) => s + o.skor, 0) / semua.length : 0;
  const tertinggi = semua.length ? Math.max(...semua.map((o) => o.skor)) : 0;
  const validTotal = semua.reduce((s, o) => s + o.valid, 0);
  const indikatorTotal = semua.reduce((s, o) => s + o.total, 0);

  // Ringkasan per tim (rata-rata skor), sebagai grafik batang.
  const perTim = [...new Set(semua.map((o) => o.tim))].map((nama) => {
    const orang = semua.filter((o) => o.tim === nama);
    return { nama, jumlah: orang.length, rata: orang.reduce((s, o) => s + o.skor, 0) / orang.length, slug: orang[0]?.slug ?? null };
  }).sort((a, b) => b.rata - a.rata);

  const href = (id: string) => `/scorecard?u=${id}&p=${period?.id ?? ""}`;
  const periodLabel = (p: Period) =>
    `${formatDate(p.start_date)} – ${formatDate(p.end_date, { day: "numeric", month: "short", year: "numeric" })}${p.status === "berjalan" ? " · berjalan" : p.status === "arsip" ? " · arsip" : ""}`;

  return (
    <div className="lb-theme">
      <PageHeader title="Leaderboard" subtitle="Peringkat skor KPI. Hanya realisasi yang sudah valid dihitung." action={
        period && <PeriodSelect value={period.id} options={(periods ?? []).map((p) => ({ id: p.id, label: periodLabel(p) }))} />
      } />

      <ul aria-label="Ringkasan" className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Stat warna="var(--lb-mid)" icon={Users} label="Peserta" value={String(semua.length)} sub={profile.role === "member" ? "Hanya kamu" : "Yang terlihat olehmu"} />
        <Stat warna="var(--lb-info)" icon={Gauge} label="Rata-rata skor" value={fmt(rata)} sub="Dari semua peserta" />
        <Stat warna="var(--lb-ok)" icon={TrendingUp} label="Skor tertinggi" value={fmt(tertinggi)} sub={top[0] ? top[0].nama : "Belum ada"} />
        <Stat warna="var(--lb-accent)" icon={BadgeCheck} label="Indikator valid" value={`${validTotal}/${indikatorTotal}`} sub={indikatorTotal ? `${Math.round((validTotal / indikatorTotal) * 100)}% sudah divalidasi` : "Belum ada target"} />
      </ul>

      {semua.length === 0 ? (
        <div className="glass text-center py-14 px-4">
          <Trophy className="size-9 mx-auto text-muted mb-2" aria-hidden />
          <p className="text-sm text-muted">Belum ada target KPI yang bisa diperingkat di periode ini.</p>
        </div>
      ) : (
        <section className="glass lb-section" aria-label="Leaderboard">
          <h2 className="lb-title">Leaderboard Tim</h2>
          <div className="lb-grid">
            <div className="lb-left-col">
              {top.length ? <Podium top={top} href={href} /> : (
                <p className="text-sm text-muted py-10 text-center">Belum ada realisasi yang valid. Podium muncul setelah leader memvalidasi.</p>
              )}
            </div>
            <div className="lb-col-divider" />
            <div className="lb-right-col">
              {sisa.length > 0 && <div className="lb-right-label">{top.length ? "Ranking Lainnya" : "Semua Peserta"}</div>}
              <ol className="lb-list">
                {sisa.map((o) => {
                  const n = nada(o.skor);
                  return (
                    <li key={o.id} className="contents">
                      <Link href={href(o.id)} className={clsx("lb-list-row", o.saya && "saya")}>
                        <div className="lb-rank-badge"><span className="sr-only">Peringkat </span>{o.peringkat}</div>
                        <div className="lb-list-avatar"><Foto o={o} ukuran={14} /></div>
                        <div className="lb-list-info">
                          <div className="lb-list-name">{o.nama}{o.saya && <span className="text-muted font-normal"> (saya)</span>}</div>
                          <div className="lb-list-stats">{o.tim} · {o.valid}/{o.total} indikator valid · Grade {n.grade}</div>
                        </div>
                        <div className="lb-list-bar" role="presentation"><div className="lb-list-bar-fill" style={{ width: `${Math.max(0, Math.min(100, o.skor))}%`, background: warnaSkor(o.skor) }} /></div>
                        <div className="lb-list-pct" style={{ color: warnaSkor(o.skor) }}>{fmt(o.skor)}</div>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </section>
      )}

      {perTim.length > 1 && (
        <section className="glass p-5 sm:p-6 mt-5 space-y-4" aria-label="Rata-rata skor per tim">
          <div className="flex items-center justify-between">
            <h2 className="lb-title !mb-0">Komparasi Skor per Tim</h2>
            <span className="text-xs text-muted font-medium">Berdasarkan realisasi KPI tervalidasi</span>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            {perTim.map((t) => (
              <div
                key={t.nama}
                className={clsx(
                  "rounded-2xl p-4 border transition-all duration-200 shadow-xs",
                  t.slug === "sosmed"
                    ? "bg-gradient-to-br from-sosmed/[0.06] via-[var(--surface)] to-[var(--surface)] border-sosmed/30"
                    : t.slug === "marketing"
                    ? "bg-gradient-to-br from-marketing/[0.06] via-[var(--surface)] to-[var(--surface)] border-marketing/30"
                    : "bg-sunken border-line"
                )}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-extrabold text-sm text-main">{t.nama}</h3>
                    <p className="text-xs text-muted mt-0.5">{t.jumlah} peserta KPI</p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-black tabular-nums" style={{ color: nada(t.rata).warna }}>
                      {fmt(t.rata)}
                    </div>
                    <div className="text-[11px] font-bold text-muted">Grade {grade(t.rata) || "–"}</div>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="h-2 rounded-full bg-sunken overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(0, Math.min(100, t.rata))}%`,
                        background: nada(t.rata).warna,
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
