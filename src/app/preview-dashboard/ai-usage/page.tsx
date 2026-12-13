import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader } from "@/components/spv3/page-header";
import { StatGrid } from "@/components/spv3/kit";
import { aiServiceConfigured } from "@/lib/ai/service";
import { AiSettingsForm, type AiSettingRow } from "./settings-form";
import "@/components/spv3/theme.css";

export const metadata = { title: "Penggunaan AI", robots: { index: false, follow: false } };

type UsageRow = { feature: string; user_id: string; nickname: string | null; role: string; team_slug: string | null; paid_requests: number; cache_hits: number; errors: number; input_tokens: number; output_tokens: number; cost_usd: number };

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const num = new Intl.NumberFormat("id-ID");
const ROLE: Record<string, string> = { super_admin: "SPV", leader: "Leader", member: "Staff" };

/** Monitoring biaya & pengaturan AI — hanya SPV (RLS dan RPC juga membatasi ke super_admin). */
export default async function AiUsagePage({ searchParams }: { searchParams: Promise<{ tema?: string }> }) {
  const { supabase, profile, team } = await getMe();
  if (profile.role !== "super_admin") redirect("/preview-dashboard");
  const { tema } = await searchParams;
  const [{ data: settings }, { data: usage, error }] = await Promise.all([
    supabase.from("ai_settings").select("feature,enabled,monthly_budget_usd,monthly_request_cap,user_hourly_limit,user_daily_limit").order("feature").returns<AiSettingRow[]>(),
    supabase.rpc("ai_usage_summary", { p_month: null }),
  ]);
  const rows = (usage ?? []) as UsageRow[];
  const total = rows.reduce((a, r) => ({ paid: a.paid + Number(r.paid_requests), hits: a.hits + Number(r.cache_hits), cost: a.cost + Number(r.cost_usd), errors: a.errors + Number(r.errors) }), { paid: 0, hits: 0, cost: 0, errors: 0 });
  const month = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date());
  return (
    <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/preview-dashboard/ai-usage" initialTheme={tema === "gelap" ? "dark" : "light"}>
      <div className="min-w-0 space-y-3 pb-3">
        <PageHeader title="Penggunaan AI" date={month} />
        {!aiServiceConfigured() && <p className="s3-surface px-3 py-2 text-[13px] text-[var(--s3-warn)]">Key OpenAI internal belum terpasang di server ini. Smart Insight tetap berjalan.</p>}
        <StatGrid items={[
          { label: "Estimasi biaya", value: usd.format(total.cost), sub: "Konservatif; bukan tagihan OpenAI" },
          { label: "Request berbayar", value: num.format(total.paid) },
          { label: "Dari cache", value: num.format(total.hits), sub: "Tanpa biaya" },
          { label: "Gagal", value: num.format(total.errors), tone: total.errors ? "warn" : undefined },
        ]} />
        <section className="space-y-2">
          <h2 className="px-1 text-[15px] font-semibold">Pengaturan</h2>
          {(settings ?? []).map((row) => <AiSettingsForm key={row.feature} row={row} />)}
          <p className="px-1 text-[12px] text-[var(--s3-muted)]">Anggaran aplikasi menghentikan request baru di dashboard; ini bukan batas tagihan di akun OpenAI.</p>
        </section>
        <section className="s3-surface min-w-0 overflow-x-auto p-3">
          <h2 className="mb-2 text-[15px] font-semibold">Pemakaian per pengguna</h2>
          {error ? <p className="text-[13px] text-[var(--s3-warn)]">Data pemakaian belum dapat dimuat.</p> : !rows.length ? <p className="text-[13px] text-[var(--s3-muted)]">Belum ada pemakaian bulan ini.</p> :
            <table className="w-full min-w-[640px] text-left text-[13px]"><thead className="text-[12px] text-[var(--s3-muted)]"><tr><th className="py-1.5 font-medium">Pengguna</th><th className="font-medium">Role</th><th className="font-medium">Tim</th><th className="font-medium">Fitur</th><th className="text-right font-medium">Berbayar</th><th className="text-right font-medium">Cache</th><th className="text-right font-medium">Token</th><th className="text-right font-medium">Biaya</th></tr></thead>
              <tbody>{rows.map((r) => <tr key={r.feature + r.user_id} className="border-t border-[var(--s3-border)]"><td className="py-1.5">{r.nickname ?? "—"}</td><td>{ROLE[r.role] ?? r.role}</td><td>{r.team_slug ?? "—"}</td><td>{r.feature}</td><td className="s3-tnum text-right">{num.format(Number(r.paid_requests))}</td><td className="s3-tnum text-right">{num.format(Number(r.cache_hits))}</td><td className="s3-tnum text-right">{num.format(Number(r.input_tokens) + Number(r.output_tokens))}</td><td className="s3-tnum text-right">{usd.format(Number(r.cost_usd))}</td></tr>)}</tbody></table>}
        </section>
      </div>
    </AppShell>
  );
}
