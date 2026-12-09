import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CalendarDays, CircleDot, UserRound } from "lucide-react";
import { getMe } from "@/lib/auth";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { formatDate, todayWib } from "@/lib/date";
import { loadProjectsV3 } from "@/lib/project-v3-loader";
import { loadNaskahQc, loadNaskahQcItem } from "@/lib/naskah-qc";
import { REQUEST_STAGE_LABEL, requestStage, type MarketingRequest, type RequestTracking } from "@/lib/requests";
import type { ContentItem } from "@/lib/content";
import { adPeopleWithAvatars } from "@/lib/ad-people-avatars";
import type { Profile } from "@/lib/types";
import { ScriptDocumentPreview } from "../../scripts-v3/[id]/preview";
import { NaskahQcPanel } from "../../scripts-v3/[id]/qc-panel";
import { NaskahQcBar } from "../../scripts-v3/[id]/qc-bar";
import type { AdScript } from "../../scripts-v3/ads/workspace";
import { requestDocSeed } from "@/lib/request-doc";
import { ProjectSection } from "@/components/spv3/project-section";
import { AppShell } from "@/components/spv3/app-shell";
import { NTag } from "@/components/spv3/notion-fields";
import { RequestPreview } from "../preview";
import { PendingRequestDetail } from "./pending-request-detail";
import "@/components/spv3/theme.css";

export const metadata = { title: "Request & Project", robots: { index: false, follow: false } };
const isUrl=(v:string|null|undefined)=>!!v&&/^https?:\/\//i.test(v);
const priority={normal:"Normal",tinggi:"Tinggi",mendesak:"Mendesak"};
export default async function RequestDocPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{tema?:string;mode?:string;asal?:string;tampilan?:string}>}){
  const {supabase,profile,team,teams}=await getMe();
  const [{id},sp]=await Promise.all([params,searchParams]);
  if(!/^[0-9a-f-]{36}$/i.test(id)||sp.mode==="fixture")notFound();
  const theme=sp.tema==="gelap"?"dark":"light";
  const operational=todoOperationalEnabled(process.env.NODE_ENV,sp.mode);
  const marketing=teams.find(t=>t.slug==="marketing");
  const isMarketing=profile.role==="super_admin"||team?.slug==="marketing";
  const canManage=profile.role==="super_admin"||(profile.role==="leader"&&team?.slug==="marketing");
  const data=await loadProjectsV3(supabase,profile);
  const project=data.projects.find(p=>p.request_id===id);
  const q=new URLSearchParams();if(sp.tema)q.set("tema",sp.tema);if(sp.mode)q.set("mode",sp.mode);
  const suffix=q.size?"?"+q:"";
  if(!isMarketing&&!project)redirect(`/preview-dashboard/request-v3?r=${id}${sp.tema==="gelap"?"&tema=gelap":""}`);
  const fromProject=sp.asal==="project"||!isMarketing;
  const fullPage=sp.tampilan==="halaman";
  const closeHref=(fromProject?"/preview-dashboard/project-v3":"/preview-dashboard/request-v3")+suffix;
  const fullQ=new URLSearchParams(q);fullQ.set("tampilan","halaman");if(fromProject)fullQ.set("asal","project");
  const fullHref=`/preview-dashboard/request-v3/${id}?${fullQ}`;
  const manageQ=new URLSearchParams(q);manageQ.set("r",id);manageQ.set("kelola","1");
  const manageHref="/preview-dashboard/request-v3?"+manageQ;
  // Never expose private request details to project collaborators outside the Marketing workspace.
  const reqRes=isMarketing?await supabase.from("marketing_requests").select("*").eq("id",id).maybeSingle<MarketingRequest>():null;
  if(reqRes?.error)throw Error("Request belum dapat dimuat.");
  const req=reqRes?.data;
  if(!req&&!project)notFound();
  const stage=req?requestStage(req):null;
  let docBody:React.ReactNode=<p className="mt-4 text-sm text-[var(--s3-muted)]">Dokumen request tersedia untuk tim Marketing sesuai izin existing.</p>;
  let qcHeader:React.ReactNode=null;
  let info:React.ReactNode=null;
  if(req){
    let docRes=await supabase.from("ad_scripts").select("*").eq("request_id",id).maybeSingle<AdScript>();
    if(docRes.error)throw Error("Dokumen request belum dapat dimuat.");
    if(!docRes.data&&operational){
      if(!marketing)throw Error("Tim Marketing tidak ditemukan.");
      const ins=await supabase.from("ad_scripts").insert({team_id:marketing.id,title:req.title,platform:"other",content:requestDocSeed(req.brief),request_id:id}).select("*").single<AdScript>();
      docRes=ins.error?await supabase.from("ad_scripts").select("*").eq("request_id",id).maybeSingle<AdScript>():ins;
      if(!docRes.data)throw Error("Dokumen request belum dapat dibuat.");
    }
    const doc=docRes.data;
    if(doc){
      const peopleRes=await supabase.rpc("ad_script_people",{p_script:doc.id});
      const people=await adPeopleWithAvatars(supabase,(peopleRes.data??[]) as {id:string;nickname:string}[],profile);
      const {request_id:_r,pic_id:_p,...docBase}=doc;void _r;void _p;
      const item:ContentItem={...docBase,title:req.title,platform:"instagram",format:null,pic_id:null,pillar:null,script_status:"draft",production_status:null,thumbnail_status:null,content_status:null,revision_count:0,is_idea:false,publish_at:null,post_url:null,talent:"",reference:"",assets:"",thumbnail_url:null,template:"request",source:"request"};
      const qc=await loadNaskahQc(supabase,doc.id);
      const qcItem=await loadNaskahQcItem(supabase,qc.itemId,doc.id);
      const qcBase="/preview-dashboard/qc-v3"+suffix;
      qcHeader=<NaskahQcBar qc={qc} qcBase={qcBase} naskahId={doc.id} hideAction={!operational||!!qcItem&&qc.status!=="acc"}/>;
      docBody=<ScriptDocumentPreview key={`${doc.id}-${operational}`} me={profile} teamSlug={team?.slug} item={item} theme={theme} operational={operational} people={people} eligiblePeople={people} ad={{platform:doc.platform,picId:null}} requestDoc={{requestId:id,embedded:true}} qcPanel={qcItem?<NaskahQcPanel me={profile} item={qcItem.item} targetLeaderRole={qcItem.targetLeaderRole} operational={operational}/>:undefined}/>;
    }else docBody=<p className="mt-4 whitespace-pre-wrap text-sm">{req.brief}</p>;
    const rows:[string,React.ReactNode][]=[
      ["Divisi",req.division||"—"],["Pemohon",[req.requester_name,req.requester_email,req.requester_phone].filter(Boolean).join(" · ")||"—"],["Jenis",[req.request_type,req.deliverable].filter(Boolean).join(" · ")||"—"],["Prioritas",priority[req.priority]],["Masuk",req.received_on?formatDate(req.received_on):formatDate(req.created_at.slice(0,10))],["Jadwal",req.scheduled_date?formatDate(req.scheduled_date):"—"],["Jumlah",req.quantity||"—"],["Tujuan",req.purpose||"—"],["Brief asli",req.brief],
      ...([{label:"Referensi",url:req.reference_url},{label:"File bahan",url:req.reference_file_url},{label:"Hasil",url:req.result_url}].filter(l=>isUrl(l.url)).map(l=>[l.label,<a key={l.label} href={l.url} target="_blank" rel="noopener noreferrer" className="underline">{l.label}</a>] as [string,React.ReactNode])),
    ];
    info=<div className="mt-4 space-y-2">{canManage&&operational&&<Link href={manageHref} className="inline-flex rounded-lg border border-[var(--s3-border)] px-3 py-1.5 text-xs font-semibold text-[var(--s3-action-text)]">Ubah status, PIC & jadwal</Link>}
      <details className="rounded-xl border border-[var(--s3-border)] px-3 py-2"><summary className="cursor-pointer text-sm font-semibold">Data request</summary><dl className="mt-2 text-[13px]">{rows.map(([label,value])=><div key={label} className="grid grid-cols-[105px_minmax(0,1fr)] gap-3 py-1.5"><dt className="text-[var(--s3-muted)]">{label}</dt><dd className="m-0 whitespace-pre-wrap break-words">{value}</dd></div>)}</dl>{req.review_note&&<p className="s3-nested p-2 text-xs">{req.review_note}</p>}</details>
    </div>;
  }
  const canDelete=!!req&&canManage&&operational&&(!project||profile.role==="super_admin"||project.team_id===profile.team_id);
  let background:React.ReactNode=null;
  if(!fullPage&&!fromProject&&isMarketing){
    const [requests,tracking,members]=await Promise.all([
      supabase.from("marketing_requests").select("*").order("created_at",{ascending:false}).returns<MarketingRequest[]>(),
      supabase.from("marketing_request_tracking").select("*").order("created_at",{ascending:false}).returns<RequestTracking[]>(),
      marketing?supabase.from("profiles").select("*").eq("team_id",marketing.id).eq("active",true).order("nickname").returns<Profile[]>():Promise.resolve({data:[],error:null}),
    ]);
    background=requests.error||tracking.error||members.error?<p className="p-5 text-sm">Daftar request belum dapat dimuat.</p>:<RequestPreview embedded me={profile} teamSlug={team?.slug} isMarketing canManage={canManage} operational={canManage&&operational} initialRequestId={null} today={todayWib()} projectProgress={Object.fromEntries(data.projects.flatMap(p=>p.request_id&&data.tasks.some(t=>t.project_id===p.id)?[[p.request_id,p.progress]]:[]))} requests={requests.data??[]} tracking={tracking.data??[]} members={members.data??[]} initialTheme={theme}/>;
  }
  const tone=({waiting:"gray",progress:"blue",revision:"orange",dealdone:"green",canceled:"red"} as const)[stage??"waiting"];
  return <AppShell role={profile.role} teamSlug={team?.slug} activeHref={fromProject?"/project":"/request"} initialTheme={theme}>{background}
    {project?<ProjectSection key={`${project.id}-${project.updated_at}`} me={profile} members={data.members} teams={teams} initial={data.projects} initialTasks={data.tasks} initialRoster={data.roster} today={todayWib()} operational={operational} initialOpen={project.id} requestDetail={{id,closeHref,fullHref,fullPage,hideBoard:!fromProject||fullPage,info,document:docBody,qc:qcHeader,canDelete,canEditMetadata:!!req&&canManage&&operational,updatedAt:req?.updated_at??null,statusLabel:stage==="canceled"?"Canceled":undefined}}/>
      :req&&<PendingRequestDetail id={id} title={req.title} closeHref={closeHref} fullHref={fullHref} fullPage={fullPage} canDelete={canDelete}>
        {qcHeader}
        <div className="mt-5 grid grid-cols-2 gap-6 text-sm"><div><p className="flex items-center gap-2 font-semibold text-[var(--s3-muted)]"><CircleDot className="size-4"/>Status</p><div className="mt-1 min-h-8"><NTag tone={tone}>{REQUEST_STAGE_LABEL[stage??"waiting"]}</NTag></div></div><div><p className="flex items-center gap-2 font-semibold text-[var(--s3-muted)]"><CalendarDays className="size-4"/>Deadline</p><div className="mt-1 min-h-8">{req.requested_deadline?formatDate(req.requested_deadline):"Empty"}</div></div></div>
        <h2 className="mb-1 mt-8 text-sm font-semibold text-[var(--s3-muted)]">Properties</h2><div className="flex items-center gap-3 text-sm"><UserRound className="size-4 text-[var(--s3-muted)]"/><span className="text-[var(--s3-muted)]">PIC utama</span><span>{req.legacy_pic_name||"Belum di-assign"}</span></div>
        {info}{docBody}
      </PendingRequestDetail>}
  </AppShell>;
}
