import clsx from "clsx";
import { Crown, Medal, Trophy, Users, Gauge, BadgeCheck, TrendingUp } from "lucide-react";
import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";
import { susunPeringkat, type BarisPeringkat } from "@/lib/leaderboard";
import { grade } from "@/lib/skor";
import { formatDate } from "@/lib/date";
import type { KpiIndicator, KpiRealisasi, Period, Profile } from "@/lib/types";
import { Avatar, TeamPill } from "@/components/avatar";
import { PageHeader } from "@/components/page-header";
import { PeriodSelect } from "./period-select";

export const metadata = { title: "Leaderboard" };
const fmt = (n: number, d = 1) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);

/** Warna skor mengikuti grade rapor; selalu disertai huruf grade supaya tidak hanya mengandalkan warna. */
function nada(skor: number): { teks: string; bar: string; grade: string } {
  const g = grade(skor);
  if (g === "A" || g === "B") return { teks: "text-hijau", bar: "bg-hijau", grade: g };
  if (g === "C") return { teks: "text-kunyit-text", bar: "bg-kunyit", grade: g };
  if (skor > 0) return { teks: "text-merah", bar: "bg-merah", grade: "–" };
  return { teks: "text-muted", bar: "bg-sunken", grade: "–" };
}

function Batang({ skor, className }: { skor: number; className?: string }) {
  const n = nada(skor);
  return (
    <div className={clsx("h-1.5 rounded-full bg-sunken overflow-hidden", className)} role="presentation">
      <div className={clsx("h-full rounded-full", n.bar)} style={{ width: `${Math.max(0, Math.min(100, skor))}%` }} />
    </div>
  );
}

function Stat({ icon: Icon, label, value, sub }: { icon: typeof Users; label: string; value: string; sub?: string }) {
  return (
    <li className="glass p-4 min-w-0">
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted">
        <Icon className="size-3.5" aria-hidden />{label}
      </div>
      <div className="mt-2 text-[28px] leading-none font-extrabold tracking-tight tabular-nums">{value}</div>
      {sub && <div className="mt-1.5 text-xs text-muted">{sub}</div>}
    </li>
  );
}

type Orang = BarisPeringkat & { avatar: string | null; slug: string | null; saya: boolean };

function Podium({ top }: { top: Orang[] }) {
  // Urutan tampil: juara 2, juara 1, juara 3 (juara 1 di tengah, paling tinggi).
  const susunan = [top[1], top[0], top[2]].filter(Boolean) as Orang[];
  const gaya = (i: number) => (i === 0 ? { ring: "ring-kunyit", tinggi: "h-32", ukuran: 84 } : i === 1 ? { ring: "ring-[color:var(--border-control)]", tinggi: "h-24", ukuran: 64 } : { ring: "ring-kunyit/50", tinggi: "h-20", ukuran: 64 });
  return (
    <ol className="flex items-end justify-center gap-3 sm:gap-5" aria-label="Tiga peringkat teratas">
      {susunan.map((o) => {
        const idx = top.indexOf(o);
        const g = gaya(idx);
        const n = nada(o.skor);
        return (
          <li key={o.id} className="flex flex-col items-center min-w-0 w-24 sm:w-32">
            <div className="relative">
              <div className={clsx("rounded-full ring-[3px] ring-offset-2 ring-offset-transparent", g.ring)}>
                <Avatar name={o.nama} url={o.avatar} size={g.ukuran} />
              </div>
              <span className={clsx("absolute -top-2 -right-2 grid place-items-center size-6 rounded-full glass glass-strong", idx === 0 ? "text-kunyit-text" : "text-muted")} aria-hidden>
                {idx === 0 ? <Crown className="size-3.5" /> : <Medal className="size-3.5" />}
              </span>
            </div>
            <div className="mt-2 max-w-full truncate text-sm font-bold">{o.nama}</div>
            <div className="text-[11px] text-muted">Peringkat {o.peringkat}</div>
            <div className={clsx("mt-2 w-full rounded-t-xl glass flex flex-col items-center justify-center", g.tinggi)}>
              <div className={clsx("text-2xl sm:text-3xl font-extrabold tabular-nums leading-none", n.teks)}>{fmt(o.skor)}</div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-muted">Skor KPI</div>
            </div>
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

  const periodLabel = (p: Period) =>
    `${formatDate(p.start_date)} – ${formatDate(p.end_date, { day: "numeric", month: "short", year: "numeric" })}${p.status === "berjalan" ? " · berjalan" : p.status === "arsip" ? " · arsip" : ""}`;

  return (
    <div className="ambient">
      <PageHeader title="Leaderboard" subtitle="Peringkat skor KPI. Hanya realisasi yang sudah valid dihitung." action={
        period && <PeriodSelect value={period.id} options={(periods ?? []).map((p) => ({ id: p.id, label: periodLabel(p) }))} />
      } />

      <ul aria-label="Ringkasan" className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Stat icon={Users} label="Peserta" value={String(semua.length)} sub={profile.role === "member" ? "Hanya kamu" : "Yang terlihat olehmu"} />
        <Stat icon={Gauge} label="Rata-rata skor" value={fmt(rata)} sub="Dari semua peserta" />
        <Stat icon={TrendingUp} label="Skor tertinggi" value={fmt(tertinggi)} sub={top[0] ? top[0].nama : "Belum ada"} />
        <Stat icon={BadgeCheck} label="Indikator valid" value={`${validTotal}/${indikatorTotal}`} sub={indikatorTotal ? `${Math.round((validTotal / indikatorTotal) * 100)}% sudah divalidasi` : "Belum ada target"} />
      </ul>

      {semua.length === 0 ? (
        <div className="glass text-center py-14 px-4">
          <Trophy className="size-9 mx-auto text-muted mb-2" aria-hidden />
          <p className="text-sm text-muted">Belum ada target KPI yang bisa diperingkat di periode ini.</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] items-start">
          <section className="glass p-4 sm:p-6" aria-label="Podium">
            <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-tight mb-5">
              <span className="w-1 h-4 rounded-full bg-kobalt" aria-hidden />Podium
            </h2>
            {top.length ? <Podium top={top} /> : (
              <p className="text-sm text-muted py-10 text-center">Belum ada realisasi yang valid. Podium muncul setelah leader memvalidasi.</p>
            )}
          </section>

          <section className="glass p-4 sm:p-6" aria-label="Daftar peringkat">
            <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-tight mb-4">
              <span className="w-1 h-4 rounded-full bg-kobalt" aria-hidden />{top.length ? "Peringkat lainnya" : "Semua peserta"}
            </h2>
            <ol className="space-y-2">
              {sisa.map((o) => {
                const n = nada(o.skor);
                return (
                  <li key={o.id} className={clsx("flex items-center gap-3 rounded-xl border border-line bg-surface/60 px-3 py-2.5", o.saya && "ring-2 ring-kobalt/40")}>
                    <span className="grid place-items-center size-8 shrink-0 rounded-full bg-sunken text-sm font-bold tabular-nums">{o.peringkat}</span>
                    <Avatar name={o.nama} url={o.avatar} size={38} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold truncate">{o.nama}{o.saya && <span className="text-muted font-normal"> (saya)</span>}</span>
                        <TeamPill slug={o.slug} name={o.tim} />
                      </div>
                      <div className="mt-1 text-xs text-muted">{o.valid}/{o.total} indikator valid</div>
                      <Batang skor={o.skor} className="mt-1.5 sm:hidden" />
                    </div>
                    <Batang skor={o.skor} className="hidden sm:block w-28" />
                    <div className="text-right shrink-0 w-16">
                      <div className={clsx("text-xl font-extrabold tabular-nums leading-none", n.teks)}>{fmt(o.skor)}</div>
                      <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-muted">Grade {n.grade}</div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      )}

      {perTim.length > 1 && (
        <section className="glass p-4 sm:p-6 mt-4" aria-label="Rata-rata skor per tim">
          <h2 className="flex items-center gap-2 text-[15px] font-bold tracking-tight mb-4">
            <span className="w-1 h-4 rounded-full bg-kobalt" aria-hidden />Rata-rata per tim
          </h2>
          <ul className="space-y-3">
            {perTim.map((t) => (
              <li key={t.nama} className="grid grid-cols-[7rem_1fr_3.5rem] sm:grid-cols-[9rem_1fr_4rem] items-center gap-3">
                <div className="min-w-0"><div className="text-sm font-semibold truncate">{t.nama}</div><div className="text-xs text-muted">{t.jumlah} orang</div></div>
                <Batang skor={t.rata} className="h-2.5" />
                <div className={clsx("text-right font-extrabold tabular-nums", nada(t.rata).teks)}>{fmt(t.rata)}</div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
