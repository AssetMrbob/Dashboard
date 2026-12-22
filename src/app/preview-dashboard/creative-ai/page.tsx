import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { previewRoleHome } from "@/lib/preview-navigation";
import { AppShell } from "@/components/spv3/app-shell";
import { CreativeAiWorkspace } from "@/components/creative-ai/workspace";
import "@/components/spv3/theme.css";

export const metadata = { title: "Creative AI", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CreativeAiPage({ searchParams }: { searchParams: Promise<{ tema?: string }> }) {
  const { profile, team } = await getMe();
  if (profile.qa_only) redirect("/preview-dashboard/qc-v3?mode=operasional");
  const { tema } = await searchParams;
  // Creative AI dinonaktifkan sementara (16 Des 2026) untuk mengurangi beban database.
  if (true as boolean) return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/creative-ai" initialTheme={tema === "gelap" ? "dark" : "light"}><p className="p-8 text-center text-sm">Creative AI dinonaktifkan sementara selama perbaikan performa dashboard.</p></AppShell>;
  return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/creative-ai" initialTheme={tema === "gelap" ? "dark" : "light"}><CreativeAiWorkspace home={previewRoleHome(profile.role)} /></AppShell>;
}
