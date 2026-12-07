import { getMe } from "@/lib/auth";
import { AppShell } from "@/components/spv3/app-shell";
import { YoutubeIsiHalaman } from "@/app/(app)/performa/youtube/content";
import "@/components/spv3/theme.css";

export const metadata = { title: "YouTube", robots: { index: false, follow: false } };

export default async function YoutubeV3Page({ searchParams }: { searchParams: Promise<{ hari?: string; tema?: string }> }) {
  const { profile, team } = await getMe();
  const sp = await searchParams;
  return (
    <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/preview-dashboard/youtube-v3" initialTheme={sp.tema === "gelap" ? "dark" : "light"}>
      <div className="min-w-0 pb-3">
        <YoutubeIsiHalaman sp={sp} basePath="/preview-dashboard/youtube-v3" />
      </div>
    </AppShell>
  );
}
