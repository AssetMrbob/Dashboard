"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateAiSettings } from "./actions";

export type AiSettingRow = { feature: string; enabled: boolean; monthly_budget_usd: number | null; monthly_request_cap: number | null; user_hourly_limit: number; user_daily_limit: number };

const LABEL: Record<string, string> = { global: "Semua fitur AI", deep_insight: "Deep Insight", meeting_ai: "Meeting AI" };

export function AiSettingsForm({ row }: { row: AiSettingRow }) {
  const [enabled, setEnabled] = useState(row.enabled);
  const [budget, setBudget] = useState(row.monthly_budget_usd?.toString() ?? "");
  const [cap, setCap] = useState(row.monthly_request_cap?.toString() ?? "");
  const [hourly, setHourly] = useState(String(row.user_hourly_limit));
  const [daily, setDaily] = useState(String(row.user_daily_limit));
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const field = "flex min-w-0 flex-col gap-1 text-[12px] text-[var(--s3-muted)]";
  return <form className="s3-surface grid min-w-0 grid-cols-2 items-end gap-3 p-3 md:grid-cols-[minmax(140px,1.2fr)_repeat(4,minmax(0,1fr))_auto]"
    onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await updateAiSettings({ feature: row.feature, enabled, monthlyBudgetUsd: budget, monthlyRequestCap: cap, userHourlyLimit: hourly, userDailyLimit: daily }); setMessage(r.message); }); }}>
    <label className="col-span-2 flex items-center gap-2 text-[14px] font-semibold md:col-span-1"><input type="checkbox" className="size-4 accent-[var(--s3-brand)]" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />{LABEL[row.feature] ?? row.feature}</label>
    <label className={field}>Anggaran/bulan (USD)<Input inputMode="decimal" value={budget} placeholder="Belum diatur" onChange={(e) => setBudget(e.target.value)} /></label>
    <label className={field}>Maks. request/bulan<Input inputMode="numeric" value={cap} placeholder="Tanpa batas" onChange={(e) => setCap(e.target.value)} /></label>
    <label className={field}>Per user/jam<Input inputMode="numeric" value={hourly} onChange={(e) => setHourly(e.target.value)} /></label>
    <label className={field}>Per user/hari<Input inputMode="numeric" value={daily} onChange={(e) => setDaily(e.target.value)} /></label>
    <div className="col-span-2 flex items-center gap-2 md:col-span-1"><Button size="sm" type="submit" disabled={pending}>{pending ? "Menyimpan…" : "Simpan"}</Button>{message && <span role="status" className="text-[12px] text-[var(--s3-muted)]">{message}</span>}</div>
  </form>;
}
