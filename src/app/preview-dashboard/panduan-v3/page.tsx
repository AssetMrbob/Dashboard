import { getMe } from "@/lib/auth";
import { AppShell } from "@/components/spv3/app-shell";
import { GuidePreview } from "./preview";
import "@/components/spv3/theme.css";

export const metadata = { title: "Panduan KPI — Preview", robots: { index: false, follow: false } };

export default async function GuidePage({ searchParams }: { searchParams: Promise<{ tema?: string }> }) {
  const { profile, team } = await getMe();
  const { tema } = await searchParams;
  return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/panduan" initialTheme={tema === "gelap" ? "dark" : "light"}><GuidePreview /></AppShell>;
}
