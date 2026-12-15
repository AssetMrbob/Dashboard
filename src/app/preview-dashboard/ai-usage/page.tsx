import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader } from "@/components/spv3/page-header";
import { Pill, StatGrid } from "@/components/spv3/kit";
import { ChevronDown, ExternalLink, Wallet, ChartNoAxesCombined, Users, Settings, Cpu } from "lucide-react";
import { getMe } from "@/lib/auth";
import { getCachedOpenAiUsage } from "@/lib/ai/admin-usage-cache";
import { summarizeAiBudget } from "@/lib/ai/budget-summary";
import { AiSettingsForm, type AiSettingRow } from "./settings-form";
import { refreshAiUsage } from "./actions";
import { RefreshUsageButton } from "./refresh-button";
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
const failure = (reason: "not_configured" | "unauthorized" | "rate_limit" | "unavailable") => ({ not_configured: "Admin API Key belum tersedia.", unauthorized: "Akses admin OpenAI ditolak.", rate_limit: "Batas request monitoring tercapai.", unavailable: "Data OpenAI belum tersedia." }[reason]);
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
  const [actual, { data: settings, error: settingsError }, { data: usage, error }] = await Promise.all([
    getCachedOpenAiUsage(),
    supabase.from("ai_settings").select("feature,enabled,monthly_budget_usd,monthly_request_cap,user_hourly_limit,user_daily_limit").order("feature").returns<AiSettingRow[]>(),
    supabase.rpc("ai_usage_summary", { p_month: null }),
  ]);
  const rows = (usage ?? []) as UsageRow[];
  const { costs, text, audio } = actual;
  const allOk = costs.ok && text.ok && audio.ok;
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
  const topModel = text.ok ? text.data.models.find(r=>r.requests>0) : undefined;
  const topDay = costs.ok ? [...costs.data.daily].filter(r=>r.value>0).sort((a,b)=>b.value-a.value)[0] : undefined;
  const global = (settings??[]).find(r=>r.feature==="global");
  const globalLimit = global?.monthly_budget_usd == null ? null : Number(global.monthly_budget_usd);
  const reserved = error ? null : ranked.reduce((sum,r)=>sum+r.reserved,0);
  const budget = summarizeAiBudget(globalLimit,settingsError?undefined:global?.enabled,reserved);
  const audioDiscrepancy = audio.ok && audio.data.requests===0 && audio.data.seconds===0 && ((text.ok&&text.data.models.some(r=>/transcrib/i.test(r.name)&&r.requests>0))||(costs.ok&&costs.data.items.some(r=>/transcrib/i.test(r.name)&&r.value>0)));
  const unavailable = !costs.ok ? failure(costs.reason) : !text.ok ? failure(text.reason) : !audio.ok ? failure(audio.reason) : null;
  return (
    <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/ai-usage" initialTheme={tema === "gelap" ? "dark" : "light"}>
      <div className="mx-auto w-full max-w-5xl min-w-0 space-y-5 pb-6">
        <PageHeader title="AI Control Center" date={month}/>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Pill tone={allOk?"ok":anyOk?"warn":"bad"}>{allOk?"Terhubung":anyOk?"Data sebagian":"Tidak tersedia"}</Pill><span className="text-xs text-[var(--s3-muted)]">{syncTime?"Sinkron "+syncTime+" WIB":"Belum tersinkron"}</span></div>
          <div className="flex flex-wrap items-center gap-2">
            <form action={refreshAiUsage}><RefreshUsageButton/></form>
            <a href="https://platform.openai.com/settings/organization/billing/overview" target="_blank" rel="noopener noreferrer" className="s3-focus inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--s3-border)] px-3 text-xs font-semibold text-[var(--s3-action-text)]">Cek saldo <ExternalLink size={14}/></a>
          </div>
        </div>
        <section className="s3-surface grid min-w-0 gap-0 p-4 sm:grid-cols-[1.3fr_1fr_1fr] sm:p-5" aria-label="Ringkasan biaya dan anggaran">
          <div className="space-y-2 pb-4 sm:pb-0 sm:pr-4">
            <p className="text-sm font-medium text-[var(--s3-muted)]">Biaya bulan ini</p>
            <p className="s3-tnum break-words text-4xl font-bold tracking-tight text-[var(--s3-action-text)]">{costs.ok?money(costs.data.total):"—"}</p>
            <p className="text-xs text-[var(--s3-muted)]">Data resmi OpenAI · UTC</p>
          </div>
          <div className="space-y-2 border-t border-[var(--s3-border)] py-4 sm:border-l sm:border-t-0 sm:px-4 sm:py-0">
            <p className="text-sm font-medium text-[var(--s3-muted)]">Sisa limit global</p>
            <p className="s3-tnum break-words text-2xl font-semibold">{budget.remaining===null?"—":money(budget.remaining)}</p>
            <p className="text-xs text-[var(--s3-muted)]">{globalLimit===null?"Belum ada limit global":"Dari "+money(globalLimit)+" · bukan saldo kredit"}</p>
            {budget.percent!==null&&<div role="progressbar" aria-label="Pemakaian limit internal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100,budget.percent))} className="h-1.5 overflow-hidden rounded-full bg-[var(--s3-track)]"><div className={budget.state==="critical"||budget.state==="exhausted"?"h-full rounded-full bg-[var(--s3-bad)]":budget.state==="warning"?"h-full rounded-full bg-[var(--s3-warn)]":"h-full rounded-full bg-[var(--s3-brand)]"} style={{width:Math.min(100,budget.percent)+"%"}}/></div>}
          </div>
          <div className="space-y-2 border-t border-[var(--s3-border)] pt-4 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
            <p className="text-sm font-medium text-[var(--s3-muted)]">Status limit global</p>
            <p className="text-xl font-semibold">{BUDGET_LABEL[budget.state]}</p>
            <p className="text-xs text-[var(--s3-muted)]">{budget.percent!==null?num.format(budget.percent)+"% limit internal terpakai":budget.state==="unset"?"Limit per fitur tetap berlaku":budget.state==="disabled"?"AI dinonaktifkan secara global":"Cek pengaturan anggaran"}</p>
          </div>
        </section>
        {unavailable&&<p role="status" className="text-xs text-[var(--s3-warn)]">{unavailable} Gunakan Refresh untuk mencoba kembali.</p>}
        <section className="s3-surface space-y-3 p-4 sm:p-5">
          <h2 className="text-base font-semibold">Ringkasan penggunaan</h2>
          <div className="grid grid-cols-2 gap-x-5 gap-y-4">
            <div><p className="text-xs text-[var(--s3-muted)]">Request model</p><p className="s3-tnum mt-1 text-xl font-semibold">{text.ok?num.format(text.data.requests):"—"}</p></div>
            <div><p className="text-xs text-[var(--s3-muted)]">Fitur paling aktif</p><p className="mt-1 break-words text-sm font-semibold">{error?"Tidak tersedia":topFeature?FEATURE[topFeature.feature]??topFeature.feature:"—"}</p>{!error&&topFeature&&<p className="text-xs text-[var(--s3-muted)]">{num.format(topFeature.requests)} percobaan di dashboard</p>}</div>
            <div><p className="text-xs text-[var(--s3-muted)]">Biaya harian tertinggi</p><p className="mt-1 text-sm font-semibold">{topDay?date(topDay.day)+" · "+money(topDay.value):"—"}</p></div>
            <div><p className="text-xs text-[var(--s3-muted)]">Model paling aktif</p><p className="mt-1 break-words text-sm font-semibold">{topModel?.name??"—"}</p></div>
          </div>
        </section>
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
            <p className="text-xs text-[var(--s3-muted)]">Sisa limit dihitung dari reservasi konservatif yang dipakai penjaga biaya aplikasi, bukan tagihan atau saldo OpenAI. Biaya resmi ada di ringkasan atas. Status: 75% waspada, 90% hampir habis, 100% limit habis.</p>
            {settingsError?<p className="text-sm text-[var(--s3-warn)]">Pengaturan tidak dapat dimuat.</p>:(settings??[]).map(row=>{
              const limit=row.monthly_budget_usd==null?null:Number(row.monthly_budget_usd);
              const summary=summarizeAiBudget(limit,row.enabled,error?null:row.feature==="global"?reserved:totals.get(row.feature)?.reserved??0);
              return <div key={row.feature} className="space-y-2"><div className="flex flex-wrap items-center gap-2 text-xs"><Pill tone={budgetTone(summary.state)}>{BUDGET_LABEL[summary.state]}</Pill>{summary.remaining!==null&&<span className="text-[var(--s3-muted)]">Sisa limit internal {money(summary.remaining)} dari {money(limit!)}</span>}</div><AiSettingsForm row={row}/></div>;
            })}
          </Detail>
        </section>
        <p className="px-1 text-xs leading-5 text-[var(--s3-muted)]">Data resmi OpenAI disimpan sementara 15 menit. Refresh untuk mengambil data terbaru. Saldo kredit aktual tersedia di Billing OpenAI.</p>
      </div>
    </AppShell>
  );
}
