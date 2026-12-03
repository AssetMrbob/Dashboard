import {getMe} from "@/lib/auth";
import {todoOperationalEnabled} from "@/lib/todo-operational";
import {AppShell} from "@/components/spv3/app-shell";
import {AdLibrary} from "./workspace";
import "@/components/spv3/theme.css";
export const metadata={title:"Naskah Iklan",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{tema?:string;mode?:string}>}){
 const {profile,team,teams}=await getMe();const sp=await searchParams;
 const theme=sp.tema==="gelap"?"dark":"light";
 return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/naskah" initialTheme={theme}><AdLibrary me={profile} teams={teams.filter(t=>["sosmed","marketing"].includes(t.slug)&&(profile.role==="super_admin"||t.id===profile.team_id))} theme={theme} writable={todoOperationalEnabled(process.env.NODE_ENV,sp.mode)}/></AppShell>;
}
