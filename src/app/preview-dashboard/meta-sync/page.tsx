import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { AppShell } from "@/components/spv3/app-shell";
import { MetaSyncPanel } from "./panel";
import "@/components/spv3/theme.css";

export const metadata = { title: "Meta Sync", robots: { index: false, follow: false } };
export const maxDuration = 60;

export default async function MetaSyncPage({ searchParams }: { searchParams: Promise<{ tema?: string }> }) {
  const { profile, team } = await getMe();
  if (profile.role !== "super_admin") redirect("/preview-dashboard");
  const { tema } = await searchParams;
  return (
    <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/preview-dashboard/meta-sync" initialTheme={tema === "gelap" ? "dark" : "light"}>
      <MetaSyncPanel />
    </AppShell>
  );
}
