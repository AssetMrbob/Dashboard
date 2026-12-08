import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { urutkanPutaran, type QcItem, type QcRound } from "@/lib/qc";
import { QcDashboardPreview, type LeaderOption } from "./preview";
import { fixtureItems, fixtureLeaders } from "./fixtures";
import { loadNaskahOptions, type NaskahOption } from "@/lib/naskah-qc";
import "@/components/spv3/theme.css";

export const metadata = { title: "Quality Control", robots: { index: false, follow: false } };

export default async function QcPreviewPage({searchParams}: {searchParams: Promise<{mode?:string; tema?:string; naskah?:string; item?:string}>}) {
  const {supabase, profile, team} = await getMe();
  const sp = await searchParams;
  if (process.env.NODE_ENV === "production" && sp.mode === "fixture") notFound();
  const theme = sp.tema === "gelap" ? "dark" : "light";
  if (sp.mode === "fixture") return <QcDashboardPreview me={profile} teamSlug={team?.slug} items={fixtureItems} leaders={fixtureLeaders} loadError={false} theme={theme} fixture />;
  const [itemsRes, leadersRes, naskahOptions] = await Promise.all([
    supabase.from("qc_items").select("*, rounds:qc_rounds(*), team:teams(slug)").order("created_at", {ascending:false}).limit(300),
    supabase.rpc("qc_leader_options"),
    loadNaskahOptions(supabase),
  ]);
  // Only an explicitly opened request document can be preselected; keep ordinary QC search unchanged.
  if (sp.naskah && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sp.naskah) && !naskahOptions.some(n=>n.id===sp.naskah)) {
    const {data:requestDoc} = await supabase.from("ad_scripts").select("id,title,platform").eq("id",sp.naskah).not("request_id","is",null).maybeSingle<Omit<NaskahOption,"kind">>();
    if(requestDoc)naskahOptions.push({...requestDoc,kind:"iklan"});
  }
  const items = ((itemsRes.data ?? []) as QcItem[]).map((item) => ({...item, rounds:urutkanPutaran((item.rounds ?? []) as QcRound[])}));
  return <QcDashboardPreview key={`actual-${sp.mode}`} operational={todoOperationalEnabled(process.env.NODE_ENV,sp.mode)} me={profile} teamSlug={team?.slug} items={items} leaders={(leadersRes.data ?? []) as LeaderOption[]} loadError={Boolean(itemsRes.error || leadersRes.error)} theme={theme} naskahOptions={naskahOptions} initialNaskah={sp.naskah} initialItem={sp.item} />;
}
