"use server";

import { z } from "zod";
import { revalidatePath, revalidateTag } from "next/cache";
import { AI_USAGE_CACHE_TAG } from "@/lib/ai/admin-usage-cache";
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


/** Manual refresh invalidates only the authenticated admin's monitoring view. */
export async function refreshAiUsage(): Promise<void> {
  const { profile } = await getMe();
  if (profile.role !== "super_admin" || profile.qa_only || !profile.active) return;
  revalidateTag(AI_USAGE_CACHE_TAG);
  revalidatePath("/preview-dashboard/ai-usage");
}
