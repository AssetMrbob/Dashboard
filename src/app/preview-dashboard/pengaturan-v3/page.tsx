import { getMe, roleLabel } from "@/lib/auth";
import { AppShell } from "@/components/spv3/app-shell";
import { SettingsPreview } from "./preview";
import "@/components/spv3/theme.css";

export const metadata = { title: "Pengaturan — Preview", robots: { index: false, follow: false } };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tema?: string }> }) {
  const { profile, team } = await getMe();
  const { tema } = await searchParams;
  const account = { name: profile.full_name, nickname: profile.nickname, job: profile.job_title, avatar: profile.avatar_url, email: profile.email, team: team?.name ?? "Semua tim", role: roleLabel(profile) };
  return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/pengaturan" initialTheme={tema === "gelap" ? "dark" : "light"}><SettingsPreview account={account}/></AppShell>;
}
