"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  BadgeCheck, BookOpen, CalendarDays, ChartNoAxesCombined, ClipboardList, Ellipsis, FileText, Flag, House, ListTodo, Moon,
  Send, Settings, ShieldCheck, Sun, Target, Trophy, Users,
} from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { FIXTURE_LABEL, MEMBERS, TEAMS, TODAY } from "./fixtures";
import { ACTIVITY, ALL, PENDING, STATS, TEAM_SUMMARY, dayLabel, hhmm, trend } from "./stats";
import { INSIGHTS } from "./insights";
import { CircularProgress } from "./circular-progress";
import { Sparkline } from "./sparkline";
import { SmoothAreaChart, DonutChart } from "./charts";
import { MetricCard, MemberCard, TeamCard, InsightPanel } from "./cards";
import { ReportCalendar, CalendarLegend } from "./report-calendar";
import { OptionSelect } from "./filters";
import { DetailProvider, useDetail } from "./detail-context";
import { DetailHost } from "./detail-host";
import { outputSlices } from "./details/overview-details";
import { fadeUp, stagger } from "./motion";

/* Menu ringkas: ikon utama + "Lainnya" (navigasi aplikasi tetap lengkap). */
const NAV_MAIN = [
  { href: "/", label: "Dashboard Tim", icon: House },
  { href: "/todo", label: "To-do", icon: ListTodo },
  { href: "/laporan", label: "Laporan Tim", icon: Send },
  { href: "/target-kpi", label: "Target KPI", icon: Target },
  { href: "/kalender", label: "Kalender Konten", icon: CalendarDays },
  { href: "/qc", label: "Quality Control", icon: ShieldCheck },
  { href: "/performa-clean", label: "Performa Sosmed", icon: ChartNoAxesCombined },
  { href: "/anggota", label: "Anggota", icon: Users },
  { href: "/scorecard", label: "KPI Scorecard", icon: BadgeCheck },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
];
const NAV_MORE = [
  { href: "/target-mingguan", label: "Target Mingguan", icon: Flag },
  { href: "/request", label: "Request Marketing", icon: ClipboardList },
  { href: "/naskah", label: "Buat Naskah", icon: FileText },
  { href: "/validasi", label: "Validasi KPI", icon: BadgeCheck },
  { href: "/panduan", label: "Panduan KPI", icon: BookOpen },
  { href: "/pengaturan", label: "Pengaturan", icon: Settings },
];

function Rail({ dark, onTheme, onNav }: { dark: boolean; onTheme: () => void; onNav: (label: string) => void }) {
  const item = "s3-focus grid size-11 shrink-0 place-items-center rounded-[14px] transition-colors duration-150 cursor-pointer";
  return (
    <nav aria-label="Menu utama" className="s3-surface z-20 hidden shrink-0 gap-1 p-2 md:sticky md:top-4 md:flex md:flex-col md:self-start">
      {NAV_MAIN.map((n, i) => (
        <Tooltip key={n.href}>
          <TooltipTrigger asChild>
            <button type="button" aria-label={n.label} aria-current={i === 0 ? "page" : undefined} onClick={() => i && onNav(n.label)}
              className={cn(item, i === 0 ? "bg-[var(--s3-action)] text-[var(--s3-on-action)]" : "text-[var(--s3-muted)] hover:bg-[var(--s3-soft)] hover:text-[var(--s3-text)]")}>
              <n.icon className="size-5" strokeWidth={1.8} aria-hidden />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">{n.label}</TooltipContent>
        </Tooltip>
      ))}
      <Popover>
        <PopoverTrigger className={cn(item, "text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]")} aria-label="Menu lainnya"><Ellipsis className="size-5" aria-hidden /></PopoverTrigger>
        <PopoverContent side="right" className="w-[220px]">
          {NAV_MORE.map((n) => (
            <button key={n.href} type="button" onClick={() => onNav(n.label)} className="s3-focus flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-[13px] font-medium hover:bg-[var(--s3-nested)]">
              <n.icon className="size-4 text-[var(--s3-muted)]" aria-hidden />{n.label}
            </button>
          ))}
        </PopoverContent>
      </Popover>
      <span className="md:mt-auto" />
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" onClick={onTheme} aria-label={dark ? "Ganti ke mode terang" : "Ganti ke mode gelap"} className={cn(item, "text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]")}>
            {dark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">{dark ? "Mode terang" : "Mode gelap"}</TooltipContent>
      </Tooltip>
    </nav>
  );
}

function MobileBottomNav({
  onNav,
  onOpenMore,
}: {
  onNav: (label: string) => void;
  onOpenMore: () => void;
}) {
  const items = [
    { label: "Beranda", icon: House, active: true, onClick: () => {} },
    { label: "To-do", icon: ListTodo, active: false, onClick: () => onNav("To-do") },
    { label: "Laporan", icon: Send, active: false, onClick: () => onNav("Laporan Tim") },
    { label: "Kalender", icon: CalendarDays, active: false, onClick: () => onNav("Kalender Konten") },
    { label: "Lainnya", icon: Ellipsis, active: false, onClick: onOpenMore },
  ];

  return (
    <nav
      aria-label="Navigasi bawah mobile"
      className={cn(
        "fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] inset-x-3 z-30 md:hidden",
        "s3-surface flex items-center justify-around px-2 py-1.5",
        "bg-[var(--s3-card)] border border-[var(--s3-border)]",
        "shadow-[0_8px_30px_rgb(0_0_0/0.14)] dark:shadow-[0_8px_30px_rgb(0_0_0/0.5)]",
        "rounded-[22px]"
      )}
    >
      {items.map((it) => (
        <button
          key={it.label}
          type="button"
          onClick={it.onClick}
          aria-label={it.label}
          aria-current={it.active ? "page" : undefined}
          className={cn(
            "s3-focus flex flex-1 flex-col items-center justify-center gap-1 py-1 min-h-[48px] rounded-xl transition-colors cursor-pointer",
            it.active
              ? "text-[var(--s3-action)] font-semibold"
              : "text-[var(--s3-muted)] hover:text-[var(--s3-text)] hover:bg-[var(--s3-nested)]"
          )}
        >
          <it.icon className="size-5 shrink-0" strokeWidth={it.active ? 2.2 : 1.8} aria-hidden />
          <span className="text-[11px] leading-tight tracking-tight">{it.label}</span>
        </button>
      ))}
    </nav>
  );
}

function MoreNavDialog({
  open,
  onClose,
  dark,
  onTheme,
  onNav,
}: {
  open: boolean;
  onClose: () => void;
  dark: boolean;
  onTheme: () => void;
  onNav: (label: string) => void;
}) {
  const groups = [
    {
      title: "Halaman Utama & Operasional",
      items: [
        { href: "/target-kpi", label: "Target KPI", icon: Target, desc: "Target dan capaian KPI tim" },
        { href: "/qc", label: "Quality Control", icon: ShieldCheck, desc: "Tinjau dan revisi konten" },
        { href: "/performa-clean", label: "Performa Sosmed", icon: ChartNoAxesCombined, desc: "Analitik konten dan metrik" },
        { href: "/anggota", label: "Anggota", icon: Users, desc: "Daftar dan profil anggota" },
        { href: "/scorecard", label: "KPI Scorecard", icon: BadgeCheck, desc: "Evaluasi kinerja berkala" },
        { href: "/leaderboard", label: "Leaderboard", icon: Trophy, desc: "Peringkat produktivitas" },
      ],
    },
    {
      title: "Perencanaan & Dokumen",
      items: [
        { href: "/target-mingguan", label: "Target Mingguan", icon: Flag, desc: "Papan sprint mingguan" },
        { href: "/request", label: "Request Marketing", icon: ClipboardList, desc: "Permintaan materi promosi" },
        { href: "/naskah", label: "Buat Naskah", icon: FileText, desc: "Editor naskah konten" },
        { href: "/validasi", label: "Validasi KPI", icon: BadgeCheck, desc: "Validasi bukti laporan" },
        { href: "/panduan", label: "Panduan KPI", icon: BookOpen, desc: "Dokumentasi aturan KPI" },
        { href: "/pengaturan", label: "Pengaturan", icon: Settings, desc: "Preferensi akun dan sistem" },
      ],
    },
  ];

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent open={open} size="lg" title="Menu Navigasi" description="Pilih menu untuk berpindah halaman">
        <div className="flex flex-col gap-6">
          {groups.map((g) => (
            <div key={g.title}>
              <h4 className="mb-2.5 text-[12px] font-bold uppercase tracking-wider text-[var(--s3-muted)]">{g.title}</h4>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {g.items.map((it) => (
                  <button
                    key={it.href}
                    type="button"
                    onClick={() => { onClose(); onNav(it.label); }}
                    className="s3-focus flex items-center gap-3 rounded-[14px] bg-[var(--s3-nested)] p-3 text-left transition-colors duration-150 hover:bg-[var(--s3-soft)] cursor-pointer"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--s3-card)] text-[var(--s3-action)] shadow-sm">
                      <it.icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block text-[13px] font-semibold text-[var(--s3-text)]">{it.label}</strong>
                      <span className="block truncate text-[11px] text-[var(--s3-muted)]">{it.desc}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div className="border-t border-[var(--s3-border)] pt-4">
            <h4 className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[var(--s3-muted)]">Tema Tampilan</h4>
            <button
              type="button"
              onClick={onTheme}
              className="s3-focus flex w-full items-center justify-between rounded-[14px] bg-[var(--s3-nested)] p-3 text-left transition-colors duration-150 hover:bg-[var(--s3-soft)] cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--s3-card)] text-[var(--s3-action)] shadow-sm">
                  {dark ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
                </span>
                <div>
                  <strong className="block text-[13px] font-semibold text-[var(--s3-text)]">Mode Tampilan</strong>
                  <span className="text-[11px] text-[var(--s3-muted)]">Saat ini: {dark ? "Mode Gelap" : "Mode Terang"}</span>
                </div>
              </div>
              <span className="rounded-lg bg-[var(--s3-card)] px-3 py-1 text-[12px] font-bold text-[var(--s3-action)] shadow-sm">
                Ganti ke {dark ? "Terang" : "Gelap"}
              </span>
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Overview({ dark, onTheme }: { dark: boolean; onTheme: () => void }) {
  const { open } = useDetail();
  const reduce = useReducedMotion();
  const [notice, setNotice] = React.useState<string | null>(null);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [team, setTeam] = React.useState<"all" | string>("all");
  const t = React.useMemo(() => trend(), []);
  const slices = React.useMemo(() => outputSlices(), []);
  const members = STATS.filter((s) => team === "all" || (team === "missing" ? !s.todayReport : s.profile.team_id === team));
  const sectionAnim = reduce ? {} : { variants: fadeUp };

  return (
    <div className="mx-auto flex max-w-[1360px] gap-4 max-md:flex-col">
      <Rail dark={dark} onTheme={onTheme} onNav={(l) => setNotice(l)} />
      <motion.main initial="hidden" animate="show" variants={stagger} className="flex min-w-0 flex-1 flex-col gap-4">
        {/* 1. Judul halaman */}
        <motion.header {...sectionAnim} className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div>
            <h1 className="m-0 text-[26px] font-bold tracking-[-0.02em]">Creative Marketing Overview</h1>
            <p className="m-0 mt-0.5 text-[13px] text-[var(--s3-muted)]">{dayLabel(TODAY, { weekday: "long", day: "numeric", month: "long" })} · Periode 10 Nov – 7 Des</p>
          </div>
          <span className="rounded-full bg-[var(--s3-soft)] px-3 py-1.5 text-[12px] font-bold text-[var(--s3-action)]">{FIXTURE_LABEL}</span>
        </motion.header>

        {notice ? (
          <div role="status" className="s3-surface flex items-center justify-between gap-3 px-4 py-3 text-[14px]">
            <span>Prototipe ini hanya berisi Dashboard Tim. Halaman <strong>{notice}</strong> tetap seperti di aplikasi.</span>
            <Button variant="ghost" size="sm" onClick={() => setNotice(null)}>Tutup</Button>
          </div>
        ) : null}

        {/* 2. Ringkasan laporan harian */}
        <motion.section {...sectionAnim} aria-label="Ringkasan laporan hari ini" className="s3-surface flex flex-wrap items-center gap-x-7 gap-y-3 px-5 py-3.5">
          <div className="flex flex-1 basis-[220px] items-center gap-2.5">
            <span aria-hidden className="size-2.5 rounded-full bg-[var(--s3-warn-fill)]" />
            <span><strong className="text-[15px]">16:45 WIB</strong> <span className="text-[13px] text-[var(--s3-muted)]">· lewat batas 16:30</span></span>
          </div>
          <button type="button" onClick={() => open({ kind: "reports-today" })} className="s3-focus cursor-pointer rounded-lg text-left">
            <strong className="s3-tnum text-[22px]">{ALL.sent}/{ALL.members}</strong> <span className="text-[13px] text-[var(--s3-muted)]">lapor</span>
          </button>
          <button type="button" onClick={() => open({ kind: "reports-today" })} className="s3-focus cursor-pointer rounded-lg text-left">
            <strong className="s3-tnum text-[22px] text-[var(--s3-bad)]">{ALL.missingToday}</strong> <span className="text-[13px] text-[var(--s3-muted)]">belum</span>
          </button>
          <Button size="pill" onClick={() => open({ kind: "pending" })}>{PENDING.length} menunggu ACC</Button>
        </motion.section>

        {/* 3. Lima kartu angka */}
        <motion.div {...sectionAnim} className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          <MetricCard label="To-do hari ini" value={ALL.todayDone} total={ALL.todayTotal} onOpen={() => open({ kind: "today" })}
            indicator={<CircularProgress value={ALL.todayDone} total={ALL.todayTotal} size={40} stroke={4} hint={false} />} />
          <MetricCard label="To-do periode" value={ALL.periodDone} onOpen={() => open({ kind: "period" })} indicator={<Sparkline values={t.slice(-10).map((d) => d.done)} />} />
          <MetricCard label="Disiplin laporan" value={ALL.discipline} suffix="%" onOpen={() => open({ kind: "discipline" })}
            indicator={<span className="rounded-lg bg-[var(--s3-soft)] px-2.5 py-1 text-[12px] font-bold text-[var(--s3-action)]">Baik</span>} />
          <MetricCard label="Output selesai" value={ALL.outputs} onOpen={() => open({ kind: "output" })}
            indicator={<CircularProgress value={ALL.approved} total={ALL.outputs} size={40} stroke={4} hint={false} />} />
          <MetricCard label="Menunggu ACC" value={PENDING.length} onOpen={() => open({ kind: "pending" })}
            compactOnMobile={true}
            indicator={PENDING.length ? <span className="mb-3 max-sm:mb-0 block size-2.5 rounded-full bg-[var(--s3-warn-fill)]" /> : undefined} />
        </motion.div>

        {/* 4. Insight + grafik garis */}
        <motion.div {...sectionAnim} className="flex flex-wrap gap-4">
          <InsightPanel items={INSIGHTS} onOpen={(id) => open({ kind: "insight", id })} />
          <Card className="min-w-0 flex-[2] basis-[460px]">
            <CardHeader>
              <CardTitle>To-do selesai per hari</CardTitle>
              <Button variant="link" size="sm" onClick={() => open({ kind: "period" })}>Rincian</Button>
            </CardHeader>
            <div className="px-3 pb-4 pt-2">
              <SmoothAreaChart ariaLabel={`To-do selesai ${t.length} hari kerja, hari ini ${t[t.length - 1].done}`} data={t} xKey="day" yKey="done" label="To-do selesai" height={230}
                xFormatter={(v) => dayLabel(String(v), { day: "numeric", month: "short" })} tooltipLabel={(v) => dayLabel(String(v))}
                onPointClick={(row) => open({ kind: "day", date: String(row.day) })} />
            </div>
          </Card>
        </motion.div>

        {/* 5. Lingkaran laporan + komposisi output */}
        <motion.div {...sectionAnim} className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Laporan hari ini</CardTitle></CardHeader>
            <div className="flex flex-wrap items-center gap-6 p-5 pt-4">
              <CircularProgress value={ALL.sent} total={ALL.members} label="Laporan terkirim (tepat + terlambat)"
                center={<span><strong className="s3-tnum block text-[30px] leading-tight">{ALL.sent}/{ALL.members}</strong><span className="text-[12px] text-[var(--s3-muted)]">Terkirim</span></span>} />
              <dl className="m-0 flex min-w-[150px] flex-1 flex-col gap-1 text-[14px]">
                {[
                  { k: "Tepat waktu", v: ALL.onTimeToday, cls: "" },
                  { k: "Terlambat", v: ALL.lateToday, cls: ALL.lateToday ? "text-[var(--s3-warn)]" : "" },
                  { k: "Belum lapor", v: ALL.missingToday, cls: ALL.missingToday ? "text-[var(--s3-bad)]" : "" },
                ].map((r) => (
                  <button key={r.k} type="button" onClick={() => open({ kind: "reports-today" })} className="s3-focus flex min-h-10 cursor-pointer items-center justify-between rounded-[10px] px-2 hover:bg-[var(--s3-nested)]">
                    <dt className="text-[var(--s3-muted)]">{r.k}</dt><dd className={cn("s3-tnum m-0 font-bold", r.cls)}>{r.v}</dd>
                  </button>
                ))}
              </dl>
            </div>
          </Card>
          <Card>
            <CardHeader><CardTitle>Komposisi output</CardTitle></CardHeader>
            <div className="p-5 pt-4">
              <DonutChart ariaLabel={`${ALL.outputs} output: ${slices.map((s) => `${s.label} ${s.value}`).join(", ")}`} data={slices} size={140}
                onSelect={(k) => open({ kind: "output", focus: k })}
                center={<span><strong className="s3-tnum block text-[28px] leading-tight">{ALL.outputs}</strong><span className="text-[12px] text-[var(--s3-muted)]">Output</span></span>} />
              <button type="button" onClick={() => open({ kind: "output", focus: "ide" })} className="s3-focus mt-2 flex min-h-10 w-full cursor-pointer items-center justify-between rounded-[10px] border-t border-[var(--s3-border)] px-2.5 pt-1 text-[13px] hover:bg-[var(--s3-nested)]">
                <span className="text-[var(--s3-muted)]">Ide baru (di luar total)</span><strong className="s3-tnum">{ALL.ideas}</strong>
              </button>
            </div>
          </Card>
        </motion.div>

        {/* 6. Perbandingan tim */}
        <motion.div {...sectionAnim} className="grid gap-4 md:grid-cols-2">
          {TEAM_SUMMARY.map((ts) => (
            <TeamCard key={ts.team.id} name={ts.team.name} discipline={ts.discipline} sent={ts.sent} members={ts.members}
              todayDone={ts.todayDone} todayTotal={ts.todayTotal} onOpen={() => open({ kind: "team", id: ts.team.id })} />
          ))}
        </motion.div>

        {/* 7. Kartu anggota */}
        <motion.div {...sectionAnim}>
          <Card>
            <CardHeader>
              <CardTitle>Anggota</CardTitle>
              <OptionSelect label="Saring anggota" value={team} onChange={setTeam}
                options={[{ value: "all", label: "Semua tim" }, ...TEAMS.map((x) => ({ value: x.id, label: x.name })), { value: "missing", label: "Belum lapor" }]} />
            </CardHeader>
            <div className="grid grid-cols-2 gap-3 p-5 pt-4 lg:grid-cols-3 xl:grid-cols-4">
              {members.map((s) => <MemberCard key={s.profile.id} s={s} onOpen={() => open({ kind: "member", id: s.profile.id })} />)}
            </div>
          </Card>
        </motion.div>

        {/* 8. Kalender + aktivitas */}
        <motion.div {...sectionAnim} className="flex flex-wrap items-stretch gap-4">
          <Card className="min-w-0 flex-[2] basis-[520px]">
            <CardHeader className="flex-wrap"><CardTitle>Kalender disiplin laporan</CardTitle><CalendarLegend /></CardHeader>
            <div className="p-5 pt-4">
              <ReportCalendar stats={STATS} onCell={(u, d) => open({ kind: "report", userId: u, date: d })} onDay={(d) => open({ kind: "day", date: d })} />
            </div>
          </Card>
          <Card className="min-w-0 flex-1 basis-[300px]">
            <CardHeader>
              <CardTitle>Aktivitas terbaru</CardTitle>
              <Button variant="link" size="sm" onClick={() => open({ kind: "activity" })}>Semua</Button>
            </CardHeader>
            <ol className="m-0 list-none px-5 pb-3 pt-2">
              {ACTIVITY.slice(0, 6).map((a, i) => {
                const m = MEMBERS.find((x) => x.id === a.user_id)!;
                return (
                  <li key={i} className="flex gap-3 border-b border-[var(--s3-border)] py-2.5 last:border-0">
                    <Avatar name={m.nickname} size={32} />
                    <span className="min-w-0 flex-1 text-[13px] leading-snug">
                      <strong>{m.nickname}</strong> {a.kind === "laporan" ? `mengirim laporan${a.meta === "Terlambat" ? " (terlambat)" : ""}` : a.kind === "acc" ? `mendapat ACC: ${a.title}` : `menyelesaikan ${a.title}`}
                      <span className="block text-[12px] text-[var(--s3-muted)]">{hhmm(a.at)} WIB</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </Card>
        </motion.div>
      </motion.main>
      <MobileBottomNav onNav={(l) => setNotice(l)} onOpenMore={() => setMoreOpen(true)} />
      <MoreNavDialog open={moreOpen} onClose={() => setMoreOpen(false)} dark={dark} onTheme={onTheme} onNav={(l) => setNotice(l)} />
    </div>
  );
}

/**
 * Prototipe Dashboard SPV v3 (DATA CONTOH). Tidak membaca atau menulis database.
 * Tema dipasang di <html data-spv3> agar isi portal (dialog, tooltip, dropdown) ikut bertema.
 */
export function Spv3Dashboard({ initialTheme = "light" }: { initialTheme?: "light" | "dark" }) {
  const [dark, setDark] = React.useState(initialTheme === "dark");
  React.useEffect(() => {
    const el = document.documentElement;
    el.dataset.spv3 = dark ? "dark" : "light";
    return () => { delete el.dataset.spv3; };
  }, [dark]);
  return (
    <TooltipProvider delayDuration={120}>
      <DetailProvider>
        <div data-spv3={dark ? "dark" : "light"} className="min-h-dvh bg-[var(--s3-canvas)] p-3 font-sans text-[var(--s3-text)] transition-colors duration-200 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-4 md:p-4 [padding-left:max(0.75rem,env(safe-area-inset-left))] [padding-right:max(0.75rem,env(safe-area-inset-right))]">
          <Overview dark={dark} onTheme={() => setDark((d) => !d)} />
          <DetailHost />
        </div>
      </DetailProvider>
    </TooltipProvider>
  );
}
