import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { previewRoleHome } from "@/lib/preview-navigation";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader } from "@/components/spv3/page-header";
import { ManagementView, type ModelRow, type Overview, type Settings } from "./view";
import "@/components/spv3/theme.css";

export const metadata = { title: "Creative AI Management", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Khusus SPV. Hanya agregat pemakaian; tidak ada jalur untuk membaca isi chat atau memory user lain. */
export default async function CreativeAiManagementPage({ searchParams }: { searchParams: Promise<{ tema?: string }> }) {
  const { supabase, profile, team } = await getMe();
  if (profile.qa_only) redirect("/preview-dashboard/qc-v3?mode=operasional");
  if (profile.role !== "super_admin" || !profile.active) redirect(previewRoleHome(profile.role));
  const { tema } = await searchParams;
  const [overview, ai, cfg, models] = await Promise.all([
    supabase.rpc("creative_ai_admin_overview"),
    supabase.from("ai_settings").select("enabled,monthly_budget_usd,user_daily_limit,user_hourly_limit").eq("feature", "creative_ai").maybeSingle(),
    supabase.from("ai_creative_settings").select("daily_token_limit,global_daily_chat_limit,max_input_chars,max_output_tokens,max_request_tokens,main_model,light_model").maybeSingle(),
    supabase.from("ai_creative_models").select("model,label,input_usd,cached_usd,output_usd,enabled,price_verified_at").order("input_usd", { ascending: false }),
  ]);
  const ready = !overview.error && !!overview.data && !!ai.data && !!cfg.data && !models.error;
  return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/creative-ai-management" initialTheme={tema === "gelap" ? "dark" : "light"}>
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-5 pb-6">
      <PageHeader title="Creative AI Management" date="Kuota, anggaran, dan pemakaian. Isi percakapan dan memory tidak dapat dilihat di sini." />
      {ready ? <ManagementView key={JSON.stringify([ai.data, cfg.data])} data={overview.data as Overview} settings={{ ...ai.data, ...cfg.data } as Settings} models={(models.data ?? []) as ModelRow[]} />
        : <p role="alert" className="s3-surface p-5 text-sm">Data Creative AI belum tersedia. Pastikan migration Creative AI sudah diterapkan.</p>}
    </div>
  </AppShell>;
}
