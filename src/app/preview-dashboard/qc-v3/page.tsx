import { notFound, redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { urutkanPutaran, type QcItem, type QcRound } from "@/lib/qc";
import { QcDashboardPreview, type LeaderOption } from "./preview";
import { fixtureItems, fixtureLeaders } from "./fixtures";
import { loadNaskahOptions, naskahFromUrl, naskahPath, type NaskahOption } from "@/lib/naskah-qc";
import "@/components/spv3/theme.css";
import {r2Configured} from "@/lib/qc-r2";
import {designServerToken} from "@/lib/qc-design-server";

export const metadata = { title: "Quality Control", robots: { index: false, follow: false } };

export default async function QcPreviewPage({searchParams}: {searchParams: Promise<{mode?:string; tema?:string; naskah?:string; item?:string; testing?:string}>}) {
  const {supabase, profile, team} = await getMe();
  const sp = await searchParams;
  if (process.env.NODE_ENV === "production" && sp.mode === "fixture") notFound();
  const theme = sp.tema === "gelap" ? "dark" : "light";
  const testingMode = profile.role === "super_admin" && sp.testing === "1";
  const qaData = Boolean(profile.qa_only || testingMode);
  if (sp.mode === "fixture") return <QcDashboardPreview me={profile} teamSlug={team?.slug} items={fixtureItems} leaders={fixtureLeaders} loadError={false} theme={theme} fixture />;
  // Fetch the exact linked QC, even if it is older than the dashboard list limit.
  const linked=sp.item&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sp.item)?await supabase.from("qc_items").select("*, rounds:qc_rounds(*), team:teams(slug)").eq("qa_only",qaData).eq("id",sp.item).maybeSingle():null;
  if(linked?.data){const row=linked.data as QcItem;const n=urutkanPutaran(row.rounds??[]).reverse().map(r=>naskahFromUrl(r.file_url)).find(Boolean);if(n){const q=new URLSearchParams();if(sp.tema)q.set("tema",sp.tema);if(sp.mode)q.set("mode",sp.mode);redirect(naskahPath(n.kind,n.id)+(q.size?"?"+q:""));}}
  const [itemsRes, leadersRes, naskahOptions] = await Promise.all([
    supabase.from("qc_items").select("*, rounds:qc_rounds(*), team:teams(slug)").eq("qa_only",qaData).order("created_at", {ascending:false}).limit(300),
    supabase.rpc("qc_leader_options"),
    profile.qa_only ? Promise.resolve([]) : loadNaskahOptions(supabase),
  ]);
  if (!profile.qa_only && sp.naskah && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sp.naskah) && !naskahOptions.some(n=>n.id===sp.naskah)) {
    const {data:doc} = await supabase.from("ad_scripts").select("id,title,platform").eq("id",sp.naskah).not("request_id","is",null).maybeSingle<Omit<NaskahOption,"kind">>();
    if(doc)naskahOptions.push({...doc,kind:"iklan"});
  }
  const items = ((itemsRes.data ?? []) as QcItem[]).map((item) => ({...item, rounds:urutkanPutaran((item.rounds ?? []) as QcRound[])}));
  if(linked?.data&&!items.some(i=>i.id===linked.data.id)){const row=linked.data as QcItem;items.unshift({...row,rounds:urutkanPutaran(row.rounds??[])});}
  // Once the list reaches its display cap, derive the score from all ACC rows, not the
  // pending-dependent list window. Keep the existing formula and role visibility.
  let scoreRows:Pick<QcItem,"creator_id"|"acc_at"|"jenis">[]|undefined;
  let scoreLoadError=false;
  if((itemsRes.data?.length??0)>=300){
    scoreRows=[];
    for(let offset=0;;offset+=200){
      const part=await supabase.from("qc_items").select("creator_id,acc_at,jenis").eq("qa_only",qaData).not("acc_at","is",null).order("id").range(offset,offset+199);
      if(part.error){scoreLoadError=true;scoreRows=[];break;}
      const rows=(part.data??[]) as typeof scoreRows;
      scoreRows.push(...rows);
      if(rows.length<200)break;
    }
  }
  const designUploadsEnabled=Boolean(process.env.QC_DESIGN_ASSETS_ENABLED!=="false"&&r2Configured()&&designServerToken()&&!(await supabase.from("qc_design_versions").select("id").limit(1)).error);
  return <QcDashboardPreview scoreRows={scoreRows} designUploadsEnabled={designUploadsEnabled} key={`actual-${sp.mode}-${qaData}-${linked?.data?.id??""}-${naskahOptions.some(n=>n.id===sp.naskah)?sp.naskah:""}`} operational={todoOperationalEnabled(process.env.NODE_ENV,sp.mode)} me={profile} teamSlug={team?.slug} items={items} leaders={((leadersRes.data ?? []) as LeaderOption[]).filter(l=>!profile.qa_only || (l.role==="super_admin"&&l.nickname==="Bayu"))} loadError={Boolean(itemsRes.error || leadersRes.error || scoreLoadError)} theme={theme} naskahOptions={naskahOptions} initialNaskah={profile.qa_only?undefined:sp.naskah} initialItem={sp.item} testingMode={testingMode} />;
}
