import {NextRequest,NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {designServerToken,designStageKey,designFinalKey} from "@/lib/qc-design-server";
import {DESIGN_MAX_BYTES,designMime,matchesDesignSignature,uuidPattern,type DesignVersion} from "@/lib/qc-design-assets";
import {presignUpload,presignDesignRead,readDesignStaging,writeDesignObject,deleteVideo,r2Configured} from "@/lib/qc-r2";
import {originDitolak} from "@/lib/origin";
export const dynamic="force-dynamic";
export const maxDuration=60;
const headers={"Cache-Control":"private, no-store"};
const fail=(status:number,error:string)=>NextResponse.json({error},{status,headers});
async function session(){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();
 if(!user)return null;
 const {data:p}=await db.from("profiles").select("active").eq("id",user.id).maybeSingle();
 return p?.active?{db,user}:null;
}
export async function POST(req:NextRequest){
 if(originDitolak(req.headers.get("origin"),req.headers.get("x-forwarded-host")??req.headers.get("host")))return fail(403,"Asal permintaan tidak diizinkan.");
 const s=await session();if(!s)return fail(401,"Sesi tidak tersedia.");
 const token=designServerToken();if(!token||!r2Configured())return fail(503,"Penyimpanan desain belum tersedia.");
 let stage="parse";
 try{
  const body=await req.json();
  if(body.action==="prepare"){
   stage="prepare";
   if(process.env.QC_DESIGN_ASSETS_ENABLED==="false")return fail(503,"Upload desain belum diaktifkan.");
   const name=typeof body.name==="string"?body.name.trim():"",size=body.size,mime=designMime(name);
   if(!mime||!name||name.length>200||!Number.isInteger(size)||size<1||size>DESIGN_MAX_BYTES||body.mime!==mime)return fail(400,"Format atau ukuran file tidak valid (maks. 20 MB).");

   const id=crypto.randomUUID(),url=await presignUpload(designStageKey(s.user.id,id),mime);
   if(!url)return fail(503,"Penyimpanan tidak tersedia.");
   const {error}=await s.db.rpc("qc_prepare_design_upload",{p_token:token,p_id:id,p_name:name,p_mime:mime,p_size:size});
   if(error)return fail(error.code==="54000"?429:503,error.code==="54000"?"Batas upload sementara tercapai.":"Upload belum dapat disiapkan.");
   return NextResponse.json({id,url,mime},{headers});
  }
  if(body.action!=="complete"||typeof body.id!=="string"||!uuidPattern.test(body.id))return fail(400,"Permintaan tidak valid.");
  const {data:v}=await s.db.from("qc_design_versions").select("*").eq("id",body.id).eq("owner_id",s.user.id).maybeSingle<DesignVersion>();
  if(!v)return fail(404,"Upload tidak ditemukan.");
  if(v.status==="ready")return NextResponse.json({id:v.id},{headers});
  if(v.status!=="pending"||Date.now()-Date.parse(v.created_at)>3600000)return fail(409,"Upload kedaluwarsa. Unggah kembali.");
  stage="read-staging";
  const bytes=await readDesignStaging(designStageKey(v.owner_id,v.id),v.size,v.mime);
  if(!bytes||!matchesDesignSignature(bytes,v.mime)){console.warn("[qc-design] invalid staging content");return fail(400,"Verifikasi file gagal: isi, tipe, atau ukuran tidak cocok.");}
  const key=designFinalKey(v.owner_id,v.id);
  stage="write-final";
  if(!await writeDesignObject(key,bytes,v.mime))return fail(502,"R2 belum dapat menyimpan salinan akhir. Coba lagi.");
  stage="commit-metadata";
  const {data:updated,error}=await s.db.rpc("qc_complete_design_upload",{p_token:token,p_id:v.id,p_key:key});
  if(error||!updated){console.warn("[qc-design] metadata completion failed",error?.code??"conflict");await deleteVideo(key);return fail(409,"Status upload berubah. Coba kembali.");}
  await deleteVideo(designStageKey(v.owner_id,v.id));
  return NextResponse.json({id:v.id},{headers});
 }catch(e){console.warn("[qc-design] upload failure",stage,e instanceof Error?e.name:"Unknown");return fail(502,stage==="read-staging"?"R2 belum dapat membaca file yang diunggah. Coba lagi.":stage==="write-final"?"R2 belum dapat menyimpan salinan akhir. Coba lagi.":"Upload desain belum berhasil. Coba lagi.");}
}
export async function GET(req:NextRequest){
 const s=await session();if(!s)return fail(401,"Sesi tidak tersedia.");
 const bundle=req.nextUrl.searchParams.get("bundle"),version=req.nextUrl.searchParams.get("version");
 if(bundle&&uuidPattern.test(bundle)){
  const {data:b}=await s.db.from("qc_design_bundles").select("id,item_id").eq("id",bundle).maybeSingle();
  if(!b)return fail(404,"Bundle tidak dapat diakses.");
  const {data:a,error}=await s.db.from("qc_design_bundle_assets").select("asset_id,version_id,position").eq("bundle_id",bundle).order("position");
  if(error||!a?.length)return fail(404,"Aset tidak tersedia.");
  const {data:versions,error:ve}=await s.db.from("qc_design_versions").select("id,name,mime,size,status,created_at").in("id",a.map(x=>x.version_id));
  if(ve||!versions)return fail(502,"Metadata belum dapat dimuat.");
  const list=a.map(x=>{const v=versions.find(y=>y.id===x.version_id);return v?{assetId:x.asset_id,versionId:x.version_id,name:v.name,mime:v.mime,size:v.size,created_at:v.created_at,available:v.status==="ready"}:null;});
  if(list.some(x=>!x))return fail(404,"Aset tidak lengkap.");
  return NextResponse.json({assets:list},{headers});
 }
 if(version&&uuidPattern.test(version)){
  const {data:v}=await s.db.from("qc_design_versions").select("status,object_key").eq("id",version).maybeSingle();
  if(!v||v.status!=="ready"||!v.object_key)return fail(404,"File tidak tersedia.");
  const url=await presignDesignRead(v.object_key);
  return url?NextResponse.json({url},{headers}):fail(503,"Penyimpanan tidak tersedia.");
 }
 return fail(400,"Permintaan tidak valid.");
}
