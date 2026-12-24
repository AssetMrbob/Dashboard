import "server-only";
import type { KpiIndicator, KpiRealisasi, Period, Profile, Todo, DailyReport } from "@/lib/types";
import { calculateKpiProgress, loadStaffLiveDashboard } from "@/lib/staff-loader";
import type { StaffKpiProgress } from "@/lib/staff-types";
import { loadLeaderLiveDashboard } from "@/lib/leader-loader";
import { loadSpvLiveDashboard } from "@/lib/spv-live-loader";
import type { SpvMemberStat, SpvSummary } from "@/lib/spv-live-types";
import { loadKpiProposals } from "@/lib/kpi-proposals";
import { applyEffectiveWeights, loadEffectiveWeights } from "@/lib/kpi-effective-weights";
import { activeSourceRules } from "@/lib/kpi-source-validation";
import { effectiveFollowerTarget, isFollowerTarget } from "@/lib/follower-target-yoy";
import { loadFollowerBaseline } from "@/lib/follower-target-yoy-server";
import { erPostingan, type SocialPost } from "@/lib/social-posts";
import { judulDariCaption, type SocialDaily } from "@/lib/performa";
import { videoRetention } from "@/lib/video-retention";
import { getAdCtr, selectMarketingAds, type AdsRow } from "@/lib/ads-creative";
import { muatIklanApi, muatRetensiTiktok, muatRetensiYoutube, muatYoutube } from "@/lib/integrasi/sumber";
import { pisahMarketing, ringkasIklan, ytRingkas, type AdLabel } from "@/lib/integrasi/ads-api";
import { stage, type ContentItem } from "@/lib/content";
import { addDays, formatDate } from "@/lib/date";
import { bersih, type AiViewer, type ResolvedContext } from "./context";
import { itemData, ItemTolak } from "./item";
import { rangeLabel, resolveRange, type Range } from "./period";
import type { Block, DataCall, SourceRef } from "./types";

/** Hasil satu sumber: `text` untuk model, `blocks` dibuat dari angka asli (model hanya memilih id-nya). */
export type DataResult = { call: DataCall; ok: boolean; text: string; blocks: Block[]; source: SourceRef | null };
type Ctx = { v: AiViewer; c: ResolvedContext };

const nf = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
const n = (x: number | null | undefined) => (x === null || x === undefined || !Number.isFinite(Number(x)) ? "tidak tersedia" : nf.format(Number(x)));
const pct = (x: number | null | undefined) => (x === null || x === undefined ? "tidak tersedia" : `${nf.format(x)}%`);
const delta = (now: number | null, before: number | null) => (now === null || before === null || before === 0 ? null : ((now - before) / before) * 100);
const arah = (d: number | null) => (d === null ? "pembanding tidak tersedia" : `${d >= 0 ? "+" : ""}${nf.format(d)}% vs periode sebelumnya`);
const sum = (xs: (number | null | undefined)[]) => { const ok = xs.filter((x): x is number => x !== null && x !== undefined && Number.isFinite(Number(x))).map(Number); return ok.length ? ok.reduce((a, b) => a + b, 0) : null; };
const avg = (xs: (number | null | undefined)[]) => { const ok = xs.filter((x): x is number => x !== null && x !== undefined && Number.isFinite(Number(x))).map(Number); return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null; };
const hari = (d: string) => formatDate(d, { day: "numeric", month: "short" });
const V3 = "/preview-dashboard/";

class Tolak extends Error {}
const src = (label: string, period: string | null, href: string | null): SourceRef => ({ label, period, href, fetchedAt: new Date().toISOString() });
const cek = (e: { message: string } | null) => { if (e) throw new Error("query"); };

function person(ctx: Ctx, name: string | null): Profile {
  if (!name || /^(saya|aku|diri sendiri)$/i.test(name.trim())) return ctx.v.profile;
  const q = name.trim().toLowerCase();
  const hit = ctx.v.members.find((m) => m.nickname.toLowerCase() === q) ?? ctx.v.members.find((m) => m.full_name.toLowerCase().includes(q));
  if (!hit) throw new Tolak("Anggota itu tidak ada dalam cakupan akses akun ini.");
  return hit;
}
const milik = (ctx: Ctx, p: Profile) => (p.id === ctx.v.profile.id ? "kamu" : bersih(p.nickname, 40));
const range = (ctx: Ctx, call: DataCall, fallback: NonNullable<DataCall["periode"]>): Range => resolveRange(call.periode ?? fallback, ctx.v.today, ctx.c.period, ctx.c.prevPeriod);
const kpiPeriod = (ctx: Ctx, call: DataCall) => (call.periode === "periode_kpi_lalu" || call.periode === "bulan_lalu" ? ctx.c.prevPeriod : ctx.c.period);

// ---------- KPI: memakai rumus dan sumber resmi halaman Scorecard ----------
async function loadKpi(ctx: Ctx, user: Profile, period: Period) {
  const db = ctx.v.db;
  const r = await db.from("kpi_indicators").select("*").eq("user_id", user.id).eq("period_id", period.id).order("sort_order").returns<KpiIndicator[]>();
  cek(r.error);
  const stored = r.data ?? [];
  if (!stored.length) return { progress: [] as StaffKpiProgress[], score: null };
  const baseline = stored.some(isFollowerTarget) ? await loadFollowerBaseline(db, period) : null;
  const indicators = applyEffectiveWeights(stored.map((i) => effectiveFollowerTarget(i, baseline)), await loadEffectiveWeights(db, period.id));
  const real = await db.from("kpi_realisasi").select("*").in("indicator_id", indicators.map((i) => i.id)).returns<KpiRealisasi[]>();
  cek(real.error);
  const { usulan, staleIds } = await loadKpiProposals(db, user, period, indicators, false);
  const k = calculateKpiProgress(indicators, (real.data ?? []).map((x) => ({ ...x, source_stale: staleIds.has(x.indicator_id) })), usulan, { role: user.role, active: activeSourceRules(period) });
  return { progress: k.progress, score: k.overallScore };
}
const kpiLine = (k: StaffKpiProgress) => `- ${bersih(k.name, 80)} | target ${k.direction === "min" ? "maks " : ""}${n(k.target)} ${bersih(k.unit, 12)} | realisasi ${k.realisasi === null ? "belum ada data" : n(k.realisasi)} | capaian ${k.realisasi === null ? "-" : k.progressPct + "%"} | bobot ${n(k.weight)}`;
const kpiBlock = (id: string, title: string, list: StaffKpiProgress[]): Block[] => (list.length ? [{ id, type: "progress", title, items: list.slice(0, 14).map((k) => ({ label: bersih(k.name, 110), value: k.realisasi === null ? "–" : n(k.realisasi), target: n(k.target), pct: k.realisasi === null ? null : Math.max(0, Math.min(100, k.progressPct)) })) }] : []);

async function kpi(ctx: Ctx, call: DataCall): Promise<Omit<DataResult, "call" | "ok">> {
  const p = person(ctx, call.anggota), period = kpiPeriod(ctx, call);
  if (!period) throw new Tolak("Periode KPI yang diminta belum tersedia.");
  const k = await loadKpi(ctx, p, period), label = rangeLabel(period.start_date, period.end_date);
  if (!k.progress.length) throw new Tolak(`Belum ada indikator KPI untuk ${milik(ctx, p)} pada ${label}.`);
  return { text: `KPI ${milik(ctx, p)} | periode ${label} (${period.status})\nSkor resmi (hanya realisasi tervalidasi): ${k.score === null ? "belum tersedia" : n(k.score)}\n${k.progress.map(kpiLine).join("\n")}`,
    blocks: kpiBlock("kpi", `Capaian KPI · ${p.id === ctx.v.profile.id ? "Saya" : bersih(p.nickname, 40)}`, k.progress), source: src("KPI Scorecard", label, `${V3}kpi-v3${p.id === ctx.v.profile.id ? "" : `?u=${p.id}`}`) };
}

async function kpiTim(ctx: Ctx, call: DataCall): Promise<Omit<DataResult, "call" | "ok">> {
  const period = kpiPeriod(ctx, call);
  if (!period) throw new Tolak("Periode KPI yang diminta belum tersedia.");
  const people = ctx.v.members.filter((m) => m.role !== "super_admin").slice(0, 16);
  const rows: { m: Profile; score: number | null; progress: StaffKpiProgress[] }[] = [];
  for (let i = 0; i < people.length; i += 4) rows.push(...await Promise.all(people.slice(i, i + 4).map(async (m) => ({ m, ...(await loadKpi(ctx, m, period)) }))));
  const label = rangeLabel(period.start_date, period.end_date), has = rows.filter((r) => r.progress.length);
  if (!has.length) throw new Tolak(`Belum ada indikator KPI tim pada ${label}.`);
  const line = (r: (typeof rows)[number]) => {
    const low = r.progress.filter((k) => k.status !== "tercapai").sort((a, b) => a.progressPct - b.progressPct).slice(0, 3);
    return `- ${bersih(r.m.nickname, 40)} (${ctx.v.teams.find((t) => t.id === r.m.team_id)?.name ?? "-"}, ${r.m.role === "leader" ? "Leader" : "Staff"}) | skor ${r.score === null ? "belum tervalidasi" : n(r.score)} | tercapai ${r.progress.filter((k) => k.status === "tercapai").length}/${r.progress.length} | terendah: ${low.map((k) => `${bersih(k.name, 45)} ${k.realisasi === null ? "tanpa data" : k.progressPct + "%"}`).join("; ") || "-"}`;
  };
  const pts = has.map((r) => ({ x: bersih(r.m.nickname, 20), y: Math.round((r.progress.filter((k) => k.status === "tercapai").length / r.progress.length) * 100) }));
  return { text: `KPI per anggota | periode ${label}\n${has.map(line).join("\n")}`, blocks: pts.length > 1 ? [{ id: "kpi_tim", type: "bar", title: "Indikator KPI tercapai per anggota (%)", series: "% tercapai", points: pts }] : [], source: src("KPI tim", label, `${V3}kpi-management-v3`) };
}

// ---------- Ringkasan pribadi & tim ----------
async function ringkasan(ctx: Ctx, call: DataCall): Promise<Omit<DataResult, "call" | "ok">> {
  const p = person(ctx, call.anggota);
  const r = await loadStaffLiveDashboard(ctx.v.db, p);
  if (!r.success) throw new Error("loader");
  const d = r.data, s = d.summary, label = d.period ? rangeLabel(d.period.start_date, d.period.end_date) : hari(d.today);
  const low = d.kpiProgress.filter((k) => k.status !== "tercapai").sort((a, b) => a.progressPct - b.progressPct).slice(0, 6);
  const text = `Ringkasan ${milik(ctx, p)} | periode KPI berjalan ${label} | data per ${hari(d.today)} ${d.nowTime}
To-do hari ini ${s.todayDone}/${s.todayTotal} selesai; periode ${s.periodDone}/${s.periodTotal} selesai
Laporan tepat waktu ${s.onTimeReports}/${s.expectedReports} (disiplin ${s.discipline}%); laporan hari ini ${d.todayReport ? (d.todayReport.on_time ? "terkirim tepat waktu" : "terkirim terlambat") : "belum terkirim"}
Output selesai ${s.outputsTotal}; skor KPI resmi ${s.overallKpiScore === null ? "belum tersedia" : n(s.overallKpiScore)}
KPI belum tercapai (${d.kpiProgress.filter((k) => k.status !== "tercapai").length} dari ${d.kpiProgress.length}):\n${low.map(kpiLine).join("\n") || "- tidak ada"}
Deadline terdekat:\n${d.upcomingDeadlines.map((t) => `- ${bersih(t.title, 80)} | ${t.deadline} | ${t.progress}%`).join("\n") || "- tidak ada"}`;
  const metrics: Block = { id: "ringkasan", type: "metrics", title: `Ringkasan · ${label}`, items: [
    { label: "To-do periode", value: `${s.periodDone}/${s.periodTotal}`, sub: "selesai" }, { label: "Laporan tepat waktu", value: `${s.discipline}%`, sub: `${s.onTimeReports}/${s.expectedReports} hari`, tone: s.discipline >= 90 ? "ok" : s.discipline >= 70 ? "warn" : "bad" },
    { label: "Output selesai", value: String(s.outputsTotal) }, { label: "Skor KPI", value: s.overallKpiScore === null ? "–" : n(s.overallKpiScore), sub: "tervalidasi" }] };
  return { text, blocks: [metrics, ...kpiBlock("kpi", "Capaian KPI", d.kpiProgress)], source: src("Dashboard & KPI", label, p.id === ctx.v.profile.id ? `${V3}${ctx.v.profile.role === "member" ? "staff-v3?mode=live" : "kpi-v3"}` : `${V3}kpi-v3?u=${p.id}`) };
}

const teamLine = (s: SpvSummary) => `to-do ${s.periodDone}/${s.periodTotal}; output ${s.outputs}; disiplin laporan ${s.discipline}%; laporan hari ini ${s.sent}/${s.members} (belum ${s.missingToday}, telat ${s.lateToday})`;
const memberLine = (s: SpvMemberStat) => `- ${bersih(s.nickname, 40)} (${bersih(s.teamName, 30)}) | to-do ${s.periodDone}/${s.periodTotal} | output ${s.outputs} | disiplin ${s.discipline}% (${s.onTime}/${s.expected}) | hari ini ${s.todayReport ? (s.todayReport.on_time ? "lapor tepat waktu" : "lapor telat") : s.absentToday ? `tidak masuk (${s.absentToday})` : "belum lapor"}`;
async function tim(ctx: Ctx): Promise<Omit<DataResult, "call" | "ok">> {
  const { db, profile } = ctx.v;
  if (profile.role === "super_admin") {
    const r = await loadSpvLiveDashboard(db, profile);
    if (!r.success) throw new Error("loader");
    const d = r.data, label = d.period ? rangeLabel(d.period.start_date, d.period.end_date) : hari(d.today);
    const teams = d.teamSummaries.filter((t) => t.stats.length), [a, b] = teams;
    const rate = (s: SpvSummary) => (s.periodTotal ? Math.round((s.periodDone / s.periodTotal) * 100) : 0);
    const blocks: Block[] = a && b ? [{ id: "banding_tim", type: "compare", title: `Perbandingan tim · ${label}`, left: bersih(a.team.name, 30), right: bersih(b.team.name, 30), rows: [
      { label: "To-do selesai", left: a.summary.periodDone, right: b.summary.periodDone }, { label: "Penyelesaian to-do", left: rate(a.summary), right: rate(b.summary), unit: "%" },
      { label: "Output", left: a.summary.outputs, right: b.summary.outputs }, { label: "Disiplin laporan", left: a.summary.discipline, right: b.summary.discipline, unit: "%" }] }] : [];
    return { text: `Performa divisi | periode berjalan ${label} | per ${hari(d.today)} ${d.nowTimeText}\nDivisi: ${teamLine(d.summary)}\n${teams.map((t) => `Tim ${bersih(t.team.name, 30)} (${t.summary.members} orang): ${teamLine(t.summary)}; penyelesaian ${rate(t.summary)}%`).join("\n")}\nAnggota:\n${d.stats.map(memberLine).join("\n")}`,
      blocks: [...blocks, trendBlock(d.trend)].filter((x): x is Block => !!x), source: src("Dashboard SPV", label, `${V3}spv-live`) };
  }
  const r = await loadLeaderLiveDashboard(db, profile);
  if (!r.success) throw new Tolak("Data tim tidak tersedia untuk akun ini.");
  const d = r.data, label = d.period ? rangeLabel(d.period.start_date, d.period.end_date) : hari(d.today);
  return { text: `Performa tim ${bersih(d.team.name, 30)} (hanya tim sendiri) | periode berjalan ${label} | per ${hari(d.today)} ${d.nowTime}\n${teamLine(d.summary)}\nAnggota:\n${d.members.map(memberLine).join("\n")}`,
    blocks: [trendBlock(d.trend)].filter((x): x is Block => !!x), source: src("Dashboard Tim", label, `${V3}leader-v3?mode=live`) };
}
function trendBlock(t: { day: string; done: number }[]): Block | null {
  const pts = t.slice(-31).map((x) => ({ x: hari(x.day), y: x.done }));
  return pts.length > 1 ? { id: "tren_todo", type: "line", title: "To-do selesai per hari", series: "Selesai", points: pts } : null;
}

// ---------- Kerja harian ----------
async function todo(ctx: Ctx, call: DataCall): Promise<Omit<DataResult, "call" | "ok">> {
  const p = person(ctx, call.anggota), t = ctx.v.today;
  const r = await ctx.v.db.from("todos").select("title,date,deadline,progress,done,category,output_type").eq("user_id", p.id).eq("is_idea", false).gte("date", addDays(t, -30)).lte("date", addDays(t, 7)).order("date").limit(400)
    .returns<Pick<Todo, "title" | "date" | "deadline" | "progress" | "done" | "category" | "output_type">[]>();
  cek(r.error);
  const open = (r.data ?? []).filter((x) => !x.done), late = open.filter((x) => (x.deadline ?? x.date) < t), today = open.filter((x) => x.date === t && !late.includes(x)), next = open.filter((x) => x.date > t && !late.includes(x));
  const line = (x: (typeof open)[number]) => `- ${bersih(x.title, 90)} | tgl ${x.date}${x.deadline ? ` | deadline ${x.deadline}` : ""} | ${x.progress}%${x.output_type ? ` | ${bersih(x.output_type, 30)}` : ""}`;
  const doneToday = (r.data ?? []).filter((x) => x.done && x.date === t).length;
  return { text: `To-do ${milik(ctx, p)} | 30 hari terakhir s.d. 7 hari ke depan | hari ini ${t}\nSelesai hari ini ${doneToday}; terbuka ${open.length}\nLewat waktu (${late.length}):\n${late.slice(-10).map(line).join("\n") || "- tidak ada"}\nHari ini (${today.length}):\n${today.slice(0, 12).map(line).join("\n") || "- tidak ada"}\nBerikutnya (${next.length}):\n${next.slice(0, 8).map(line).join("\n") || "- tidak ada"}`,
    blocks: [{ id: "todo", type: "metrics", title: "To-do terbuka", items: [{ label: "Lewat waktu", value: String(late.length), tone: late.length ? "bad" : "ok" }, { label: "Hari ini", value: String(today.length) }, { label: "Berikutnya", value: String(next.length) }, { label: "Selesai hari ini", value: String(doneToday), tone: "ok" }] }],
    source: src("To-do", `per ${hari(t)}`, p.id === ctx.v.profile.id ? `${V3}todo-v3` : null) };
}

async function laporan(ctx: Ctx, call: DataCall): Promise<Omit<DataResult, "call" | "ok">> {
  const p = person(ctx, call.anggota), rg = range(ctx, call, "7_hari");
  const r = await ctx.v.db.from("daily_reports").select("date,on_time,notes,problems,todo_summary").eq("user_id", p.id).gte("date", rg.start).lte("date", rg.end).order("date", { ascending: false }).limit(31).returns<Pick<DailyReport, "date" | "on_time" | "notes" | "problems" | "todo_summary">[]>();
  cek(r.error);
  const rows = r.data ?? [];
  if (!rows.length) throw new Tolak(`Belum ada laporan harian ${milik(ctx, p)} pada ${rg.label}.`);
  const done = (x: (typeof rows)[number]) => x.todo_summary?.filter((t) => t.done).length ?? 0;
  const pts = [...rows].reverse().map((x) => ({ x: hari(x.date), y: done(x) }));
  return { text: `Laporan harian ${milik(ctx, p)} | ${rg.label}\nTerkirim ${rows.length}, tepat waktu ${rows.filter((x) => x.on_time).length}\n${rows.slice(0, 10).map((x) => `- ${x.date} ${x.on_time ? "tepat waktu" : "telat"} | to-do ${done(x)}/${x.todo_summary?.length ?? 0}: ${(x.todo_summary ?? []).slice(0, 5).map((t) => bersih(t.title, 50) + (t.done ? "" : ` (${t.progress}%)`)).join("; ")}${x.problems ? ` | kendala: ${bersih(x.problems, 140)}` : ""}${x.notes ? ` | catatan: ${bersih(x.notes, 100)}` : ""}`).join("\n")}`,
    blocks: pts.length > 1 ? [{ id: "laporan", type: "bar", title: "To-do selesai per laporan", series: "Selesai", points: pts }] : [], source: src("Laporan harian", rg.label, p.id === ctx.v.profile.id ? `${V3}reporting-v3` : `${V3}laporan-v3`) };
}

async function project(ctx: Ctx, call: DataCall): Promise<Omit<DataResult, "call" | "ok">> {
  const p = person(ctx, call.anggota), team = !call.anggota && ctx.v.profile.role !== "member";
  let q = ctx.v.db.from("projects").select("title,status,progress,deadline,kind,user_id").eq("archived", false).neq("status", "selesai").order("deadline", { nullsFirst: false }).limit(20);
  if (!team) q = q.eq("user_id", p.id);
  const [pr, tk] = await Promise.all([q.returns<{ title: string; status: string; progress: number; deadline: string | null; kind: string; user_id: string }[]>(),
    ctx.v.db.from("project_tasks").select("title,status,progress,deadline").eq("pic_id", p.id).neq("status", "selesai").order("deadline", { nullsFirst: false }).limit(12).returns<{ title: string; status: string; progress: number; deadline: string | null }[]>()]);
  cek(pr.error);
  const line = (x: { title: string; status: string; progress: number; deadline: string | null }) => `- ${bersih(x.title, 90)} | ${x.status} | ${x.progress}% | deadline ${x.deadline ?? "-"}${x.deadline && x.deadline < ctx.v.today ? " (LEWAT)" : ""}`;
  return { text: `Project aktif ${team ? "dalam akses akun" : milik(ctx, p)} | hari ini ${ctx.v.today}\n${(pr.data ?? []).map(line).join("\n") || "- tidak ada"}\nTugas project milik ${milik(ctx, p)}:\n${(tk.data ?? []).map(line).join("\n") || "- tidak ada"}`, blocks: [], source: src("Project", `per ${hari(ctx.v.today)}`, `${V3}project-v3`) };
}

// ---------- Sosmed & konten ----------
const sosPlatform = (ctx: Ctx, call: DataCall) => (call.platform === "tiktok" || (call.platform !== "instagram" && ctx.c.platform === "tiktok") ? "tiktok" as const : "instagram" as const);
const NAMA = { instagram: "Instagram", tiktok: "TikTok" } as const;
async function sosmed(ctx: Ctx, call: DataCall): Promise<Omit<DataResult, "call" | "ok">> {
  const pf = sosPlatform(ctx, call), rg = range(ctx, call, "28_hari");
  const r = await ctx.v.db.from("social_daily").select("metric_date,followers,views,reach,accounts_engaged").eq("platform", pf).gte("metric_date", rg.prev.start).lte("metric_date", rg.end).order("metric_date").limit(400).returns<SocialDaily[]>();
  cek(r.error);
  const cut = (a: string, b: string) => (r.data ?? []).filter((x) => x.metric_date >= a && x.metric_date <= b);
  const now = cut(rg.start, rg.end), prev = cut(rg.prev.start, rg.prev.end);
  if (!now.length) throw new Tolak(`Data harian akun ${NAMA[pf]} untuk ${rg.label} belum tersedia.`);
  const growth = (x: SocialDaily[]) => { const f = x.filter((d) => d.followers !== null); return f.length > 1 ? f[f.length - 1].followers! - f[0].followers! : null; };
  const views = sum(now.map((x) => x.views)), reach = sum(now.map((x) => x.reach)), last = [...now].reverse().find((x) => x.followers !== null)?.followers ?? null;
  const dv = delta(views, sum(prev.map((x) => x.views))), dr = delta(reach, sum(prev.map((x) => x.reach)));
  const pts = now.filter((x) => (pf === "tiktok" ? x.views : x.reach ?? x.views) !== null).slice(-62).map((x) => ({ x: hari(x.metric_date), y: Number(pf === "tiktok" ? x.views : x.reach ?? x.views) }));
  return { text: `Akun ${NAMA[pf]} | ${rg.label} (data ${now.length} hari, terakhir ${now[now.length - 1].metric_date})\nFollower ${n(last)}; pertumbuhan ${n(growth(now))} (periode sebelumnya ${n(growth(prev))})\nViews ${n(views)} (${arah(dv)})\nReach ${n(reach)} (${arah(dr)})\nHari tertinggi: ${[...pts].sort((a, b) => b.y - a.y).slice(0, 3).map((x) => `${x.x} ${n(x.y)}`).join("; ")}`,
    blocks: [{ id: "akun", type: "metrics", title: `${NAMA[pf]} · ${rg.label}`, items: [{ label: "Follower", value: last === null ? "–" : n(last), sub: growth(now) === null ? undefined : `${growth(now)! >= 0 ? "+" : ""}${n(growth(now))} periode ini` }, { label: "Views", value: views === null ? "–" : n(views), sub: dv === null ? undefined : arah(dv).replace("periode sebelumnya", "sebelumnya") }, { label: "Reach", value: reach === null ? "–" : n(reach), sub: dr === null ? undefined : arah(dr).replace("periode sebelumnya", "sebelumnya") }] },
      ...(pts.length > 1 ? [{ id: "tren_akun", type: "line" as const, title: `${pf === "tiktok" ? "Views" : "Reach"} harian ${NAMA[pf]}`, series: pf === "tiktok" ? "Views" : "Reach", points: pts }] : [])],
    source: src(`Performa ${NAMA[pf]}`, rg.label, `${V3}social-v3?platform=${pf}`) };
}

async function konten(ctx: Ctx, call: DataCall): Promise<Omit<DataResult, "call" | "ok">> {
  const pf = sosPlatform(ctx, call), rg = range(ctx, call, "28_hari"), db = ctx.v.db;
  const r = await db.from("social_posts").select("*").eq("platform", pf).gte("published_at", `${rg.prev.start}T00:00:00+07:00`).lte("published_at", `${rg.end}T23:59:59+07:00`).order("published_at", { ascending: false }).limit(1000).returns<SocialPost[]>();
  cek(r.error);
  const all = r.data ?? [], startMs = Date.parse(`${rg.start}T00:00:00+07:00`), prevEnd = Date.parse(`${addDays(rg.prev.end, 1)}T00:00:00+07:00`);
  let now = all.filter((p) => Date.parse(p.published_at) >= startMs);
  const prev = all.filter((p) => Date.parse(p.published_at) < prevEnd);
  let owner = "";
  const linked = now.map((p) => p.content_item_id).filter((x): x is string => !!x);
  const items = linked.length ? (await db.from("content_items").select("id,title,pic_id").in("id", linked.slice(0, 300)).returns<{ id: string; title: string; pic_id: string | null }[]>()).data ?? [] : [];
  const itemOf = new Map(items.map((i) => [i.id, i]));
  if (call.anggota) {
    const p = person(ctx, call.anggota);
    now = now.filter((x) => x.content_item_id && itemOf.get(x.content_item_id)?.pic_id === p.id); owner = ` | PIC ${milik(ctx, p)}`;
    if (!now.length) throw new Tolak(`Tidak ada konten ${NAMA[pf]} dengan PIC ${milik(ctx, p)} yang tersambung ke data performa pada ${rg.label}.`);
  }
  if (!now.length) throw new Tolak(`Belum ada konten ${NAMA[pf]} yang terbit pada ${rg.label}.`);
  const title = (p: SocialPost) => bersih(itemOf.get(p.content_item_id ?? "")?.title ?? judulDariCaption(p.caption) ?? `Postingan ${hari(p.published_at)}`, 80);
  const ret = (p: SocialPost) => videoRetention(p.kind !== "feed", pf === "instagram", { watchSeconds: p.avg_watch_seconds, skipRate: p.skip_rate });
  const line = (p: SocialPost) => { const v = ret(p); return `- "${title(p)}" | ${p.kind} | ${hari(p.published_at)} | views ${n(p.views)} | reach ${Number(p.reach) ? n(p.reach) : "-"} | ER ${pct(erPostingan(p))} | share ${n(p.shares)} save ${n(p.saves)}${p.kind === "feed" ? "" : ` | hook 3 dtk ${pct(v.hookRate)} | rata-rata tonton ${v.watchSeconds === null ? "tidak tersedia" : n(v.watchSeconds) + " dtk"}`}`; };
  const st = (x: SocialPost[]) => ({ views: sum(x.map((p) => p.views)), er: avg(x.map(erPostingan)), hook: avg(x.map((p) => ret(p).hookRate)), watch: avg(x.map((p) => ret(p).watchSeconds)) });
  const a = st(now), b = st(prev), ranked = [...now].sort((x, y) => Number(y.views) - Number(x.views));
  const key = call.kata_kunci ? bersih(call.kata_kunci, 80).toLowerCase() : "";
  const match = key ? now.filter((p) => `${title(p)} ${p.caption ?? ""}`.toLowerCase().includes(key)).slice(0, 4) : [];
  const low = ranked.length > 6 ? ranked.slice(-3) : [];
  const kind = (k: SocialPost["kind"]) => { const x = now.filter((p) => p.kind === k); return x.length ? `${k} ${x.length} konten, rata-rata views ${n(avg(x.map((p) => p.views)))}, ER ${pct(avg(x.map(erPostingan)))}` : null; };
  return { text: `Konten ${NAMA[pf]}${owner} | terbit ${rg.label}\nJumlah ${now.length}${owner ? "" : ` (sebelumnya ${prev.length})`}; views ${n(a.views)}; rata-rata ER ${pct(a.er)}; hook 3 dtk ${pct(a.hook)}; rata-rata tonton ${a.watch === null ? "tidak tersedia" : n(a.watch) + " dtk"}${owner ? "" : `\nPeriode sebelumnya ${rangeLabel(rg.prev.start, rg.prev.end)}: views ${n(b.views)}; ER ${pct(b.er)}; hook ${pct(b.hook)}; tonton ${n(b.watch)} dtk`}\nPer format: ${(["reel", "video", "feed"] as const).map(kind).filter(Boolean).join(" | ")}${match.length ? `\nCocok "${key}":\n${match.map(line).join("\n")}` : ""}\nTeratas (views):\n${ranked.slice(0, 5).map(line).join("\n")}${low.length ? `\nTerendah (views):\n${low.map(line).join("\n")}` : ""}\nCatatan: kurva retention organik Instagram/TikTok TIDAK tersedia (kurva hanya ada untuk YouTube dan TikTok Ads); di sini hanya hook 3 detik (Instagram) dan rata-rata durasi tonton.`,
    blocks: [{ id: "konten", type: "metrics", title: `Konten ${NAMA[pf]} · ${rg.label}`, items: [{ label: "Konten terbit", value: String(now.length) }, { label: "Views", value: a.views === null ? "–" : n(a.views) }, { label: "Rata-rata ER", value: a.er === null ? "–" : pct(a.er) }, { label: "Hook 3 detik", value: a.hook === null ? "–" : pct(a.hook), sub: a.hook === null ? "belum tersedia" : undefined }] },
      ...(ranked.length > 1 ? [{ id: "konten_teratas", type: "bar" as const, title: "Konten teratas menurut views", series: "Views", points: ranked.slice(0, 6).map((p) => ({ x: title(p).slice(0, 28), y: Number(p.views) })) }] : [])],
    source: src(`Konten ${NAMA[pf]}`, rg.label, `${V3}social-v3?platform=${pf}&tab=konten`) };
}

async function jadwal(ctx: Ctx, call: DataCall): Promise<Omit<DataResult, "call" | "ok">> {
  const t = ctx.v.today, back = call.periode && /lalu|kemarin/.test(call.periode) ? range(ctx, call, "minggu_lalu") : null, start = back?.start ?? t, end = back?.end ?? addDays(t, 13);
  const r = await ctx.v.db.from("content_items").select("title,platform,format,pic_id,script_status,production_status,thumbnail_status,content_status,publish_at").gte("publish_at", `${start}T00:00:00+07:00`).lte("publish_at", `${end}T23:59:59+07:00`).order("publish_at").limit(60).returns<ContentItem[]>();
  cek(r.error);
  const rows = r.data ?? [], label = rangeLabel(start, end), siap = rows.filter((x) => x.content_status).length;
  const nick = (id: string | null) => bersih(ctx.v.members.find((m) => m.id === id)?.nickname ?? (id ? "anggota lain" : "belum ada"), 30);
  return { text: `Kalender konten | ${label}\nTotal ${rows.length}; sudah ACC/terjadwal/terbit ${siap}; belum siap ${rows.length - siap}\n${rows.slice(0, 25).map((x) => `- ${hari(x.publish_at!)} | ${x.platform} | ${bersih(x.title, 70)} | tahap ${stage(x)} | naskah ${x.script_status} | PIC ${nick(x.pic_id)}`).join("\n") || "- kosong"}`, blocks: [], source: src("Kalender Konten", label, `${V3}calendar-v3`) };
}

/** Penurunan terbesar antar dua titik kurva, agar model tidak perlu menebak titik drop. */
export function dropTerbesar(p: { posisi: number; persen: number }[]) {
  let best: { dari: number; ke: number; turun: number } | null = null;
  for (let i = 1; i < p.length; i++) { const turun = p[i - 1].persen - p[i].persen; if (turun > 0 && (!best || turun > best.turun)) best = { dari: p[i - 1].posisi, ke: p[i].posisi, turun }; }
  return best;
}
const kurva = (id: string, title: string, p: { posisi: number; persen: number }[]): Block[] => (p.length > 1 ? [{ id, type: "line", title, series: "Penonton bertahan", unit: "%", points: p.map((x) => ({ x: `${x.posisi}%`, y: x.persen })) }] : []);
const kurvaText = (p: { posisi: number; persen: number }[]) => { const d = dropTerbesar(p), step = Math.max(1, Math.round(p.length / 10)); return `${p.filter((_, i) => i % step === 0 || i === p.length - 1).map((x) => `${x.posisi}%:${n(x.persen)}`).join(" ")}${d ? `; penurunan terbesar ${n(d.turun)} poin di posisi ${d.dari}-${d.ke}% durasi` : ""}`; };

// ---------- Iklan & YouTube: tanpa spend, CPL, CPM, atau omzet (di luar scope creative) ----------
async function iklan(ctx: Ctx, call: DataCall): Promise<Omit<DataResult, "call" | "ok">> {
  const pf = call.platform === "google" || call.platform === "tiktok" ? call.platform : !call.platform && (ctx.c.platform === "google" || (ctx.c.page.id === "ads" && ctx.c.platform === "tiktok")) ? (ctx.c.platform as "google" | "tiktok") : "meta";
  if (pf !== "meta") {
    const rg = range(ctx, call, "28_hari");
    const [h, l] = await Promise.all([muatIklanApi(pf, rg.start, rg.end), ctx.v.db.from("ads_api_labels").select("*").eq("platform", pf).limit(5000).returns<AdLabel[]>()]);
    if (!h.ok) throw new Tolak(`Data ${pf === "google" ? "Google Ads" : "TikTok Ads"} belum tersambung.`);
    const rows = pisahMarketing(ringkasIklan(h.data, l.data ?? [])).tampil.sort((a, b) => b.conversions - a.conversions), nama = pf === "google" ? "Google Ads" : "TikTok Ads";
    if (!rows.length) throw new Tolak(`Tidak ada iklan Marketing ${nama} pada ${rg.label}.`);
    // Kurva asli kuartil hanya ada di TikTok Ads; diambil untuk materi yang dicari atau dengan pemutaran terbanyak.
    const rt = pf === "tiktok" ? await muatRetensiTiktok(rg.start, rg.end) : null, ids = new Set(rows.map((x) => x.adId)), kw = call.kata_kunci?.toLowerCase();
    const cand = rt?.ok ? rt.data.filter((x) => ids.has(x.adId)).sort((a, b) => b.plays - a.plays) : [];
    const pick = (kw && cand.find((x) => rows.find((y) => y.adId === x.adId)?.adName.toLowerCase().includes(kw))) || cand[0];
    const pts = pick ? [{ posisi: 0, persen: 100 }, ...pick.kuartil.map((v, i) => ({ posisi: (i + 1) * 25, persen: Math.round((v / pick.plays) * 1000) / 10 }))] : [];
    const pickName = pick ? bersih(rows.find((y) => y.adId === pick.adId)?.adName, 60) : "";
    return { text: `${pick ? `Kurva retention "${pickName}" (posisi durasi:penonton%): ${kurvaText(pts)}\n` : ""}Materi iklan ${nama} | ${rg.label} | ${rows.length} iklan\nKonversi ${n(sum(rows.map((x) => x.conversions)))}; klik ${n(sum(rows.map((x) => x.clicks)))}; tayangan ${n(sum(rows.map((x) => x.impressions)))}\n${rows.slice(0, 8).map((x) => `- ${bersih(x.adName, 70)} | konversi ${n(x.conversions)} | CTR ${pct(x.ctr)} | klik ${n(x.clicks)}${x.hook2 === null ? "" : ` | hook 2 dtk ${pct(x.hook2)} | hold 6 dtk ${pct(x.hold6)}`}`).join("\n")}\nCatatan: platform ini melaporkan konversi, bukan leads CRM. Biaya iklan di luar cakupan.`,
      blocks: [...kurva("retensi_iklan", `Kurva retention · ${pickName}`, pts), ...(rows.length > 1 ? [{ id: "iklan", type: "bar" as const, title: `Konversi per materi · ${nama}`, series: "Konversi", points: rows.slice(0, 6).map((x) => ({ x: bersih(x.adName, 28), y: x.conversions })) }] : [])], source: src(nama, rg.label, `${V3}creative-v3?platform=${pf}`) };
  }
  const r = await ctx.v.db.from("ads_creative_snapshots").select("period_start,period_end,rows").order("period_end", { ascending: false }).order("imported_at", { ascending: false }).limit(6).returns<{ period_start: string; period_end: string; rows: AdsRow[] }[]>();
  cek(r.error);
  const seen = new Set<string>(), snaps = (r.data ?? []).filter((s) => { const k = s.period_start + s.period_end; return !seen.has(k) && !!seen.add(k); });
  if (!snaps.length) throw new Tolak("Belum ada data Creative Meta Ads yang diimpor.");
  const num = (x: string) => (x?.trim() ? (Number.isFinite(Number(x)) ? Number(x) : null) : null), [cur, before] = snaps;
  const rows = selectMarketingAds(cur.rows), label = rangeLabel(cur.period_start, cur.period_end), leads = sum(rows.map((x) => num(x.LEADS)));
  const top = [...rows].sort((a, b) => (num(b.LEADS) ?? 0) - (num(a.LEADS) ?? 0)), prevLeads = before ? sum(selectMarketingAds(before.rows).map((x) => num(x.LEADS))) : null;
  const trend = [...snaps].reverse().map((s) => ({ x: `${hari(s.period_start)}–${hari(s.period_end)}`, y: sum(selectMarketingAds(s.rows).map((x) => num(x.LEADS))) })).filter((x): x is { x: string; y: number } => x.y !== null);
  return { text: `Materi iklan Meta (snapshot CSV terakhir) | ${label} | ${rows.length} iklan Marketing\nLeads ${n(leads)}${before ? ` (snapshot sebelumnya ${rangeLabel(before.period_start, before.period_end)}: ${n(prevLeads)}; panjang periode bisa berbeda)` : ""}\nTren leads antar-snapshot: ${trend.map((t) => `${t.x} ${n(t.y)}`).join("; ")}\nTeratas (leads):\n${top.slice(0, 8).map((x) => `- ${bersih(x["NAMA IKLAN"], 70)} | leads ${n(num(x.LEADS))} | CTR ${pct(getAdCtr(x))} | hook ${pct(num(x["HOOK RATE %"]))} | hold ${pct(num(x["HOLD RATE %"]))} | format ${bersih(x["FORMAT KONTEN"], 24)} | creator ${bersih(x.CREATOR, 24)}`).join("\n")}\nCatatan: biaya iklan dan omzet di luar cakupan Creative AI.`,
    blocks: [...(top.length > 1 ? [{ id: "leads", type: "bar" as const, title: `Leads per materi · ${label}`, series: "Leads", points: top.slice(0, 6).map((x) => ({ x: bersih(x["NAMA IKLAN"], 28), y: num(x.LEADS) ?? 0 })) }] : []), ...(trend.length > 1 ? [{ id: "tren_leads", type: "line" as const, title: "Leads antar-snapshot", series: "Leads", points: trend }] : [])],
    source: src("Creative Iklan Meta", label, `${V3}creative-v3`) };
}

async function youtube(ctx: Ctx, call: DataCall): Promise<Omit<DataResult, "call" | "ok">> {
  const rg = range(ctx, call, "28_hari"), h = await muatYoutube(rg.start, rg.end);
  if (!h.ok) throw new Tolak("Data YouTube belum tersambung.");
  const s = ytRingkas(h.data.harian), pts = h.data.harian.map((x) => ({ x: hari(x.day), y: x.views }));
  const kw = call.kata_kunci?.toLowerCase(), video = (kw && h.data.top.find((x) => x.title.toLowerCase().includes(kw))) || h.data.top[0];
  const rt = video ? await muatRetensiYoutube(video.videoId, ctx.v.today) : null, full = rt?.ok ? rt.data : [], rp = full.length > 60 ? full.filter((_, i) => i % 2 === 0 || i === full.length - 1) : full;
  return { text: `YouTube | ${rg.label}\n${rp.length > 1 ? `Kurva retention "${bersih(video.title, 70)}" sepanjang waktu (posisi durasi:penonton%; bisa >100% karena ditonton ulang): ${kurvaText(rp)}\n` : "Kurva retention video teratas belum tersedia dari YouTube.\n"}Views ${n(s.views)}; menit tonton ${n(s.minutes)}; rata-rata persentase tonton ${pct(s.avgViewPct)}; subscriber bersih ${n(s.netSubs)}\nVideo teratas:\n${h.data.top.slice(0, 6).map((x) => `- ${bersih(x.title, 80)} | views ${n(x.views)} | rata-rata ditonton ${pct(x.avgViewPct)} | subs +${x.subsGained}`).join("\n")}`,
    blocks: [...(video ? kurva("retensi", `Kurva retention · ${bersih(video.title, 70)}`, rp) : []), ...(pts.length > 1 ? [{ id: "youtube", type: "line" as const, title: "Views YouTube harian", series: "Views", points: pts.slice(-62) }] : [])], source: src("YouTube", rg.label, `${V3}youtube-v3`) };
}

const item = (ctx: Ctx) => itemData(ctx);
const HANDLER = { ringkasan, kpi, kpi_tim: kpiTim, tim, todo, laporan, project, sosmed, konten, jadwal, iklan, youtube, item } as const;

/** Satu pintu pengambilan data: izin role/tim dicek di sini, lalu RLS di database. */
export async function fetchData(v: AiViewer, c: ResolvedContext, call: DataCall, maxChars = 5200): Promise<DataResult> {
  const fail = (text: string): DataResult => ({ call, ok: false, text, blocks: [], source: null });
  if (!v.sources.includes(call.sumber)) return fail(`DITOLAK: akun ini tidak memiliki akses ke data "${call.sumber}". Sampaikan apa adanya; jangan menebak isinya.`);
  try {
    const r = await HANDLER[call.sumber]({ v, c }, call);
    return { call, ok: true, ...r, text: r.text.length > maxChars ? r.text.slice(0, maxChars) + "\n(dipotong)" : r.text };
  } catch (e) {
    return fail(e instanceof Tolak || e instanceof ItemTolak ? `TIDAK TERSEDIA: ${e.message}` : `TIDAK TERSEDIA: data "${call.sumber}" gagal dimuat saat ini.`);
  }
}
