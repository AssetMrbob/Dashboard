import { getMe } from "@/lib/auth";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader } from "@/components/spv3/page-header";
import { V3NotificationCenter } from "@/components/spv3/notification-center";
import "@/components/spv3/theme.css";
export const metadata={title:"Notifikasi — Creative Dashboard",robots:{index:false,follow:false}};
export default async function NotificationsPage({searchParams}:{searchParams:Promise<{tema?:string}>}){
  const {profile,team}=await getMe();
  const {tema}=await searchParams;const theme=tema==="gelap"?"dark":"light";
  return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/notifikasi" initialTheme={theme}><PageHeader title="Notifikasi"/><V3NotificationCenter role={profile.role} theme={theme}/></AppShell>;
}
