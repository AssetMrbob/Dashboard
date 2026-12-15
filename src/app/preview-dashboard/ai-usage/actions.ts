"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getCachedOpenAiUsage, openAiCreditScope } from "@/lib/ai/admin-usage-cache";
import { isUsageStale } from "@/lib/ai/usage-snapshot";
import { getMe } from "@/lib/auth";

const optionalNumber = (max: number) => z.preprocess((v) => (v === "" || v === null || v === undefined ? null : Number(v)), z.number().min(0).max(max).nullable());
const schema = z.object({
  feature: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/),
  enabled: z.boolean(),
  monthlyBudgetUsd: optionalNumber(1000),
  monthlyRequestCap: optionalNumber(100000).transform((v) => (v === null ? null : Math.floor(v))),
  userHourlyLimit: z.coerce.number().int().min(0).max(1000),
  userDailyLimit: z.coerce.number().int().min(0).max(10000),
});

/** Hanya SPV; RPC ai_settings_update memeriksa ulang role di database. */
export async function updateAiSettings(input: unknown): Promise<{ ok: boolean; message: string }> {
  const { supabase, profile } = await getMe();
  if (profile.role !== "super_admin" || profile.qa_only || !profile.active) return { ok: false, message: "Hanya SPV yang dapat mengubah pengaturan AI." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Nilai pengaturan tidak valid." };
  const v = parsed.data;
  const { error } = await supabase.rpc("ai_settings_update", {
    p_feature: v.feature, p_enabled: v.enabled, p_monthly_budget_usd: v.monthlyBudgetUsd,
    p_monthly_request_cap: v.monthlyRequestCap, p_user_hourly_limit: v.userHourlyLimit, p_user_daily_limit: v.userDailyLimit,
  });
  if (error) return { ok: false, message: "Pengaturan gagal disimpan." };
  revalidatePath("/preview-dashboard/ai-usage");
  return { ok: true, message: "Pengaturan tersimpan." };
}


/** Reload the view; the shared 15-minute cooldown prevents repeated provider calls. */
export async function refreshAiUsage(): Promise<void> {
  const { profile } = await getMe();
  if (profile.role !== "super_admin" || profile.qa_only || !profile.active) return;
  revalidatePath("/preview-dashboard/ai-usage");
}


/** Record the total credit shown in Billing after a top-up; never initiate a payment. */
export async function saveCreditBalance(input:unknown):Promise<{ok:boolean;message:string}> {
  const {supabase,profile}=await getMe();
  if(profile.role!=="super_admin"||profile.qa_only||!profile.active) return {ok:false,message:"Hanya SPV yang dapat mencatat saldo."};
  const parsed=z.number().finite().min(0).max(100000).safeParse(input);
  if(!parsed.success) return {ok:false,message:"Masukkan saldo USD yang valid."};
  const scope=openAiCreditScope();
  if(!scope) return {ok:false,message:"Admin API Key belum tersedia."};
  const now=new Date();
  const start=Math.floor(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1)/1000);
  const actual=await getCachedOpenAiUsage(supabase);
  const cost=actual.costs;
  const baseline=actual.start===start&&cost.ok&&!isUsageStale(cost.fetchedAt)&&!actual.issues.some(issue=>issue.startsWith("costs:"))?cost:null;
  const {error}=await supabase.from("ai_credit_balance").upsert({scope,balance_usd:parsed.data,baseline_cost_usd:baseline?.data.total??null,anchor_start:start,confirmed_at:new Date().toISOString(),costs_fetched_at:baseline?.fetchedAt??null,updated_by:profile.id},{onConflict:"scope"});
  if(error) return {ok:false,message:"Saldo belum tersimpan. Coba lagi atau periksa konfigurasi database."};
  revalidatePath("/preview-dashboard/ai-usage");
  return {ok:true,message:baseline?"Saldo berhasil dicatat.":"Saldo tercatat. Konfirmasi ulang setelah biaya OpenAI tersedia untuk menghitung sisa otomatis."};
}
