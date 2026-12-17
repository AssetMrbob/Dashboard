import {notFound,redirect} from "next/navigation";
import {getMe} from "@/lib/auth";
import {todoOperationalEnabled} from "@/lib/todo-operational";
import {ScriptDocumentPreview} from "../../[id]/preview";
import type {ContentItem} from "@/lib/content";
import { adPeopleWithAvatars } from "@/lib/ad-people-avatars";
import type {AdScript} from "../workspace";
import {loadNaskahQc,loadNaskahQcItem} from "@/lib/naskah-qc";
import {NaskahQcPanel} from "../../[id]/qc-panel";
import "@/components/spv3/theme.css";
export const metadata={title:"Naskah",robots:{index:false,follow:false}};
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{tema?:string;mode?:string}>}){
 const {supabase,profile,team}=await getMe();const [{id},sp]=await Promise.all([params,searchParams]);
 if(!/^[0-9a-f-]{36}$/i.test(id)||sp.mode==="fixture")notFound();
 const r=await supabase.from("ad_scripts").select("*").eq("id",id).maybeSingle<AdScript>();
 if(r.error)throw Error("Naskah iklan belum dapat dimuat.");if(!r.data)notFound();
 const ad=r.data;
 if(ad.request_id){const q=new URLSearchParams();if(sp.tema)q.set("tema",sp.tema);if(sp.mode)q.set("mode",sp.mode);redirect(`/preview-dashboard/request-v3/${ad.request_id}${q.size?"?"+q:""}`);}
 const peopleResult=await supabase.rpc("ad_script_people",{p_script:id});
 if(peopleResult.error)throw Error("Daftar anggota naskah belum dapat dimuat.");
 const people=await adPeopleWithAvatars(supabase,(peopleResult.data??[]) as {id:string;nickname:string}[],profile);
 // Adapter for the shared document UI. Organic-only metadata is hidden and never written to ad_scripts.
 const {request_id:_r,pic_id:_p,...adBase}=ad;void _r;void _p;
 const item:ContentItem={...adBase,platform:ad.platform==="other"?"instagram":ad.platform,format:null,pic_id:null,pillar:null,script_status:"draft",production_status:null,thumbnail_status:null,content_status:null,revision_count:0,is_idea:false,publish_at:null,post_url:null,talent:"",reference:"",assets:"",thumbnail_url:null,template:"promo_iklan",source:"ad_script"};
 const operational=todoOperationalEnabled(process.env.NODE_ENV,sp.mode);
 const qc=await loadNaskahQc(supabase,id);
 const qcItem=await loadNaskahQcItem(supabase,qc.itemId,id);
 const qcBase="/preview-dashboard/qc-v3"+(operational?"?mode=operasional"+(sp.tema==="gelap"?"&tema=gelap":""):sp.tema==="gelap"?"?tema=gelap":"");
 return <ScriptDocumentPreview key={`${id}-${operational}`} me={profile} teamSlug={team?.slug} item={item} theme={sp.tema==="gelap"?"dark":"light"} operational={operational} people={people} eligiblePeople={people} ad={{platform:ad.platform,picId:ad.pic_id??null}} qc={qc} qcVersion={qcItem?.item.updated_at} qcBase={qcBase} qcPanel={qcItem?<NaskahQcPanel me={profile} item={qcItem.item} targetLeaderRole={qcItem.targetLeaderRole} operational={operational}/>:undefined}/>;
}
