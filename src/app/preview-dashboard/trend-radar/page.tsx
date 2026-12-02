import { getMe } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/spv3/app-shell";
import { radarAiEnabled, radarLocalEnabled, loadRadar } from "@/lib/trend-radar-local";
import { TrendRadarPreview } from "./preview";
import "@/components/spv3/theme.css";
export const metadata={title:"Trend Radar — Preview",robots:{index:false,follow:false}};
export default async function TrendRadarPage({searchParams}:{searchParams:Promise<{tema?:string}>}){
  const {profile,team}=await getMe();
  if(profile.role!=="super_admin")redirect("/");
  const sp=await searchParams;
  const initial=await loadRadar();
  return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/preview-dashboard/trend-radar" initialTheme={sp.tema==="gelap"?"dark":"light"}><TrendRadarPreview enabled={radarLocalEnabled()} aiEnabled={radarAiEnabled()} initial={initial}/></AppShell>;
}
