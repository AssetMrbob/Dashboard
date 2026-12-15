import Link from "next/link";
import { ShieldCheck, ChevronRight } from "lucide-react";
import { getMe, roleLabel } from "@/lib/auth";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { AppShell } from "@/components/spv3/app-shell";
import { SettingsPreview } from "./preview";
import "@/components/spv3/theme.css";

export const metadata = { title: "Pengaturan", robots: { index: false, follow: false } };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tema?: string; mode?:string }> }) {
  const { profile, team } = await getMe();
  const { tema,mode } = await searchParams;
  const operational=todoOperationalEnabled(process.env.NODE_ENV,mode);
  const account = { name: profile.full_name, nickname: profile.nickname, job: profile.job_title, avatar: profile.avatar_url, email: profile.email, team: team?.name ?? "Semua tim", role: roleLabel(profile) };
  return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/pengaturan" initialTheme={tema === "gelap" ? "dark" : "light"}>{profile.role==="super_admin"&&!profile.qa_only&&<Link href={"/preview-dashboard/pengaturan-v3/access-management"+(tema==="gelap"?"?tema=gelap":"")} className="s3-surface mx-auto mb-3 flex w-full max-w-[640px] items-center gap-3 p-4"><ShieldCheck className="size-5 text-[var(--s3-action-text)]"/><span className="flex-1 font-semibold">Access Management</span><ChevronRight className="size-4 text-[var(--s3-muted)]"/></Link>}<SettingsPreview account={account} userId={profile.id} operational={operational}/></AppShell>;
}
