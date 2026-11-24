import clsx from "clsx";
import Link from "next/link";
import { Crown, Medal, Trophy, Users, Gauge, BadgeCheck, TrendingUp, ChevronRight } from "lucide-react";
import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";
import { susunPeringkat, type BarisPeringkat } from "@/lib/leaderboard";
import { grade } from "@/lib/skor";
import { formatDate } from "@/lib/date";
import type { KpiIndicator, KpiRealisasi, Period, Profile } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Avatar } from "@/components/avatar";
import { PeriodSelect } from "./period-select";

export const metadata = { title: "Leaderboard" };
const fmt = (n: number, d = 1) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);

type Orang = BarisPeringkat & { avatar: string | null; slug: string | null; saya: boolean };

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { supabase, profile, teams } = await getMe();
  const sp = await searchParams;
  const { data: periods, error } = await supabase
    .from("periods")
    .select("*")
    .order("start_date", { ascending: false })
    .returns<Period[]>();
  cekError(error, "periode");
  const period = periods?.find((p) => p.id === sp.p) ?? periods?.find((p) => p.status === "berjalan") ?? periods?.[0];

  const members: Profile[] = profile.role === "member" ? [profile] : await visibleMembers(supabase, false);
  const { data: inds, error: e2 } = period
    ? await supabase
        .from("kpi_indicators")
        .select("*")
        .eq("period_id", period.id)
        .returns<KpiIndicator[]>()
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
  const baris = susunPeringkat(
    members.map((m) => ({
      id: m.id,
      nama: m.nickname,
      tim: m.team_id ? tim.get(m.team_id)?.name ?? "" : "Admin",
      indikator: (inds ?? [])
        .filter((i) => i.user_id === m.id)
        .map((i) => {
          const r = realMap.get(i.id);
          return {
            weight: Number(i.weight),
            target: Number(i.target),
            direction: i.direction,
            realisasi: r ? Number(r.nilai) : null,
            valid: r?.status === "valid",
          };
        }),
    }))
  );

  const semua: Orang[] = baris.map((b) => {
    const m = orangMap.get(b.id);
    return {
      ...b,
      avatar: m?.avatar_url ?? null,
      slug: m?.team_id ? tim.get(m.team_id)?.slug ?? null : null,
      saya: b.id === profile.id,
    };
  });
  const berskor = semua.filter((o) => o.skor > 0);
  const top = berskor.slice(0, 3);

  const rata = semua.length ? semua.reduce((s, o) => s + o.skor, 0) / semua.length : 0;
  const tertinggi = semua.length ? Math.max(...semua.map((o) => o.skor)) : 0;
  const validTotal = semua.reduce((s, o) => s + o.valid, 0);
  const indikatorTotal = semua.reduce((s, o) => s + o.total, 0);

  const perTim = [...new Set(semua.map((o) => o.tim))]
    .map((nama) => {
      const orang = semua.filter((o) => o.tim === nama);
      return {
        nama,
        jumlah: orang.length,
        rata: orang.reduce((s, o) => s + o.skor, 0) / orang.length,
        slug: orang[0]?.slug ?? null,
      };
    })
    .sort((a, b) => b.rata - a.rata);

  const href = (id: string) => `/scorecard?u=${id}&p=${period?.id ?? ""}`;
  const periodLabel = (p: Period) =>
    `${formatDate(p.start_date)} – ${formatDate(p.end_date, { day: "numeric", month: "short", year: "numeric" })}${p.status === "berjalan" ? " · berjalan" : p.status === "arsip" ? " · arsip" : ""}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leaderboard Tim"
        subtitle="Peringkat capaian skor KPI berdasarkan realisasi tervalidasi."
        action={
          period && (
            <PeriodSelect
              value={period.id}
              options={(periods ?? []).map((p) => ({ id: p.id, label: periodLabel(p) }))}
            />
          )
        }
      />

      {/* Ringkasan 4 Kartu Metrik */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="card p-4 rounded-2xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
          <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-muted">
            <Users className="size-3.5 text-kobalt" />
            <span>Peserta</span>
          </div>
          <div className="text-2xl font-black text-main mt-2 tabular-nums">
            {semua.length}
          </div>
          <div className="text-[11px] text-muted mt-1 font-medium">
            {profile.role === "member" ? "Akun Anda" : "Semua anggota tim"}
          </div>
        </div>

        <div className="card p-4 rounded-2xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
          <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-muted">
            <Gauge className="size-3.5 text-kobalt" />
            <span>Rata-Rata Skor</span>
          </div>
          <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400 mt-2 tabular-nums">
            {fmt(rata)} <span className="text-sm font-semibold text-muted">/ 100</span>
          </div>
          <div className="text-[11px] text-muted mt-1 font-medium">Grade {grade(rata) || "–"} rata-rata</div>
        </div>

        <div className="card p-4 rounded-2xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
          <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-muted">
            <TrendingUp className="size-3.5 text-amber-500" />
            <span>Skor Tertinggi</span>
          </div>
          <div className="text-2xl font-black text-amber-500 dark:text-amber-400 mt-2 tabular-nums">
            {fmt(tertinggi)} <span className="text-sm font-semibold text-muted">/ 100</span>
          </div>
          <div className="text-[11px] text-muted mt-1 font-medium truncate">
            {top[0] ? top[0].nama : "Belum ada"}
          </div>
        </div>

        <div className="card p-4 rounded-2xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
          <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-muted">
            <BadgeCheck className="size-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>Indikator Valid</span>
          </div>
          <div className="text-2xl font-black text-main mt-2 tabular-nums">
            {validTotal} <span className="text-sm font-semibold text-muted">/ {indikatorTotal}</span>
          </div>
          <div className="text-[11px] text-muted mt-1 font-medium">
            {indikatorTotal ? `${Math.round((validTotal / indikatorTotal) * 100)}% divalidasi` : "Belum ada target"}
          </div>
        </div>
      </div>

      {semua.length === 0 ? (
        <div className="card p-14 text-center rounded-3xl border border-line bg-[var(--surface)]">
          <Trophy className="size-10 mx-auto text-muted mb-2 opacity-60" />
          <p className="text-sm font-bold text-main">Belum Ada Target KPI</p>
          <p className="text-xs text-muted mt-1">Belum ada target KPI yang bisa diperingkat di periode ini.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* PODIUM TOP 3 */}
          {top.length > 0 && (
            <section className="card p-6 sm:p-8 rounded-3xl border border-line bg-[var(--surface)] shadow-xs">
              <div className="text-center max-w-sm mx-auto mb-6">
                <span className="text-xs font-black tracking-wider uppercase text-amber-500 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
                  Top Achievers Periode Ini
                </span>
                <h2 className="text-xl font-black text-main tracking-tight mt-2">Podium Kehormatan</h2>
              </div>

              {/* 3 Kartu Podium: Juara 2 di Kiri, Juara 1 di Tengah (Lebih Tinggi), Juara 3 di Kanan */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end max-w-4xl mx-auto">
                {/* Juara 2 */}
                {top[1] && (
                  <Link
                    href={href(top[1].id)}
                    className="order-2 md:order-1 card p-5 rounded-2xl border border-[color-mix(in_srgb,var(--border)_80%,transparent)] hover:border-slate-400/50 bg-sunken/60 hover:bg-sunken transition-all duration-300 text-center flex flex-col items-center gap-3 group shadow-xs"
                  >
                    <div className="size-8 rounded-full bg-slate-300/20 text-slate-400 font-black text-xs grid place-items-center">
                      <Medal className="size-4" />
                    </div>
                    <Avatar
                      name={top[1].nama}
                      url={top[1].avatar}
                      size={56}
                      className="ring-2 ring-slate-400/40"
                    />
                    <div className="min-w-0">
                      <div className="font-black text-base text-main truncate group-hover:text-kobalt transition-colors">
                        {top[1].nama}
                      </div>
                      <div className="text-xs text-muted font-semibold truncate">{top[1].tim}</div>
                    </div>
                    <div className="w-full pt-2 border-t border-[color-mix(in_srgb,var(--border)_60%,transparent)]">
                      <div className="text-2xl font-black text-main tabular-nums">
                        {fmt(top[1].skor)}
                        <span className="text-xs text-muted font-bold ml-1">/ 100</span>
                      </div>
                      <div className="text-[11px] font-bold text-muted mt-0.5">
                        Grade {grade(top[1].skor) || "–"} · Juara 2
                      </div>
                    </div>
                  </Link>
                )}

                {/* Juara 1 (Emas / Lebih Besar) */}
                {top[0] && (
                  <Link
                    href={href(top[0].id)}
                    className="order-1 md:order-2 card p-6 sm:p-7 rounded-3xl border-2 border-amber-500/40 hover:border-amber-500 bg-gradient-to-b from-amber-500/[0.08] via-sunken to-sunken transition-all duration-300 text-center flex flex-col items-center gap-3.5 group shadow-[0_8px_30px_rgba(245,158,11,0.12)] relative"
                  >
                    <div className="absolute -top-3.5 px-3 py-0.5 rounded-full bg-amber-500 text-white font-black text-[11px] tracking-wider uppercase shadow-md flex items-center gap-1">
                      <Crown className="size-3.5" /> Juara 1
                    </div>
                    <Avatar
                      name={top[0].nama}
                      url={top[0].avatar}
                      size={68}
                      className="ring-4 ring-amber-500/40 mt-1"
                    />
                    <div className="min-w-0">
                      <div className="font-black text-lg text-main truncate group-hover:text-amber-500 transition-colors">
                        {top[0].nama}
                      </div>
                      <div className="text-xs text-muted font-semibold truncate">{top[0].tim}</div>
                    </div>
                    <div className="w-full pt-2 border-t border-[color-mix(in_srgb,var(--border)_60%,transparent)]">
                      <div className="text-3xl font-black text-amber-500 dark:text-amber-400 tabular-nums">
                        {fmt(top[0].skor)}
                        <span className="text-xs text-muted font-bold ml-1">/ 100</span>
                      </div>
                      <div className="text-xs font-extrabold text-main mt-0.5">
                        Grade {grade(top[0].skor) || "A"} · Skor Terbaik
                      </div>
                    </div>
                  </Link>
                )}

                {/* Juara 3 */}
                {top[2] && (
                  <Link
                    href={href(top[2].id)}
                    className="order-3 card p-5 rounded-2xl border border-[color-mix(in_srgb,var(--border)_80%,transparent)] hover:border-amber-700/50 bg-sunken/60 hover:bg-sunken transition-all duration-300 text-center flex flex-col items-center gap-3 group shadow-xs"
                  >
                    <div className="size-8 rounded-full bg-amber-700/20 text-amber-600 dark:text-amber-500 font-black text-xs grid place-items-center">
                      <Medal className="size-4" />
                    </div>
                    <Avatar
                      name={top[2].nama}
                      url={top[2].avatar}
                      size={56}
                      className="ring-2 ring-amber-700/40"
                    />
                    <div className="min-w-0">
                      <div className="font-black text-base text-main truncate group-hover:text-kobalt transition-colors">
                        {top[2].nama}
                      </div>
                      <div className="text-xs text-muted font-semibold truncate">{top[2].tim}</div>
                    </div>
                    <div className="w-full pt-2 border-t border-[color-mix(in_srgb,var(--border)_60%,transparent)]">
                      <div className="text-2xl font-black text-main tabular-nums">
                        {fmt(top[2].skor)}
                        <span className="text-xs text-muted font-bold ml-1">/ 100</span>
                      </div>
                      <div className="text-[11px] font-bold text-muted mt-0.5">
                        Grade {grade(top[2].skor) || "–"} · Juara 3
                      </div>
                    </div>
                  </Link>
                )}
              </div>
            </section>
          )}

          {/* TABEL PERINGKAT LENGKAP - DIPISAHKAN PILL PER ANGGOTA */}
          <section className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <h2 className="text-base font-black text-main">
                {top.length > 0 ? "Peringkat Lengkap Anggota" : "Semua Peserta"}
              </h2>
              <span className="text-xs text-muted font-bold">{semua.length} peserta terdaftar</span>
            </div>

            {/* Setiap Anggota Dipisahkan Menjadi Pill Container Sendiri */}
            <div className="space-y-2.5">
              {semua.map((o) => {
                const g = grade(o.skor);
                const isTop1 = o.peringkat === 1;
                const isTop2 = o.peringkat === 2;
                const isTop3 = o.peringkat === 3;

                return (
                  <Link
                    key={o.id}
                    href={href(o.id)}
                    className={clsx(
                      "p-3.5 sm:p-4 rounded-2xl sm:rounded-full border transition-all duration-200 flex items-center justify-between gap-3 sm:gap-4 group bg-sunken/50 hover:bg-sunken hover:border-emerald-500/50 shadow-xs",
                      o.saya
                        ? "border-emerald-500/40 ring-1 ring-emerald-500/20 bg-emerald-500/[0.04]"
                        : "border-line"
                    )}
                  >
                    {/* Grup Kiri: Pill Peringkat + Avatar + Nama & Tim Terpadu */}
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {/* Pill Peringkat */}
                      <span
                        className={clsx(
                          "px-3 py-1 rounded-full text-xs font-black tracking-wider uppercase flex items-center gap-1.5 shrink-0 border",
                          isTop1
                            ? "bg-amber-500/20 text-amber-500 border-amber-500/40 shadow-xs"
                            : isTop2
                            ? "bg-slate-300/20 text-slate-300 border-slate-400/40"
                            : isTop3
                            ? "bg-amber-700/20 text-amber-500 border-amber-700/40"
                            : "bg-[var(--surface)] text-muted border-line"
                        )}
                      >
                        {isTop1 ? (
                          <Crown className="size-3.5" />
                        ) : isTop2 || isTop3 ? (
                          <Medal className="size-3.5" />
                        ) : null}
                        #{o.peringkat}
                      </span>

                      <Avatar
                        name={o.nama}
                        url={o.avatar}
                        size={40}
                        className="shrink-0 ring-2 ring-emerald-500/20"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-main truncate group-hover:text-emerald-700 dark:text-emerald-400 transition-colors">
                            {o.nama}
                          </span>
                          {o.saya && (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-kobalt text-white dark:text-black shrink-0">
                              Saya
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-muted truncate mt-0.5">
                          {o.tim} · {o.valid}/{o.total} indikator valid
                        </div>
                      </div>
                    </div>

                    {/* Tengah: Progress Bar Halus di Layar Sedang & Besar */}
                    <div className="hidden md:block w-36 shrink-0">
                      <div className="h-2 rounded-full bg-[var(--surface)] overflow-hidden border border-[color-mix(in_srgb,var(--border)_40%,transparent)]">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                          style={{ width: `${Math.max(0, Math.min(100, o.skor))}%` }}
                        />
                      </div>
                    </div>

                    {/* Kanan: Pill Skor KPI */}
                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="px-3.5 py-1.5 rounded-full bg-[var(--surface)] border border-line font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-xs">
                        <span className="text-emerald-700 dark:text-emerald-400 tabular-nums font-black">
                          {fmt(o.skor)}
                        </span>
                        <span className="text-muted font-bold text-xs">/ 100</span>
                        <span
                          className={clsx(
                            "ml-1 px-2 py-0.5 rounded-full text-[10px] font-black tracking-wider uppercase",
                            g === "A" || g === "B"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                              : g === "C"
                              ? "bg-amber-500/15 text-amber-500"
                              : "bg-rose-500/15 text-rose-500"
                          )}
                        >
                          Grade {g || "–"}
                        </span>
                      </div>

                      <div className="size-7 rounded-full bg-[var(--surface)] border border-line grid place-items-center text-muted group-hover:text-main group-hover:border-emerald-500/50 transition-colors shrink-0">
                        <ChevronRight className="size-3.5" />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* KOMPARASI TIM (Sosmed vs Marketing) */}
          {perTim.length > 1 && (
            <section className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-line">
                <h2 className="text-base font-black text-main">Komparasi Rata-Rata Antar Tim</h2>
                <span className="text-xs text-muted font-medium">Berdasarkan skor tervalidasi</span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {perTim.map((t) => (
                  <div
                    key={t.nama}
                    className="p-5 rounded-2xl bg-sunken/60 border border-line hover:border-emerald-500/40 transition-all duration-200 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-extrabold text-sm text-main">{t.nama}</h3>
                        <p className="text-xs text-muted mt-0.5">{t.jumlah} peserta</p>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {fmt(t.rata)}
                        </div>
                        <div className="text-[11px] font-extrabold text-muted">Grade {grade(t.rata) || "–"}</div>
                      </div>
                    </div>

                    <div className="h-2 rounded-full bg-sunken overflow-hidden border border-[color-mix(in_srgb,var(--border)_40%,transparent)]">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                        style={{ width: `${Math.max(0, Math.min(100, t.rata))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
