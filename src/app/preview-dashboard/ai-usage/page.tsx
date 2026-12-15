import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader } from "@/components/spv3/page-header";
import { Pill, StatGrid } from "@/components/spv3/kit";
import { Button } from "@/components/ui/button";
import { ExternalLink, RefreshCw } from "lucide-react";
import { getOpenAiActualUsage } from "@/lib/ai/admin-usage";
import { AiSettingsForm, type AiSettingRow } from "./settings-form";
import "@/components/spv3/theme.css";

export const metadata = { title: "AI Control Center", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type UsageRow = { feature: string; user_id: string; nickname: string | null; role: string; team_slug: string | null; paid_requests: number; cache_hits: number; errors: number; input_tokens: number; output_tokens: number; cost_usd: number };
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 6 });
const num = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
const ROLE: Record<string, string> = { super_admin: "SPV", leader: "Leader", member: "Staff" };
const FEATURE: Record<string, string> = { global: "Semua fitur AI", deep_insight: "Deep Insight", meeting_ai: "Meeting AI" };
const date = (day: number) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(day * 1000));
const failure = (reason: "not_configured" | "unauthorized" | "rate_limit" | "unavailable") => ({ not_configured: "Admin API Key belum tersedia pada environment ini.", unauthorized: "OpenAI menolak akses admin. Periksa key dan organisasi.", rate_limit: "Batas request monitoring tercapai. Coba muat ulang.", unavailable: "Data OpenAI belum tersedia. Coba muat ulang." }[reason] || "Data tidak tersedia.");

export default async function AiUsagePage({ searchParams }: { searchParams: Promise<{ tema?: string }> }) {
  const { supabase, profile, team } = await getMe();
  if (profile.qa_only) redirect("/preview-dashboard/qc-v3?mode=operasional");
  if (profile.role !== "super_admin" || !profile.active) redirect("/preview-dashboard");
  const { tema } = await searchParams;
  const [actual, { data: settings, error: settingsError }, { data: usage, error }] = await Promise.all([
    getOpenAiActualUsage(),
    supabase.from("ai_settings").select("feature,enabled,monthly_budget_usd,monthly_request_cap,user_hourly_limit,user_daily_limit").order("feature").returns<AiSettingRow[]>(),
    supabase.rpc("ai_usage_summary", { p_month: null }),
  ]);
  const rows = (usage ?? []) as UsageRow[];
  const { costs, text, audio } = actual;
  const allOk = costs.ok && text.ok && audio.ok;
  const anyOk = costs.ok || text.ok || audio.ok;
  const month = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(actual.start * 1000));
  const checked = [costs, text, audio].flatMap(r => r.ok ? [r.fetchedAt] : []).sort()[0];
  const totals = new Map<string, { feature: string; requests: number; cache: number; errors: number }>();
  for (const r of rows) {
    const item = totals.get(r.feature) || { feature:r.feature, requests:0, cache:0, errors:0 };
    item.requests += Number(r.paid_requests); item.cache += Number(r.cache_hits); item.errors += Number(r.errors);
    totals.set(r.feature,item);
  }
  return (
    <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/ai-usage" initialTheme={tema === "gelap" ? "dark" : "light"}>
      <div className="min-w-0 space-y-5 pb-5">
        <PageHeader title="AI Control Center" date={month} />
        <section className="s3-surface space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2"><h2 className="text-base font-semibold">OpenAI · Data resmi</h2><Pill tone={allOk?"ok":anyOk?"warn":"bad"}>{allOk?"Terhubung":anyOk?"Data sebagian":"Tidak tersedia"}</Pill></div>
              <p className="text-xs text-[var(--s3-muted)]">Seluruh organisasi OpenAI · bulan berjalan (UTC). Data provider dapat terlambat masuk.</p>
              {checked&&<p className="text-xs text-[var(--s3-muted)]">Diambil {new Intl.DateTimeFormat("id-ID",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Jakarta"}).format(new Date(checked))} WIB</p>}
            </div>
            <form method="get" action="/preview-dashboard/ai-usage">{tema&&<input type="hidden" name="tema" value={tema}/>}<Button type="submit" size="sm" variant="secondary"><RefreshCw size={15}/>Muat ulang</Button></form>
          </div>
          <StatGrid items={[
            { label:"Biaya aktual", value:costs.ok?usd.format(costs.data.total):"—", sub:"OpenAI Costs API" },
            { label:"Request model", value:text.ok?num.format(text.data.requests):"—", sub:"Completions / Responses" },
            { label:"Token", value:text.ok?num.format(text.data.input+text.data.output):"—", sub:"Input + output" },
            { label:"Transkripsi audio", value:audio.ok?num.format(audio.data.seconds/60)+" mnt":"—", sub:audio.ok?num.format(audio.data.requests)+" request":"Audio Usage API" },
          ]}/>
          {!costs.ok&&<p role="status" className="text-sm text-[var(--s3-warn)]">Biaya: {failure(costs.reason)}</p>}
          {!text.ok&&<p role="status" className="text-sm text-[var(--s3-warn)]">Token & request: {failure(text.reason)}</p>}
          {!audio.ok&&<p role="status" className="text-sm text-[var(--s3-warn)]">Audio: {failure(audio.reason)}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--s3-border)] pt-4">
            <div className="space-y-1"><h3 className="text-sm font-semibold">Saldo kredit prepaid</h3><p className="text-xs text-[var(--s3-muted)]">Saldo asli hanya tersedia di Billing OpenAI, bukan di endpoint penggunaan publik.</p></div>
            <a href="https://platform.openai.com/settings/organization/billing/overview" target="_blank" rel="noopener noreferrer" className="s3-focus inline-flex items-center gap-2 rounded-xl border border-[var(--s3-border)] px-3 py-2 text-sm font-semibold text-[var(--s3-action-text)]">Cek saldo aktual <ExternalLink size={14}/></a>
          </div>
        </section>
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <section className="s3-surface min-w-0 space-y-3 p-4">
            <h2 className="text-base font-semibold">Biaya harian</h2>
            {costs.ok ? costs.data.daily.length ? <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {costs.data.daily.map(row=>{
                const max=Math.max(0,...costs.data.daily.map(x=>Math.abs(x.value)));
                return <div key={row.day} className="grid grid-cols-[70px_minmax(0,1fr)_auto] items-center gap-3 text-xs">
                  <span className="text-[var(--s3-muted)]">{date(row.day)}</span>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--s3-track)]"><div className={row.value<0?"h-full rounded-full bg-[var(--s3-warn)]":"h-full rounded-full bg-[var(--s3-brand)]"} style={{width:(max?Math.abs(row.value)/max*100:0)+"%"}}/></div>
                  <span className="s3-tnum font-medium">{usd.format(row.value)}</span>
                </div>;
              })}
            </div>:<p className="text-sm text-[var(--s3-muted)]">OpenAI belum melaporkan biaya pada periode ini.</p>:<p className="text-sm text-[var(--s3-muted)]">Data biaya belum tersedia.</p>}
          </section>
          <section className="s3-surface min-w-0 space-y-3 p-4">
            <h2 className="text-base font-semibold">Biaya per kategori</h2>
            {costs.ok?costs.data.items.length?<div className="max-h-80 divide-y divide-[var(--s3-border)] overflow-y-auto">{costs.data.items.map(row=><div key={row.name} className="flex items-center gap-3 py-2.5 text-sm"><span className="min-w-0 flex-1 break-words">{row.name}</span><span className="s3-tnum shrink-0 font-semibold">{usd.format(row.value)}</span></div>)}</div>:<p className="text-sm text-[var(--s3-muted)]">Belum ada rincian biaya.</p>:<p className="text-sm text-[var(--s3-muted)]">Data biaya belum tersedia.</p>}
          </section>
        </div>
        <section className="s3-surface space-y-3 p-4">
          <h2 className="text-base font-semibold">Penggunaan per model</h2>
          {text.ok&&<div className="divide-y divide-[var(--s3-border)]">{text.data.models.map(r=><div key={r.name} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"><span className="min-w-0 break-all font-medium">{r.name}</span><span className="text-xs text-[var(--s3-muted)]">{num.format(r.requests)} request · {num.format(r.input)} input · {num.format(r.output)} output token</span></div>)}{!text.data.models.length&&<p className="text-sm text-[var(--s3-muted)]">Belum ada penggunaan model teks.</p>}</div>}
          {audio.ok&&<div className="divide-y divide-[var(--s3-border)]">{audio.data.models.map(r=><div key={r.name} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"><span className="min-w-0 break-all font-medium">{r.name}</span><span className="text-xs text-[var(--s3-muted)]">{num.format(r.requests)} transkripsi · {num.format(r.seconds/60)} menit</span></div>)}</div>}
          {!text.ok&&!audio.ok&&<p className="text-sm text-[var(--s3-muted)]">Data model belum tersedia.</p>}
        </section>
        <section className="space-y-3">
          <div><h2 className="text-base font-semibold">Aktivitas tim</h2><p className="mt-1 text-xs text-[var(--s3-muted)]">Log dashboard · bulan berjalan (WIB). Bukan biaya resmi per fitur atau per orang.</p></div>
          {error?<p className="s3-surface p-4 text-sm text-[var(--s3-warn)]">Log penggunaan belum dapat dimuat.</p>:<>
            <StatGrid items={[...totals.values()].map(r=>({label:FEATURE[r.feature]??r.feature,value:num.format(r.requests),sub:"Percobaan API · "+num.format(r.cache)+" cache · "+num.format(r.errors)+" gagal"}))}/>
            <div className="s3-surface min-w-0 overflow-x-auto p-4">
              {!rows.length?<p className="text-sm text-[var(--s3-muted)]">Belum ada aktivitas bulan ini.</p>:<table className="w-full min-w-[560px] text-left text-sm"><thead className="text-xs text-[var(--s3-muted)]"><tr>{["Pengguna","Role","Tim","Fitur","API","Cache","Gagal"].map((v,i)=><th key={v} className={"pb-2 font-medium "+(i>=4?"text-right":"")}>{v}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.feature+r.user_id} className="border-t border-[var(--s3-border)]"><td className="py-2.5">{r.nickname??"—"}</td><td>{ROLE[r.role]??r.role}</td><td>{r.team_slug??"—"}</td><td>{FEATURE[r.feature]??r.feature}</td><td className="s3-tnum text-right">{num.format(Number(r.paid_requests))}</td><td className="s3-tnum text-right">{num.format(Number(r.cache_hits))}</td><td className="s3-tnum text-right">{num.format(Number(r.errors))}</td></tr>)}</tbody></table>}
            </div>
          </>}
        </section>
        <details className="s3-surface space-y-3 p-4">
          <summary className="cursor-pointer text-base font-semibold">Pengaturan anggaran aplikasi</summary>
          <p className="text-xs text-[var(--s3-muted)]">Batas internal dashboard, bukan saldo atau batas tagihan OpenAI. Pengaturan existing tetap dipertahankan.</p>
          {settingsError?<p className="text-sm text-[var(--s3-warn)]">Pengaturan tidak dapat dimuat.</p>:(settings??[]).map(row=><AiSettingsForm key={row.feature} row={row}/>)}
        </details>
      </div>
    </AppShell>
  );
}
