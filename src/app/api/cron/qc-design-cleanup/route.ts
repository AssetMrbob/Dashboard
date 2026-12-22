import {timingSafeEqual} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {designCronClient,designServerToken,designStageKey,deleteFinalDesignObjects} from "@/lib/qc-design-server";
import {deleteVideo} from "@/lib/qc-r2";
import {deleteCancelledQcMedia} from "@/lib/qc-cancel-cleanup";
import {uuidPattern} from "@/lib/qc-design-assets";
export const dynamic="force-dynamic";
export const maxDuration=60;
type Claim={version_id:string;owner_id:string;object_key:string|null;kind:"stage"|"version"};
export async function GET(req:NextRequest){
 const secret=process.env.CRON_SECRET;if(!secret||secret.length<16)return NextResponse.json({error:"Cron belum dikonfigurasi."},{status:503});
 const a=Buffer.from(req.headers.get("authorization")??""),b=Buffer.from("Bearer "+secret);
 if(a.length!==b.length||!timingSafeEqual(a,b))return NextResponse.json({error:"Akses ditolak."},{status:401});
 const db=designCronClient(),token=designServerToken();if(!db||!token)return NextResponse.json({error:"Storage belum dikonfigurasi."},{status:503});
 const dry=process.env.QC_DESIGN_CLEANUP_ENABLED!=="true"||req.nextUrl.searchParams.get("dry")==="1";
 const cancelledRetry=req.nextUrl.searchParams.get("dry")==="1"?null:await deleteCancelledQcMedia(null);
 const finalRetry=req.nextUrl.searchParams.get("dry")==="1"?null:await deleteFinalDesignObjects(null);
 const {data,error}=await db.rpc("qc_claim_design_cleanup",{p_token:token,p_orphan_before:new Date(Date.now()-86400000).toISOString(),p_final_before:new Date().toISOString(),p_limit:30,p_dry:dry});
 if(error)return NextResponse.json({error:"Cleanup belum siap."},{status:503});
 const rows=(data??[]) as Claim[];
 if(dry)return NextResponse.json({dry:true,staging:rows.filter(r=>r.kind==="stage").length,versions:rows.filter(r=>r.kind==="version").length,finalRetry,cancelledRetry});
 let deleted=0,failed=0;
 for(const row of rows){
  if(!uuidPattern.test(row.owner_id)||!uuidPattern.test(row.version_id)){failed++;continue;}
  const stage=designStageKey(row.owner_id,row.version_id);
  if(!await deleteVideo(stage)){failed++;continue;}
  if(row.kind==="stage"){
   const {data:ok,error:e}=await db.rpc("qc_mark_design_cleanup",{p_token:token,p_id:row.version_id,p_kind:"stage",p_key:null});
   if(e||!ok)failed++;else deleted++;continue;
  }
  const prefix="qc-design/"+row.owner_id+"/"+row.version_id+"/";
  if(row.object_key&&(!row.object_key.startsWith(prefix)||!uuidPattern.test(row.object_key.slice(prefix.length))||!await deleteVideo(row.object_key))){failed++;continue;}
  const {data:ok,error:e}=await db.rpc("qc_mark_design_cleanup",{p_token:token,p_id:row.version_id,p_kind:"version",p_key:row.object_key});
  if(e||!ok)failed++;else deleted++;
 }
 return NextResponse.json({dry:false,deleted,failed,finalRetry,cancelledRetry},{status:failed||cancelledRetry?.failed?502:200});
}
