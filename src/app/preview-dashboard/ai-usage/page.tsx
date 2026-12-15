import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader } from "@/components/spv3/page-header";
import { Pill, StatGrid } from "@/components/spv3/kit";
import { ChevronDown, ChartNoAxesCombined, Users, Settings, Cpu, Wallet } from "lucide-react";
import { getMe } from "@/lib/auth";
import { getCachedOpenAiUsage, getCachedOpenAiCostSince, openAiCreditScope } from "@/lib/ai/admin-usage-cache";
import { estimateCredit, type CreditSnapshot } from "@/lib/ai/credit-balance";
import { isUsageStale } from "@/lib/ai/usage-snapshot";
import { summarizeAiBudget } from "@/lib/ai/budget-summary";
import { AiSettingsForm, type AiSettingRow } from "./settings-form";
import { refreshAiUsage } from "./actions";
import { RefreshUsageButton } from "./refresh-button";
import { DailyCostChart } from "./daily-cost-chart";
import { summarizeAiActivity } from "@/lib/ai/activity-breakdown";
import { ActivityBreakdown } from "./activity-breakdown";
import { CreditEditor } from "./credit-editor";
import "@/components/spv3/theme.css";

export const metadata = { title: "AI Control Center", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type UsageRow = { feature: string; user_id: string; nickname: string | null; role: string; team_slug: string | null; paid_requests: number; cache_hits: number; errors: number; input_tokens: number; output_tokens: number; cost_usd: number };
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 6 });
const compactUsd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 3 });
const money = (value:number) => value !== 0 && Math.abs(value)<0.001 ? usd.format(value) : compactUsd.format(value);
const num = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
const ROLE: Record<string, string> = { super_admin: "SPV", leader: "Leader", member: "Staff" };
const FEATURE: Record<string, string> = { global: "Semua fitur AI", deep_insight: "Deep Insight", meeting_ai: "Meeting AI" };
const date = (day: number) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(day * 1000));
const failure = (reason: "not_configured" | "unauthorized" | "rate_limit" | "unavailable") => ({ not_configured: "Admin API Key belum tersedia.", unauthorized: "Akses admin OpenAI ditolak.", rate_limit: "OpenAI mengembalikan HTTP 429 saat membaca data biaya/penggunaan.", unavailable: "Data OpenAI belum tersedia." }[reason]);
const BUDGET_LABEL = {disabled:"Nonaktif",unavailable:"Tidak tersedia",unset:"Belum diatur",exhausted:"Limit habis",critical:"Hampir habis",warning:"Waspada",ok:"Aman"} as const;
const budgetTone = (state:keyof typeof BUDGET_LABEL) => state==="critical"||state==="exhausted"?"bad" as const:state==="warning"?"warn" as const:state==="ok"?"ok" as const:"neutral" as const;

function Detail({ title, sub, icon: Icon, children }: {title:string;sub:string;icon:typeof Wallet;children:ReactNode}) {
  return <details className="s3-surface group min-w-0">
    <summary className="s3-focus flex cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3.5 [&::-webkit-details-marker]:hidden">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--s3-nested)] text-[var(--s3-action-text)]"><Icon size={18} aria-hidden/></span>
      <span className="min-w-0 flex-1"><strong className="block text-sm font-semibold">{title}</strong><span className="mt-0.5 block text-xs text-[var(--s3-muted)]">{sub}</span></span>
      <ChevronDown size={17} aria-hidden className="shrink-0 text-[var(--s3-muted)] transition-transform group-open:rotate-180"/>
    </summary>
    <div className="min-w-0 space-y-4 border-t border-[var(--s3-border)] px-4 py-4">{children}</div>
  </details>;
}

export default async function AiUsagePage({ searchParams }: { searchParams: Promise<{ tema?: string }> }) {
  const { supabase, profile, team } = await getMe();
  if (profile.qa_only) redirect("/preview-dashboard/qc-v3?mode=operasional");
  if (profile.role !== "super_admin" || !profile.active) redirect("/preview-dashboard");
  const { tema } = await searchParams;
  const scope=openAiCreditScope();
  const [actual, { data: settings, error: settingsError }, { data: usage, error }, creditResult] = await Promise.all([
    getCachedOpenAiUsage(supabase),
    supabase.from("ai_settings").select("feature,enabled,monthly_budget_usd,monthly_request_cap,user_hourly_limit,user_daily_limit").order("feature").returns<AiSettingRow[]>(),
    supabase.rpc("ai_usage_summary", { p_month: null }),
    scope?supabase.from("ai_credit_balance").select("balance_usd,baseline_cost_usd,anchor_start,confirmed_at,costs_fetched_at").eq("scope",scope).maybeSingle<CreditSnapshot>():Promise.resolve({data:null,error:null}),
  ]);
  const rows = (usage ?? []) as UsageRow[];
  const { costs, text, audio } = actual;
  const credit=creditResult.data;
  const historical=credit&&credit.baseline_cost_usd!==null&&Number(credit.anchor_start)!==actual.start?await getCachedOpenAiCostSince(supabase,Number(credit.anchor_start)):null;
  const historicalCost=historical?.result;
  const current=historical?historicalCost?.ok?{...historicalCost.data,fetchedAt:historicalCost.fetchedAt}:null:costs.ok?{start:actual.start,total:costs.data.total,fetchedAt:costs.fetchedAt}:null;
  const creditRemaining=credit?estimateCredit({...credit,anchor_start:Number(credit.anchor_start)},current):null;
  const creditTime=credit?new Intl.DateTimeFormat("id-ID",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Jakarta"}).format(new Date(credit.confirmed_at)):null;
  const costStale=costs.ok&&(isUsageStale(costs.fetchedAt)||actual.issues.some(issue=>issue.startsWith("costs:")));
  const hasStale=[costs,text,audio].some(r=>r.ok&&isUsageStale(r.fetchedAt));
  const allOk = costs.ok && text.ok && audio.ok && !hasStale && actual.issues.length===0;
  const anyOk = costs.ok || text.ok || audio.ok;
  const month = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(actual.start * 1000));
  const checked = [costs, text, audio].flatMap(r => r.ok ? [r.fetchedAt] : []).sort()[0];
  const syncTime = checked ? new Intl.DateTimeFormat("id-ID",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Jakarta"}).format(new Date(checked)) : null;
  const totals = new Map<string, { feature: string; requests: number; cache: number; errors: number; reserved: number }>();
  for (const r of rows) {
    const item = totals.get(r.feature) || { feature:r.feature, requests:0, cache:0, errors:0,reserved:0 };
    item.requests += Number(r.paid_requests); item.cache += Number(r.cache_hits); item.errors += Number(r.errors); item.reserved += Number(r.cost_usd);
    totals.set(r.feature,item);
  }
  const ranked = [...totals.values()].sort((a,b)=>b.requests-a.requests);
  const topFeature = ranked.find(r=>r.requests>0);
  const activity = error ? null : summarizeAiActivity(rows);
  const topDay = costs.ok ? [...costs.data.daily].filter(r=>r.value>0).sort((a,b)=>b.value-a.value)[0] : undefined;
  const reserved = error ? null : ranked.reduce((sum,r)=>sum+r.reserved,0);
  const audioDiscrepancy = audio.ok && audio.data.requests===0 && audio.data.seconds===0 && ((text.ok&&text.data.models.some(r=>/transcrib/i.test(r.name)&&r.requests>0))||(costs.ok&&costs.data.items.some(r=>/transcrib/i.test(r.name)&&r.value>0)));
  const unavailable = !costs.ok ? failure(costs.reason) : !text.ok ? failure(text.reason) : !audio.ok ? failure(audio.reason) : actual.issues.length||hasStale?"Menampilkan data resmi terakhir. Sinkronisasi baru belum berhasil.":null;
  return (
    <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/ai-usage" initialTheme={tema === "gelap" ? "dark" : "light"}>
      <div className="mx-auto w-full max-w-5xl min-w-0 space-y-5 pb-6">
        <PageHeader title="AI Control Center" date={month}/>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Pill tone={allOk?"ok":anyOk?"warn":"bad"}>{allOk?"Terhubung":anyOk?(hasStale||actual.issues.length>0&&costs.ok?"Data terakhir":"Data sebagian"):"Tidak tersedia"}</Pill><span className="text-xs text-[var(--s3-muted)]">{syncTime?"Sinkron "+syncTime+" WIB":"Belum tersinkron"}</span></div>
          <div className="flex flex-wrap items-center gap-2">
            <form action={refreshAiUsage}><RefreshUsageButton/></form>
          </div>
        </div>
        <section className="s3-surface grid min-w-0 sm:grid-cols-2" aria-label="Ringkasan biaya dan saldo">
          <div className="flex min-w-0 flex-col items-center justify-center gap-2 px-4 py-5 text-center sm:py-6">
            <p className="text-sm font-medium text-[var(--s3-muted)]">{credit&&creditRemaining===null?"Saldo terakhir dicatat":"Sisa saldo kredit"}</p>
            <p className="s3-tnum break-words text-3xl font-bold tracking-tight text-[var(--s3-action-text)] sm:text-4xl">{creditRemaining!==null?money(creditRemaining):credit?money(Number(credit.balance_usd)):"—"}</p>
            <p className="text-xs text-[var(--s3-muted)]">{creditRemaining!==null?(current&&(isUsageStale(current.fetchedAt)||(historical?historical.issues.length>0:costStale))?"Estimasi berdasarkan biaya terakhir":"Estimasi dari saldo manual + biaya resmi"):credit?(credit.baseline_cost_usd===null?"Saldo manual · belum dikurangi biaya, konfirmasi ulang setelah sinkron":"Saldo terakhir dicatat · biaya belum tersinkron"):"Belum ada saldo yang dikonfirmasi"}</p>
            {creditRemaining!==null&&creditRemaining<=1&&<Pill tone="warn">Cek saldo / pertimbangkan top-up</Pill>}
            {credit&&<p className="text-xs text-[var(--s3-muted)]">Dicatat {money(Number(credit.balance_usd))} · {creditTime} WIB</p>}
            {creditResult.error&&<p className="text-xs text-[var(--s3-warn)]">Penyimpanan saldo belum tersedia.</p>}
            <CreditEditor available={!!scope&&!creditResult.error} existing={!!credit}/>
          </div>
          <div className="flex min-w-0 flex-col items-center justify-center gap-2 border-t border-[var(--s3-border)] px-4 py-5 text-center sm:border-l sm:border-t-0 sm:py-6">
            <p className="text-sm font-medium text-[var(--s3-muted)]">Biaya bulan ini</p>
            <p className="s3-tnum break-words text-3xl font-bold tracking-tight sm:text-4xl">{costs.ok?money(costs.data.total):"—"}</p>
            <p className="text-xs text-[var(--s3-muted)]">{costStale?"Data resmi terakhir · UTC":"Data resmi OpenAI · UTC"}</p>
          </div>
        </section>
        {unavailable&&<p role="status" className="text-xs text-[var(--s3-warn)]">{unavailable} Sinkronisasi dibatasi setiap 15 menit.</p>}
        <section className="s3-surface min-w-0 space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="text-base font-semibold">Penggunaan harian</h2>
            {topDay&&<p className="text-xs text-[var(--s3-muted)]">Tertinggi: <span className="font-semibold text-[var(--s3-text)]">{date(topDay.day)} · {money(topDay.value)}</span></p>}
          </div>
          {costs.ok?costs.data.daily.length>0?<DailyCostChart data={costs.data.daily.map(r=>({date:date(r.day),value:r.value}))}/>:<p className="py-3 text-center text-sm text-[var(--s3-muted)]">Belum ada biaya yang dilaporkan.</p>:<p className="py-3 text-center text-sm text-[var(--s3-muted)]">Data biaya belum tersedia.</p>}
          <div className="grid grid-cols-2 gap-y-4 items-start border-t border-[var(--s3-line)] pt-4 text-center md:grid-cols-4">
            <div className="min-w-0 space-y-1 px-2"><p className="text-xs text-[var(--s3-muted)]">Request model</p><p className="s3-tnum text-xl font-semibold">{text.ok?num.format(text.data.requests):"—"}</p></div>
            <div className="min-w-0 space-y-1 border-l border-[var(--s3-line)] px-2"><p className="text-xs text-[var(--s3-muted)]">Fitur paling aktif</p><p className="break-words text-sm font-semibold">{error?"Tidak tersedia":topFeature?FEATURE[topFeature.feature]??topFeature.feature:"—"}</p>{!error&&topFeature&&<p className="text-xs text-[var(--s3-muted)]">{num.format(topFeature.requests)} percobaan</p>}</div>
            <div className="min-w-0 space-y-1 px-3 md:border-l md:border-[var(--s3-line)]"><p className="text-xs text-[var(--s3-muted)]">Halaman / fitur digunakan</p><p className="s3-tnum text-xl font-semibold">{activity?num.format(activity.features.length):"—"}</p><p className="break-words text-xs leading-5 text-[var(--s3-muted)]">{activity?activity.features.map(r=>r.label).join(" · ")||"Belum ada aktivitas":"Log tidak tersedia"}</p></div>
            <div className="min-w-0 space-y-1 border-l border-[var(--s3-line)] px-3"><p className="text-xs text-[var(--s3-muted)]">Pengguna aktif</p><p className="s3-tnum text-xl font-semibold">{activity?num.format(activity.users.length):"—"}</p><p className="break-words text-xs leading-5 text-[var(--s3-muted)]">{activity?activity.users.map(r=>r.label).join(" · ")||"Belum ada aktivitas":"Log tidak tersedia"}</p></div>
          </div>
        </section>
        <ActivityBreakdown activity={activity}/>
        <section className="space-y-2" aria-label="Detail penggunaan">
          <h2 className="px-1 text-sm font-semibold">Detail</h2>
          <Detail title="Rincian biaya" sub="Biaya harian dan kategori" icon={ChartNoAxesCombined}>
            <p className="text-xs text-[var(--s3-muted)]">Biaya resmi organisasi OpenAI · UTC · dapat terlambat masuk.</p>
            {costs.ok?<div className="grid min-w-0 gap-5 lg:grid-cols-2">
              <div className="space-y-2"><h3 className="text-sm font-semibold">Biaya harian</h3>{costs.data.daily.some(r=>r.value!==0)?costs.data.daily.filter(r=>r.value!==0).map(row=>{
                const max=Math.max(0,...costs.data.daily.map(x=>Math.abs(x.value)));
                return <div key={row.day} className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-2 text-xs"><span className="text-[var(--s3-muted)]">{date(row.day)}</span><div className="h-1.5 overflow-hidden rounded-full bg-[var(--s3-track)]"><div className={row.value<0?"h-full rounded-full bg-[var(--s3-warn)]":"h-full rounded-full bg-[var(--s3-brand)]"} style={{width:(max?Math.abs(row.value)/max*100:0)+"%"}}/></div><span className="s3-tnum">{usd.format(row.value)}</span></div>;
              }):<p className="text-xs text-[var(--s3-muted)]">Belum ada biaya.</p>}<p className="text-xs text-[var(--s3-muted)]">Hari tanpa biaya disembunyikan.</p></div>
              <div className="space-y-2"><h3 className="text-sm font-semibold">Kategori</h3><div className="divide-y divide-[var(--s3-border)]">{costs.data.items.map(row=><div key={row.name} className="flex items-start gap-3 py-2 text-xs"><span className="min-w-0 flex-1 break-words">{row.name}</span><span className="s3-tnum shrink-0 font-medium">{usd.format(row.value)}</span></div>)}</div>{!costs.data.items.length&&<p className="text-xs text-[var(--s3-muted)]">Belum ada rincian biaya.</p>}</div>
            </div>:<p className="text-sm text-[var(--s3-warn)]">{failure(costs.reason)}</p>}
          </Detail>
          <Detail title="Penggunaan model" sub="Request, token, dan audio" icon={Cpu}>
            <StatGrid items={[
              {label:"Token",value:text.ok?num.format(text.data.input+text.data.output):"—",sub:"Input + output"},
              {label:"Audio dilaporkan",value:audio.ok&&!audioDiscrepancy?num.format(audio.data.seconds/60)+" mnt":"—",sub:audioDiscrepancy?"Durasi belum tersedia":audio.ok?num.format(audio.data.requests)+" request":"Data tidak tersedia"}
            ]}/>
            {audioDiscrepancy&&<p className="text-xs text-[var(--s3-muted)]">OpenAI mencatat penggunaan transkripsi pada model/biaya, tetapi endpoint durasi audio belum melaporkannya. Durasi tidak diasumsikan nol.</p>}
            {text.ok?<div className="divide-y divide-[var(--s3-border)]">{text.data.models.map(r=><div key={r.name} className="space-y-1 py-2.5 text-sm"><p className="break-words font-medium">{r.name}</p><p className="text-xs text-[var(--s3-muted)]">{num.format(r.requests)} request · {num.format(r.input)} input · {num.format(r.output)} output token</p></div>)}{!text.data.models.length&&<p className="text-xs text-[var(--s3-muted)]">Belum ada penggunaan model.</p>}</div>:<p className="text-xs text-[var(--s3-warn)]">{failure(text.reason)}</p>}
            {audio.ok?<div className="divide-y divide-[var(--s3-border)]">{audio.data.models.map(r=><div key={r.name} className="space-y-1 py-2.5 text-sm"><p className="break-words font-medium">{r.name}</p><p className="text-xs text-[var(--s3-muted)]">{num.format(r.requests)} transkripsi · {num.format(r.seconds/60)} menit</p></div>)}</div>:<p className="text-xs text-[var(--s3-warn)]">{failure(audio.reason)}</p>}
          </Detail>
          <Detail title="Aktivitas tim" sub="Pemakaian per fitur dan anggota" icon={Users}>
            <p className="text-xs text-[var(--s3-muted)]">Log internal dashboard · WIB · bukan biaya resmi per pengguna.</p>
            {error?<p className="text-sm text-[var(--s3-warn)]">Log penggunaan belum dapat dimuat.</p>:<>
              <div className="divide-y divide-[var(--s3-border)]">{ranked.map(r=><div key={r.feature} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span className="font-medium">{FEATURE[r.feature]??r.feature}</span><span className="text-xs text-[var(--s3-muted)]">{num.format(r.requests)} percobaan · {num.format(r.cache)} cache · {num.format(r.errors)} gagal</span></div>)}</div>
              <div className="min-w-0 overflow-x-auto">{!rows.length?<p className="text-sm text-[var(--s3-muted)]">Belum ada aktivitas.</p>:<table className="w-full min-w-[500px] text-left text-xs"><thead className="text-[var(--s3-muted)]"><tr>{["Pengguna","Role","Tim","Fitur","API","Cache","Gagal"].map((v,i)=><th key={v} className={"pb-2 font-medium "+(i>=4?"text-right":"")}>{v}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.feature+r.user_id} className="border-t border-[var(--s3-border)]"><td className="py-2.5">{r.nickname??"—"}</td><td>{ROLE[r.role]??r.role}</td><td>{r.team_slug??"—"}</td><td>{FEATURE[r.feature]??r.feature}</td><td className="s3-tnum text-right">{num.format(Number(r.paid_requests))}</td><td className="s3-tnum text-right">{num.format(Number(r.cache_hits))}</td><td className="s3-tnum text-right">{num.format(Number(r.errors))}</td></tr>)}</tbody></table>}</div>
            </>}
          </Detail>
          <Detail title="Pengaturan anggaran" sub="Limit global dan per fitur" icon={Settings}>
            <p className="text-xs text-[var(--s3-muted)]">Batas pengeluaran internal dashboard, bukan saldo kredit OpenAI.</p>
            {settingsError?<p className="text-sm text-[var(--s3-warn)]">Pengaturan tidak dapat dimuat.</p>:[...(settings??[])].sort((a,b)=>Number(b.feature==="global")-Number(a.feature==="global")).map(row=>{
              const limit=row.monthly_budget_usd==null?null:Number(row.monthly_budget_usd);
              const summary=summarizeAiBudget(limit,row.enabled,error?null:row.feature==="global"?reserved:totals.get(row.feature)?.reserved??0);
              return <AiSettingsForm key={row.feature} row={row} status={<><Pill tone={budgetTone(summary.state)}>{BUDGET_LABEL[summary.state]}</Pill>{summary.remaining!==null&&<span className="text-xs text-[var(--s3-muted)]">Sisa limit {money(summary.remaining)} dari {money(limit!)}</span>}</>}/>;
            })}
          </Detail>
        </section>
        <p className="px-1 text-xs leading-5 text-[var(--s3-muted)]">Data resmi terakhir tetap tersedia jika sinkronisasi gagal. Refresh memuat ulang tampilan, permintaan OpenAI dibatasi 15 menit. Saldo estimasi dapat berbeda dari Billing.</p>
      </div>
    </AppShell>
  );
}
