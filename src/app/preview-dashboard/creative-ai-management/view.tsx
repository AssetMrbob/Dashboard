"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SimpleBarChart } from "@/components/spv3/charts";
import { cn } from "@/lib/utils";
import { saveSettings, saveUserLimit, setModel } from "./actions";

export type Settings = { enabled: boolean; monthly_budget_usd: number | null; user_daily_limit: number; user_hourly_limit: number; daily_token_limit: number; global_daily_chat_limit: number | null; max_input_chars: number; max_output_tokens: number; max_request_tokens: number; main_model: string; light_model: string };
export type ModelRow = { model: string; label: string; input_usd: number; cached_usd: number; output_usd: number; enabled: boolean; price_verified_at: string };
type UserRow = { id: string; name: string; role: string; team: string | null; enabled: boolean; chat_limit: number | null; token_limit: number | null; today_chats: number; today_tokens: number; requests: number; tokens: number; cost: number };
type Trend = { requests: number; tokens: number; cost: number };
export type Overview = { month: string; day: string; totals: { requests: number; success: number; cancelled: number; failed: number; pending: number; api_calls: number; input: number; output: number; cost: number; avg_latency_ms: number | null }; today: Trend; users: UserRow[];
  roles: (Trend & { role: string })[]; models: { model: string; calls: number; input: number; output: number }[]; daily: (Trend & { day: string })[]; monthly: (Trend & { month: string })[] };

const usd = (v: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: Math.abs(v) > 0 && Math.abs(v) < 1 ? 4 : 2 }).format(v);
const num = (v: number) => new Intl.NumberFormat("id-ID").format(v);
const date = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { ...o, timeZone: "UTC" }).format(new Date(d + "T00:00:00Z"));
const ROLE: Record<string, string> = { super_admin: "SPV", leader: "Leader", member: "Staff" };
const label = "flex min-w-0 flex-col gap-1 text-[12.5px] text-[var(--s3-muted)]";
const select = "s3-focus h-10 min-w-0 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 text-[14px] text-[var(--s3-text)]";
const h2 = "text-base font-semibold";

export function ManagementView({ data, settings, models }: { data: Overview; settings: Settings; models: ModelRow[] }) {
  const budget = Number(settings.monthly_budget_usd ?? 0), cost = Number(data.totals.cost), pct = budget > 0 ? (cost / budget) * 100 : 100;
  const level = pct >= 100 ? "bad" : pct >= 90 ? "bad" : pct >= 70 ? "warn" : "ok";
  const warning = !settings.enabled ? "Creative AI sedang dijeda untuk semua user." : pct >= 100 ? "Anggaran habis. Jawaban baru diblokir sampai anggaran dinaikkan atau bulan berganti." : pct >= 90 ? "Anggaran hampir habis (di atas 90%)." : pct >= 70 ? "Anggaran sudah terpakai lebih dari 70%." : null;
  return <>
    <section className="s3-surface min-w-0 space-y-4 p-4 sm:p-5" aria-label="Anggaran bulan ini">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div><p className="text-[13px] text-[var(--s3-muted)]">Estimasi biaya {date(data.month, { month: "long", year: "numeric" })}</p><p className="s3-tnum text-3xl font-bold tracking-tight">{usd(cost)} <span className="text-base font-medium text-[var(--s3-muted)]">dari {usd(budget)}</span></p></div>
        <p className="s3-tnum text-[14px]"><strong>{usd(Math.max(0, budget - cost))}</strong> <span className="text-[var(--s3-muted)]">tersisa · reset tanggal 1, 00.00 WIB</span></p>
      </div>
      <div className="relative h-2.5 overflow-hidden rounded-full bg-[var(--s3-track)]" role="progressbar" aria-label="Pemakaian anggaran" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100, pct))}><div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: level === "bad" ? "var(--s3-bad)" : level === "warn" ? "#f5c542" : "var(--s3-brand)" }} /></div>
      {warning && <p role="status" className={cn("text-[13.5px] font-medium", level === "bad" ? "text-[var(--s3-bad)]" : "text-[var(--s3-warn)]")}>{warning}</p>}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-[var(--s3-border)] pt-4 sm:grid-cols-3 lg:grid-cols-6">{([
        ["Chat hari ini", num(data.today.requests), usd(Number(data.today.cost))], ["Chat bulan ini", num(data.totals.requests), `${num(data.totals.api_calls)} panggilan API`], ["Token input", num(data.totals.input), "bulan ini"], ["Token output", num(data.totals.output), "bulan ini"],
        ["Berhasil", num(data.totals.success), `${num(data.totals.failed)} gagal · ${num(data.totals.cancelled)} dihentikan`], ["Waktu jawab", data.totals.avg_latency_ms ? `${(data.totals.avg_latency_ms / 1000).toFixed(1)} dtk` : "–", "rata-rata"]] as const).map(([l, v, s]) => <div key={l} className="min-w-0"><dt className="text-[12.5px] text-[var(--s3-muted)]">{l}</dt><dd className="s3-tnum text-xl font-bold tracking-tight">{v}</dd><dd className="text-[12px] text-[var(--s3-muted)]">{s}</dd></div>)}</dl>
    </section>
    <SettingsForm settings={settings} models={models} />
    <Users rows={data.users} settings={settings} />
    <div className="grid min-w-0 gap-5 lg:grid-cols-2">
      <TrendCard title="Biaya harian (30 hari)" points={data.daily.map((d) => ({ x: date(d.day, { day: "numeric", month: "short" }), y: Number(d.cost) }))} />
      <TrendCard title="Biaya bulanan" points={data.monthly.map((d) => ({ x: date(d.month, { month: "short", year: "2-digit" }), y: Number(d.cost) }))} />
      <Table title="Pemakaian per role" head={["Role", "Chat", "Token", "Biaya"]} rows={data.roles.map((r) => [ROLE[r.role] ?? r.role, num(r.requests), num(r.tokens), usd(Number(r.cost))])} />
      <Table title="Pemakaian per model" head={["Model", "Panggilan", "Input", "Output"]} rows={data.models.map((r) => [models.find((m) => m.model === r.model)?.label ?? r.model, num(r.calls), num(r.input), num(r.output)])} />
    </div>
    <p className="px-1 text-[12.5px] leading-relaxed text-[var(--s3-muted)]">Biaya adalah estimasi dari token yang dilaporkan OpenAI dikali tarif tersimpan, bukan tagihan resmi. Batas ini berlaku di aplikasi; tagihan resmi tetap mengikuti dashboard OpenAI.</p>
  </>;
}

function SettingsForm({ settings: s, models }: { settings: Settings; models: ModelRow[] }) {
  const [v, setV] = React.useState({ enabled: s.enabled, monthly_budget_usd: String(s.monthly_budget_usd ?? ""), daily_chat_limit: String(s.user_daily_limit), hourly_chat_limit: String(s.user_hourly_limit), daily_token_limit: String(s.daily_token_limit), global_daily_chat_limit: s.global_daily_chat_limit === null ? "" : String(s.global_daily_chat_limit), max_input_chars: String(s.max_input_chars), max_output_tokens: String(s.max_output_tokens), max_request_tokens: String(s.max_request_tokens), main_model: s.main_model, light_model: s.light_model });
  const [msg, setMsg] = React.useState<{ ok: boolean; message: string } | null>(null), [pending, start] = React.useTransition();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((x) => ({ ...x, [k]: e.target.value }));
  const field = (k: keyof typeof v, text: string, placeholder?: string) => <label className={label}>{text}<Input inputMode="decimal" value={String(v[k])} placeholder={placeholder} onChange={set(k)} /></label>;
  return <form className="s3-surface min-w-0 space-y-4 p-4 sm:p-5" onSubmit={(e) => { e.preventDefault(); start(async () => setMsg(await saveSettings(v))); }}>
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className={h2}>Pengaturan untuk semua user</h2><label className="flex min-h-10 cursor-pointer items-center gap-2 text-[14px] font-medium"><input type="checkbox" className="size-4 accent-[var(--s3-brand)]" checked={v.enabled} onChange={(e) => setV((x) => ({ ...x, enabled: e.target.checked }))} />Creative AI aktif</label></div>
    <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">{field("daily_chat_limit", "Chat per user per hari")}{field("daily_token_limit", "Token per user per hari")}{field("monthly_budget_usd", "Anggaran per bulan (USD)")}{field("hourly_chat_limit", "Chat per user per jam")}</div>
    <details className="group"><summary className="s3-focus inline-flex min-h-9 cursor-pointer items-center rounded text-[13.5px] font-medium text-[var(--s3-action-text)]">Model dan batas lanjutan</summary>
      <div className="mt-2 space-y-4"><div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3">
        <label className={label}>Model utama (analisis)<select className={select} value={v.main_model} onChange={set("main_model")}>{models.filter((m) => m.enabled).map((m) => <option key={m.model} value={m.model}>{m.label}</option>)}</select></label>
        <label className={label}>Model ringan (sapaan, ringkasan)<select className={select} value={v.light_model} onChange={set("light_model")}>{models.filter((m) => m.enabled).map((m) => <option key={m.model} value={m.model}>{m.label}</option>)}</select></label>
        {field("global_daily_chat_limit", "Chat seluruh tim per hari", "Tanpa batas")}{field("max_input_chars", "Maks. karakter pertanyaan")}{field("max_output_tokens", "Maks. token jawaban")}{field("max_request_tokens", "Maks. token per chat")}</div>
        <Models models={models} /></div></details>
    <div className="flex flex-wrap items-center justify-end gap-3">{msg && <span role="status" className={cn("text-[13px]", msg.ok ? "text-[var(--s3-muted)]" : "text-[var(--s3-bad)]")}>{msg.message}</span>}<Button size="sm" disabled={pending}>{pending ? "Menyimpan…" : "Simpan pengaturan"}</Button></div>
  </form>;
}

function Models({ models }: { models: ModelRow[] }) {
  const [msg, setMsg] = React.useState<string | null>(null), [pending, start] = React.useTransition();
  return <div className="space-y-1"><p className="text-[12.5px] text-[var(--s3-muted)]">Model yang diizinkan (tarif USD per 1 juta token: input / cache / output)</p>
    <ul className="divide-y divide-[var(--s3-border)]">{models.map((m) => <li key={m.model}><label className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 text-[13.5px]"><input type="checkbox" className="size-4 accent-[var(--s3-brand)]" checked={m.enabled} disabled={pending} onChange={(e) => { const on = e.target.checked; start(async () => setMsg((await setModel(m.model, on)).message)); }} /><span className="font-medium">{m.label}</span><span className="s3-tnum text-[var(--s3-muted)]">${Number(m.input_usd)} / ${Number(m.cached_usd)} / ${Number(m.output_usd)} · dicek {date(m.price_verified_at, { day: "numeric", month: "short", year: "numeric" })}</span></label></li>)}</ul>{msg && <p role="status" className="text-[12.5px] text-[var(--s3-muted)]">{msg}</p>}</div>;
}

function Users({ rows, settings }: { rows: UserRow[]; settings: Settings }) {
  return <section className="s3-surface min-w-0 p-4 sm:p-5" aria-labelledby="cai-users"><h2 id="cai-users" className={h2}>User</h2><p className="mb-3 text-[13px] text-[var(--s3-muted)]">Kosongkan kuota khusus untuk mengikuti default ({num(settings.user_daily_limit)} chat, {num(settings.daily_token_limit)} token).</p>
    <div className="min-w-0 overflow-x-auto"><table className="w-full min-w-[860px] text-left text-[13px]"><thead className="text-[12px] text-[var(--s3-muted)]"><tr>{["User", "Hari ini", "Bulan ini", "Biaya", "Kuota chat", "Kuota token", "Akses", ""].map((t, i) => <th key={i} scope="col" className={cn("pb-2 pr-3 font-medium", i > 0 && i < 4 && "text-right")}>{t || <span className="sr-only">Simpan</span>}</th>)}</tr></thead>
      <tbody>{rows.map((r) => <UserLine key={`${r.id}-${r.enabled}-${r.chat_limit}-${r.token_limit}`} r={r} s={settings} />)}</tbody></table></div></section>;
}
function UserLine({ r, s }: { r: UserRow; s: Settings }) {
  const [chat, setChat] = React.useState(r.chat_limit === null ? "" : String(r.chat_limit)), [token, setToken] = React.useState(r.token_limit === null ? "" : String(r.token_limit)), [enabled, setEnabled] = React.useState(r.enabled);
  const [msg, setMsg] = React.useState<{ ok: boolean; message: string } | null>(null), [pending, start] = React.useTransition();
  const changed = chat !== (r.chat_limit === null ? "" : String(r.chat_limit)) || token !== (r.token_limit === null ? "" : String(r.token_limit)) || enabled !== r.enabled;
  return <tr className="border-t border-[var(--s3-border)]">
    <td className="py-2 pr-3"><strong className="font-semibold">{r.name}</strong><span className="block text-[12px] text-[var(--s3-muted)]">{ROLE[r.role] ?? r.role}{r.team ? ` · ${r.team}` : ""}</span></td>
    <td className="s3-tnum pr-3 text-right">{num(r.today_chats)}/{num(r.chat_limit ?? s.user_daily_limit)}<span className="block text-[12px] text-[var(--s3-muted)]">{num(r.today_tokens)} token</span></td>
    <td className="s3-tnum pr-3 text-right">{num(r.requests)} chat<span className="block text-[12px] text-[var(--s3-muted)]">{num(r.tokens)} token</span></td><td className="s3-tnum pr-3 text-right font-semibold">{usd(Number(r.cost))}</td>
    <td className="pr-3"><Input aria-label={`Kuota chat ${r.name}`} inputMode="numeric" className="h-9 w-20" placeholder={String(s.user_daily_limit)} value={chat} onChange={(e) => setChat(e.target.value)} /></td>
    <td className="pr-3"><Input aria-label={`Kuota token ${r.name}`} inputMode="numeric" className="h-9 w-24" placeholder={String(s.daily_token_limit)} value={token} onChange={(e) => setToken(e.target.value)} /></td>
    <td className="pr-3"><label className="flex min-h-9 cursor-pointer items-center gap-2"><input type="checkbox" className="size-4 accent-[var(--s3-brand)]" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />{enabled ? "Aktif" : "Nonaktif"}</label></td>
    <td className="w-28 text-right">{changed ? <Button type="button" size="sm" disabled={pending} onClick={() => start(async () => setMsg(await saveUserLimit({ user: r.id, enabled, chat, token })))}>Simpan</Button> : null}{msg && !msg.ok && <span role="alert" className="block text-[12px] text-[var(--s3-bad)]">{msg.message}</span>}</td>
  </tr>;
}
function TrendCard({ title, points }: { title: string; points: { x: string; y: number }[] }) {
  return <section className="s3-surface min-w-0 p-4 sm:p-5"><h2 className={cn(h2, "mb-3")}>{title}</h2>{points.length ? <SimpleBarChart data={points} xKey="x" bars={[{ key: "y", label: "Biaya", color: "var(--s3-chart)" }]} height={180} yMax={Math.max(...points.map((p) => p.y)) * 1.15 || 1} ariaLabel={title} valueFormatter={(v) => usd(Number(v))} /> : <p className="text-[13.5px] text-[var(--s3-muted)]">Belum ada pemakaian.</p>}</section>;
}
function Table({ title, head, rows }: { title: string; head: string[]; rows: string[][] }) {
  return <section className="s3-surface min-w-0 p-4 sm:p-5"><h2 className={cn(h2, "mb-2")}>{title}</h2>{rows.length ? <table className="w-full text-left text-[13px]"><thead className="text-[12px] text-[var(--s3-muted)]"><tr>{head.map((t, i) => <th key={t} scope="col" className={cn("pb-2 font-medium", i && "text-right")}>{t}</th>)}</tr></thead><tbody>{rows.map((r) => <tr key={r[0]} className="border-t border-[var(--s3-border)]">{r.map((c, i) => <td key={i} className={cn("s3-tnum py-2", i && "text-right")}>{c}</td>)}</tr>)}</tbody></table> : <p className="text-[13.5px] text-[var(--s3-muted)]">Belum ada pemakaian.</p>}</section>;
}
