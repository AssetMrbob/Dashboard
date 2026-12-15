"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateAiSettings } from "./actions";

export type AiSettingRow = { feature: string; enabled: boolean; monthly_budget_usd: number | null; monthly_request_cap: number | null; user_hourly_limit: number; user_daily_limit: number };

const LABEL: Record<string, string> = { global: "Semua fitur AI", deep_insight: "Deep Insight", meeting_ai: "Meeting AI", creative_ai: "Creative AI" };

export function AiSettingsForm({ row, status }: { row: AiSettingRow; status?: ReactNode }) {
  const [enabled, setEnabled] = useState(row.enabled);
  const [budget, setBudget] = useState(row.monthly_budget_usd?.toString() ?? "");
  const [cap, setCap] = useState(row.monthly_request_cap?.toString() ?? "");
  const [hourly, setHourly] = useState(String(row.user_hourly_limit));
  const [daily, setDaily] = useState(String(row.user_daily_limit));
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const field = "flex min-w-0 flex-col gap-1 text-[12px] text-[var(--s3-muted)]";
  return <form className="s3-nested min-w-0 space-y-4 p-3 sm:p-4"
    onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await updateAiSettings({ feature: row.feature, enabled, monthlyBudgetUsd: budget, monthlyRequestCap: cap, userHourlyLimit: hourly, userDailyLimit: daily }); setMessage(r.message); }); }}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label className="flex min-h-9 items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-4 accent-[var(--s3-brand)]" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />{LABEL[row.feature] ?? row.feature}</label>
      <div className="flex flex-wrap items-center gap-2">{status}</div>
    </div>
    <div className="grid min-w-0 grid-cols-2 items-center gap-3 lg:grid-cols-4">
      <label className={field}>Anggaran/bulan (USD)<Input inputMode="decimal" className="text-center" value={budget} placeholder="Belum diatur" onChange={(e) => setBudget(e.target.value)} /></label>
      <label className={field}>Maks. request/bulan<Input inputMode="numeric" className="text-center" value={cap} placeholder="Tanpa batas" onChange={(e) => setCap(e.target.value)} /></label>
      <label className={field}>Per user/jam<Input inputMode="numeric" className="text-center" value={hourly} onChange={(e) => setHourly(e.target.value)} /></label>
      <label className={field}>Per user/hari<Input inputMode="numeric" className="text-center" value={daily} onChange={(e) => setDaily(e.target.value)} /></label>
    </div>
    <div className="flex flex-wrap items-center justify-end gap-3">{message && <span role="status" className="text-xs text-[var(--s3-muted)]">{message}</span>}<Button size="sm" type="submit" disabled={pending}>{pending ? "Menyimpan…" : "Simpan"}</Button></div>
  </form>;
}
