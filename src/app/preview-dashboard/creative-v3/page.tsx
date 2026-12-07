import { getMe } from "@/lib/auth";
import { AppShell } from "@/components/spv3/app-shell";
import { CreativeIklan, type CreativeSearch } from "@/app/(app)/performa/creative/content";
import "@/components/spv3/theme.css";

export const metadata = { title: "Creative Iklan", robots: { index: false, follow: false } };

export default async function CreativeV3Page({ searchParams }: { searchParams: Promise<CreativeSearch & { tema?: string }> }) {
  const { profile, team } = await getMe();
  const sp = await searchParams;
  return (
    <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/preview-dashboard/creative-v3" initialTheme={sp.tema === "gelap" ? "dark" : "light"}>
      <div className="min-w-0 pb-3">
        <CreativeIklan sp={sp} basePath="/preview-dashboard/creative-v3" />
      </div>
    </AppShell>
  );
}
