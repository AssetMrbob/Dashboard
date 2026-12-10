import {NextRequest,NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {designAdmin,designStageKey,designFinalKey} from "@/lib/qc-design-server";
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
 const admin=designAdmin();if(!admin||!r2Configured())return fail(503,"Penyimpanan desain belum tersedia.");
 try{
  const body=await req.json();
  if(body.action==="prepare"){
   if(process.env.QC_DESIGN_ASSETS_ENABLED==="false")return fail(503,"Upload desain belum diaktifkan.");
   const name=typeof body.name==="string"?body.name.trim():"",size=body.size,mime=designMime(name);
   if(!mime||!name||name.length>200||!Number.isInteger(size)||size<1||size>DESIGN_MAX_BYTES||body.mime!==mime)return fail(400,"Format atau ukuran file tidak valid (maks. 20 MB).");
   const {count,error:countError}=await admin.from("qc_design_versions").select("id",{count:"exact",head:true}).eq("owner_id",s.user.id).gte("created_at",new Date(Date.now()-3600000).toISOString());
   if(countError||count===null)return fail(503,"Kuota upload belum bisa diperiksa.");
   if(count>=80)return fail(429,"Batas upload sementara tercapai.");
   const id=crypto.randomUUID(),url=await presignUpload(designStageKey(s.user.id,id),mime);
   if(!url)return fail(503,"Penyimpanan tidak tersedia.");
   const {error}=await admin.from("qc_design_versions").insert({id,owner_id:s.user.id,name,mime,size});
   if(error)return fail(503,"Upload belum dapat disiapkan.");
   return NextResponse.json({id,url,mime},{headers});
  }
  if(body.action!=="complete"||typeof body.id!=="string"||!uuidPattern.test(body.id))return fail(400,"Permintaan tidak valid.");
  const {data:v}=await admin.from("qc_design_versions").select("*").eq("id",body.id).eq("owner_id",s.user.id).maybeSingle<DesignVersion>();
  if(!v)return fail(404,"Upload tidak ditemukan.");
  if(v.status==="ready")return NextResponse.json({id:v.id},{headers});
  if(v.status!=="pending"||Date.now()-Date.parse(v.created_at)>3600000)return fail(409,"Upload kedaluwarsa. Unggah kembali.");
  const bytes=await readDesignStaging(designStageKey(v.owner_id,v.id),v.size,v.mime);
  if(!bytes||!matchesDesignSignature(bytes,v.mime))return fail(400,"Isi file tidak cocok dengan format atau ukuran.");
  const key=designFinalKey(v.owner_id,v.id);
  if(!await writeDesignObject(key,bytes,v.mime))return fail(502,"File belum dapat disimpan.");
  const {data:updated,error}=await admin.from("qc_design_versions").update({status:"ready",object_key:key}).eq("id",v.id).eq("status","pending").select("id").maybeSingle();
  if(error||!updated){await deleteVideo(key);return fail(409,"Status upload berubah. Coba kembali.");}
  await deleteVideo(designStageKey(v.owner_id,v.id));
  return NextResponse.json({id:v.id},{headers});
 }catch{return fail(502,"Upload desain belum berhasil. Coba lagi.");}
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
