import { createClient } from "npm:@supabase/supabase-js@2.119.2";
import webpush from "npm:web-push@3.6.7";
import { pushNotificationCopy } from "./copy.ts";
const categories=["QC","Booking","To-do","Laporan","Request","KPI","Konten","Lainnya"];
const url=Deno.env.get("SUPABASE_URL")!;
const db=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const allowed=(value:unknown)=>{
 if(typeof value!=="string"||value.length>2048)return false;
 try {const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&!u.hash&&(
 u.hostname==="fcm.googleapis.com"||u.hostname==="updates.push.services.mozilla.com"||u.hostname==="web.push.apple.com"||u.hostname.endsWith(".push.apple.com")||u.hostname==="wns.windows.com"||u.hostname.endsWith(".notify.windows.com")||u.hostname.endsWith(".wns.windows.com"));}
 catch{return false;}
};
const validKey=(v:unknown,min:number,max:number)=>typeof v==="string"&&v.length>=min&&v.length<=max&&/^[A-Za-z0-9_-]+$/.test(v);
function sessionId(jwt:string){try{const part=jwt.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");const obj=JSON.parse(atob(part.padEnd(Math.ceil(part.length/4)*4,"=")));return typeof obj.session_id==="string"&&/^[0-9a-f-]{36}$/i.test(obj.session_id)?obj.session_id:null;}catch{return null;}}
async function cfg(){const r=await db.rpc("creative_push_config");if(r.error)throw Error("config");return r.data as {enabled:boolean;publicKey:string|null;privateKey:string|null;cronSecret:string|null};}
async function configWithKeys(){let c=await cfg();if(c.enabled&&(!c.publicKey||!c.privateKey)){const keys=webpush.generateVAPIDKeys();const r=await db.rpc("creative_push_init_keys",{p_public:keys.publicKey,p_private:keys.privateKey});if(r.error)throw Error("keys");c=await cfg();}return c;}
function target(category:string){return "/preview-dashboard/notifications-v3?category="+encodeURIComponent(category);}
type Job={id:string;deviceId:string;endpoint:string;p256dh:string;auth:string;details:boolean;actor:string|null;attempts:number;category:string;notificationId:string|null;kind:string|null;title:string|null;body:string|null};
async function dispatch(c:Awaited<ReturnType<typeof cfg>>){
 if(!c.enabled||!c.publicKey||!c.privateKey)return {sent:0,disabled:true};
 const r=await db.rpc("creative_push_claim",{p_limit:20});if(r.error)throw Error("claim");
 const jobs=(r.data??[]) as Job[];let sent=0,failed=0;
 await Promise.all(jobs.map(async j=>{
  let status="sent";
  try{
   if(!allowed(j.endpoint))throw Object.assign(new Error("endpoint"),{statusCode:410});
   const copy=j.notificationId?pushNotificationCopy({kind:j.kind??"",title:j.title??"",body:j.body,actor:j.actor},j.details):{title:"Notifikasi Uji",body:"Web Push berhasil. Notifikasi ini dikirim dari server."};
   await webpush.sendNotification({endpoint:j.endpoint,keys:{p256dh:j.p256dh,auth:j.auth}},JSON.stringify({...copy,id:j.notificationId??j.id,url:target(j.category)}),{vapidDetails:{subject:"https://creative-dashboard-plum-seven.vercel.app",publicKey:c.publicKey!,privateKey:c.privateKey!},TTL:300,urgency:"normal",timeout:8000});
   sent++;
  }catch(e){failed++;const code=(e as {statusCode?:number}).statusCode;if(code===404||code===410){await db.from("creative_push_devices").delete().eq("id",j.deviceId);return;}status=j.attempts>=3||code===400||code===403?"failed":"pending";}
  const done=await db.from("creative_push_jobs").update({status,due_at:new Date(Date.now()+60000*j.attempts).toISOString()}).eq("id",j.id).eq("attempts",j.attempts);if(done.error)console.error("push status update failed");
 }));
 return {sent,failed,claimed:jobs.length};
}
Deno.serve(async req=>{
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 try{
  const cron=req.headers.get("x-creative-cron");
  if(cron){
   const c=await cfg();
   if(!c.cronSecret||cron!==c.cronSecret)return json({error:"Unauthorized"},401);
   return json(await dispatch(c));
  }
  const jwt=req.headers.get("authorization")?.replace(/^Bearer\s+/i,"")??"";
  if(!jwt)return json({error:"Unauthorized"},401);
  const auth=await db.auth.getUser(jwt);const user=auth.data.user,sid=sessionId(jwt);
  if(auth.error||!user||!sid)return json({error:"Unauthorized"},401);
  const valid=await db.rpc("creative_push_valid_session",{p_user:user.id,p_session:sid});
  if(valid.error||valid.data!==true)return json({error:"Unauthorized"},401);
  const raw=await req.text();if(raw.length>10000)return json({error:"Payload too large"},413);
  const input=JSON.parse(raw);const action=input.action;
  const c=await configWithKeys();
  if(action==="status"){
   let device=null;
   if(allowed(input.endpoint)){const r=await db.from("creative_push_devices").select("categories,show_details").eq("user_id",user.id).eq("session_id",sid).eq("endpoint",input.endpoint).maybeSingle();if(r.error)throw Error("status");device=r.data;}
   return json({enabled:c.enabled&&!!c.publicKey,publicKey:c.publicKey,registered:!!device,categories:device?.categories??categories,showDetails:device?.show_details??true});
  }
  if(action==="revoke"){
   if(!allowed(input.endpoint))return json({error:"Invalid subscription"},400);
   const r=await db.from("creative_push_devices").delete().eq("user_id",user.id).eq("session_id",sid).eq("endpoint",input.endpoint);if(r.error)throw Error("revoke");
   return json({ok:true});
  }
  if(!c.enabled||!c.publicKey)return json({error:"Web Push belum aktif"},503);
  if(action==="register"){
   const sub=input.subscription;
   if(!sub||!allowed(sub.endpoint)||!validKey(sub.keys?.p256dh,80,100)||!validKey(sub.keys?.auth,20,30)||!Array.isArray(input.categories)||input.categories.length>8||!input.categories.every((x:unknown)=>categories.includes(String(x)))||typeof input.showDetails!=="boolean")return json({error:"Invalid subscription"},400);
   const r=await db.rpc("creative_push_register",{p_user:user.id,p_session:sid,p_endpoint:sub.endpoint,p_p256dh:sub.keys.p256dh,p_auth:sub.keys.auth,p_categories:[...new Set(input.categories)],p_details:input.showDetails});
   if(r.error)return json({error:"Perangkat tidak dapat didaftarkan. Coba nonaktifkan dan aktifkan lagi."},409);
   return json({ok:true});
  }
  if(action==="test"){
   if(!allowed(input.endpoint))return json({error:"Invalid subscription"},400);
   const r=await db.rpc("creative_push_test",{p_user:user.id,p_session:sid,p_endpoint:input.endpoint});
   if(r.error||r.data!==true)return json({error:"Perangkat belum aktif atau tes terlalu sering."},429);
   return json({ok:true});
  }
  return json({error:"Invalid action"},400);
 }catch{console.error("creative push request failed");return json({error:"Web Push tidak tersedia."},503);}
});
