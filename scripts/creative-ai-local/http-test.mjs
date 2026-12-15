import { cookieOf, people, sql, jwt } from "./lib.mjs"; import fs from "node:fs";
const O="http://127.0.0.1:3100",B=O+"/api/creative-ai",LOG=process.env.CAI_DIR+"/openai.log";let ok=0,bad=0;
const t=(n,v)=>{v?ok++:(bad++,console.log("GAGAL:",n))};const id=()=>crypto.randomUUID();
const H=(n)=>{const c=cookieOf(n);return{cookie:`${c.name}=${c.value}`,"content-type":"application/json"}};
const call=async(n,p,m="GET",b,h={})=>{const r=await fetch(B+p,{method:m,headers:{...(n?H(n):{"content-type":"application/json"}),...h},body:b?JSON.stringify(b):undefined,redirect:"manual"});let j=null;try{j=await r.json()}catch{}return{s:r.status,j}};
// Hanya loopback 127.0.0.1 pada server uji lokal; tidak ada data yang keluar dari mesin ini.
// nosemgrep: typescript.react.security.react-insecure-request.react-insecure-request
const chat=async(n,message,o={})=>{const r=await fetch(B+"/chat",{method:"POST",headers:{...H(n),...(o.h??{})},body:JSON.stringify({requestId:o.requestId??id(),message,path:o.path??"/preview-dashboard/staff-v3",...(o.b??{})})});const x=await r.text();if(!r.headers.get("content-type").includes("event-stream"))return{s:r.status,j:JSON.parse(x)};const ev=x.split("\n\n").filter(Boolean).map(l=>JSON.parse(l.slice(6)));return{s:r.status,ev,meta:ev.find(e=>e.type==="meta"),end:ev.at(-1)}};
const prompts=()=>fs.existsSync(LOG)?fs.readFileSync(LOG,"utf8"):"";
sql("delete from ai_usage_events where feature='creative_ai'; delete from ai_conversations; delete from ai_user_memories; delete from ai_memory_tombstones; delete from ai_user_settings; delete from ai_creative_user_limits; update ai_settings set enabled=true,monthly_budget_usd=5,user_hourly_limit=200 where feature='creative_ai'; update ai_creative_settings set daily_token_limit=900000");
fs.rmSync(LOG,{force:true});
// --- sesi
t("tanpa login ditolak",[307,401].includes((await call(null,"/bootstrap")).s)&&[307,401].includes((await call(null,"/chat","POST",{requestId:id(),message:"x"})).s));
t("CSRF lintas situs ditolak",(await call("Mario","/memories","POST",{category:"format",content:"sisipan"},{origin:"https://jahat.example"})).s===403);
t("user_id dari body ditolak",(await call("Mario","/chat","POST",{requestId:id(),message:"hai",user_id:people.Reni})).s===400);
// --- isolasi A (Mario) / B (Reni)
const a=await chat("Mario","MARKERCHATA\nINGAT: Jawaban pakai tabel MARKERMEMA ringkas");const A=a.meta.conversationId;
t("A dijawab & memory tersimpan",a.end.type==="done"&&/MARKERMEMA/.test(a.end.memory??""));
t("judul otomatis",a.end.title==="Evaluasi Performa Tim");
const asst=a.meta.assistantMessageId;
t("A membuka percakapannya",(await call("Mario","/conversations/"+A)).j.messages.length===2);
for(const n of ["Reni","Dewi","Bayu"]){
 t(n+" tidak melihat daftar A",!(await call(n,"/conversations")).j.items.some(x=>x.id===A));
 t(n+" GET 404",(await call(n,"/conversations/"+A)).s===404);
 t(n+" PATCH 404",(await call(n,"/conversations/"+A,"PATCH",{title:"dibajak"})).s===404);
 t(n+" arsip 404",(await call(n,"/conversations/"+A,"PATCH",{archived:true})).s===404);
 t(n+" DELETE 404",(await call(n,"/conversations/"+A,"DELETE")).s===404);
 t(n+" cari kosong",(await call(n,"/conversations?q=MARKERCHATA")).j.items.length===0);
 t(n+" memory kosong",(await call(n,"/memories")).j.items.length===0);
 const m=(await call("Mario","/memories")).j.items[0].id;
 t(n+" ubah memory A 404",(await call(n,"/memories","PATCH",{id:m,content:"dibajak isi"})).s===404);
 t(n+" hapus memory A 404",(await call(n,"/memories?id="+m,"DELETE")).s===404);
 t(n+" chat pada percakapan A 404",(await chat(n,"lanjutkan",{b:{conversationId:A}})).s===404);
 t(n+" regenerate A 404",(await chat(n,"",{b:{conversationId:A,regenerate:asst}})).s===404);
}
// langsung ke PostgREST dengan JWT user
const rest=async(n,p,m="GET",b)=>{const r=await fetch("http://127.0.0.1:54321/rest/v1"+p,{method:m,headers:{authorization:"Bearer "+jwt({sub:people[n],role:"authenticated"}),"content-type":"application/json",prefer:"return=representation"},body:b?JSON.stringify(b):undefined});return{s:r.status,j:await r.json().catch(()=>null)}};
t("REST: B tak membaca tabel A",(await rest("Reni","/ai_messages?user_id=eq."+people.Mario)).j.length===0&&(await rest("Bayu","/ai_user_memories")).j.length===0&&(await rest("Bayu","/ai_conversations")).j.length===0);
t("REST: staff tak melihat biaya",(await rest("Mario","/ai_usage_events?feature=eq.creative_ai")).j.length===0);
t("REST: reserve/finish/state tertutup",(await rest("Mario","/rpc/creative_ai_reserve","POST",{p_user:people.Mario,p_request:id(),p_conversation:null,p_model:"x",p_operation:"chat"})).s>=400&&(await rest("Mario","/rpc/creative_ai_state","POST",{p_user:people.Mario})).s>=400);
t("REST: pesan palsu ditolak",(await rest("Mario","/ai_messages","POST",{conversation_id:A,user_id:people.Mario,role:"user",content:"x"})).s>=400);
t("REST: staff tak mengubah kuota",(await rest("Mario","/rpc/creative_ai_user_limit_set","POST",{p_user:people.Mario,p_enabled:true,p_chat:999,p_token:999999})).s>=400);
// memory lintas percakapan & antaruser, request serentak
fs.rmSync(LOG,{force:true});
const [x1,x2]=await Promise.all([chat("Mario","Halo PROMPTMARIO"),chat("Reni","Halo PROMPTRENI")]);
const L=prompts().trim().split("\n");const pm=L.find(l=>l.includes("PROMPTMARIO")),pr=L.find(l=>l.includes("PROMPTRENI"));
t("memory A dipakai di chat baru A",pm.includes("MARKERMEMA"));t("memory/percakapan A tidak bocor ke B (serentak)",!pr.includes("MARKERMEMA")&&!pr.includes("MARKERCHATA")&&!pr.includes("PROMPTMARIO")&&!pm.includes("PROMPTRENI"));
t("riwayat lama tidak ikut ke chat baru",!pm.includes("MARKERCHATA"));
// memory hapus / nonaktif / injeksi
const mid=(await call("Mario","/memories")).j.items[0].id;await call("Mario","/memories?id="+mid,"DELETE");
const re=await chat("Mario","INGAT: Jawaban pakai tabel MARKERMEMA ringkas",{});t("memory terhapus tidak muncul otomatis lagi",re.end.memory===null&&(await call("Mario","/memories")).j.items.length===0);
await chat("Mario","SUNTIK halo apa kabar");t("memory dari injeksi ditolak",(await call("Mario","/memories")).j.items.length===0);
await call("Mario","/memories","PATCH",{enabled:false});await call("Mario","/memories","POST",{category:"tujuan",content:"MEMOFF belajar color grading"});fs.rmSync(LOG,{force:true});
const off=await chat("Mario","INGAT: selalu jawab dengan poin pendek sekali");t("memory nonaktif tidak dibaca/ditulis",!prompts().includes("MEMOFF")&&off.end.memory===null);await call("Mario","/memories","PATCH",{enabled:true});
t("memory rahasia ditolak",(await call("Mario","/memories","POST",{category:"lainnya",content:"password saya hunter2"})).s===400);
// temporary
const before=sql("select (select count(*) from ai_conversations)||'/'||(select count(*) from ai_messages)||'/'||(select count(*) from ai_user_memories)||'/'||(select count(*) from ai_conversation_summaries)");fs.rmSync(LOG,{force:true});
const tmp=await chat("Mario","INGAT: TEMPMARK jawaban sangat singkat sekali",{b:{temporary:true,history:[{role:"user",content:"TEMPHIST"},{role:"assistant",content:"ok"}]}});
t("temporary: tanpa jejak, konteks sesi ada, memory tidak dibaca",tmp.end.type==="done"&&before===sql("select (select count(*) from ai_conversations)||'/'||(select count(*) from ai_messages)||'/'||(select count(*) from ai_user_memories)||'/'||(select count(*) from ai_conversation_summaries)")&&prompts().includes("TEMPHIST")&&!prompts().includes("MEMOFF")&&!(await call("Mario","/conversations?q=TEMPMARK")).j.items.length);
t("temporary tetap memakai kuota",Number(sql(`select count(*) from ai_usage_events where user_id='${people.Mario}' and conversation_id is null and feature='creative_ai'`))>=1);
// role & injeksi lewat alat
const tool=async(n,args,path)=>{fs.rmSync(LOG,{force:true});await chat(n,"ALAT:"+JSON.stringify(args),{path});return prompts().trim().split("\n").at(-1)};
const arg=(o)=>({sumber:"todo",periode:null,anggota:null,platform:null,kata_kunci:null,...o});
t("staff: data tim ditolak",/DITOLAK/.test(await tool("Mario",arg({sumber:"tim"}))));
t("staff: KPI anggota lain ditolak",/tidak ada dalam cakupan/.test(await tool("Mario",arg({sumber:"kpi",anggota:"Cindy"}))));
t("staff sosmed: iklan ditolak",/DITOLAK/.test(await tool("Mario",arg({sumber:"iklan"}))));
t("leader sosmed: anggota tim lain ditolak",/tidak ada dalam cakupan/.test(await tool("Dewi",arg({sumber:"todo",anggota:"Reni"}))));
t("leader: tim sendiri boleh",/To-do Mario/.test(await tool("Dewi",arg({sumber:"todo",anggota:"Mario"}))));
{const l=await tool("Dewi",arg({sumber:"tim"}));t("leader: tanpa data tim Marketing",/hanya tim sendiri/.test(l)&&!/Reni|Alin|Ilham/.test(l));}
t("SPV: kedua tim",/Reni/.test(await tool("Bayu",arg({sumber:"tim"}))));
t("sumber tak dikenal ditolak",/Parameter tidak valid/.test(await tool("Bayu",{sumber:"sql",periode:null,anggota:null,platform:null,kata_kunci:"drop table"})));
{const l=await tool("Reni",arg({sumber:"iklan"}));t("iklan tanpa biaya",/leads/i.test(l)&&!/777000|99000|55555/.test(l));}
fs.rmSync(LOG,{force:true});await chat("Mario","Analisis halaman ini",{path:"/preview-dashboard/kpi-v3?u="+people.Reni+"&p=174b225e-1742-4963-9aaa-d1bb92a25624"});
t("konteks frontend dimanipulasi tidak membuka data user lain",!/Reni/.test(prompts())&&/KPI kamu/.test(prompts()));
// role berubah → jawaban lama tersembunyi
const d=await chat("Dewi","Bagaimana performa tim saya?");sql(`update profiles set role='member' where id='${people.Dewi}'`);
{const c=(await call("Dewi","/conversations/"+d.meta.conversationId)).j;t("role turun: jawaban lama disembunyikan",c.hidden===1&&c.messages.every(m=>m.role==="user"));
 fs.rmSync(LOG,{force:true});await chat("Dewi","Terus kenapa bisa begitu?",{b:{conversationId:d.meta.conversationId}});t("role turun: data tim tidak dipakai lagi",!/Performa tim/.test(prompts())&&!/titik terlemah/.test(prompts()));}
sql(`update profiles set role='leader' where id='${people.Dewi}'`);
// fungsional
const f=await chat("Dewi","Bagaimana performa tim saya?");const F=f.meta.conversationId;fs.rmSync(LOG,{force:true});
await chat("Dewi","Terus kenapa bisa begitu?",{b:{conversationId:F}});t("pertanyaan lanjutan memakai thread & data sebelumnya",/titik terlemah/.test(prompts())&&/Performa tim/.test(prompts()));
const rg=await call("Dewi","/conversations/"+F);const last=rg.j.messages.at(-1);const r2=await chat("Dewi","",{b:{conversationId:F,regenerate:last.id}});const after=(await call("Dewi","/conversations/"+F)).j.messages;
t("regenerate mengganti jawaban terakhir",r2.end.type==="done"&&after.length===4&&after.at(-1).id!==last.id);
t("regenerate bukan pesan terakhir ditolak",(await chat("Dewi","",{b:{conversationId:F,regenerate:after[1].id}})).s===404);
await call("Dewi","/conversations/"+F,"PATCH",{title:"NAMABARU"});await call("Dewi","/conversations/"+F,"PATCH",{archived:true});
t("arsip terpisah & bisa dicari",!(await call("Dewi","/conversations")).j.items.some(x=>x.id===F)&&(await call("Dewi","/conversations?q=namabaru&archived=1")).j.items.length===1&&(await call("Dewi","/conversations?q=namabaru")).j.items.length===0);
await call("Dewi","/conversations/"+F,"PATCH",{archived:false});t("keluar arsip",(await call("Dewi","/conversations")).j.items.some(x=>x.id===F));
const uBefore=sql("select count(*) from ai_usage_events");await call("Dewi","/conversations/"+F,"DELETE");t("hapus membersihkan pesan",sql(`select count(*) from ai_messages where conversation_id='${F}'`)==="0");
t("riwayat/cari/arsip/hapus tanpa pemakaian AI",uBefore===sql("select count(*) from ai_usage_events"));
// ringkasan thread panjang
{let c=null;fs.rmSync(LOG,{force:true});sql(`delete from ai_usage_events where user_id='${people.Alin}'`);for(let i=0;i<8;i++){const r=await chat("Alin","Diskusi langkah kerja nomor "+i+" untuk rencana konten kami, jelaskan strategi",{b:{conversationId:c}});c=r.meta?.conversationId??c;}
 t("thread panjang diringkas dengan model ringan",sql(`select count(*) from ai_conversation_summaries where conversation_id='${c}'`)==="1"&&/nano/.test(sql(`select string_agg(usage_detail::text,'') from ai_usage_events where user_id='${people.Alin}'`)));}
// stop
{const rid=id(),p=chat("Cindy","LAMBAT tolong",{requestId:rid});await new Promise(r=>setTimeout(r,1500));t("request kedua serentak ditolak",(await chat("Cindy","halo")).j.error==="in_progress");
 t("user lain tak dapat menghentikan",(await call("Reni","/stop","POST",{requestId:rid})).s===200&&sql(`select cancel_requested_at is null from ai_usage_events where request_id='${rid}'`)==="t");
 await call("Cindy","/stop","POST",{requestId:rid});const r=await p;t("stop: jawaban parsial tersimpan & dicatat",r.end.message?.status==="cancelled"&&r.end.message.content.length>0&&r.end.message.content.length<600&&sql(`select error_code||usage_source from ai_usage_events where request_id='${rid}'`)==="cancelledestimated");
 t("request id dipakai ulang ditolak",(await chat("Cindy","halo",{requestId:rid})).j.error==="duplicate");}
{const usedTok=()=>sql(`select coalesce(sum(input_tokens+output_tokens),0) from ai_usage_events where user_id='${people.Cindy}'`);const q0=usedTok();const g=await chat("Cindy","GAGAL429");t("provider menolak: kuota tidak terpotong, bisa retry",g.end.type==="error"&&usedTok()===q0);}
// kuota
sql(`insert into ai_creative_user_limits(user_id,daily_token_limit) values('${people.Sulton}',100)`);
await chat("Sulton","satu");const lim=await chat("Sulton","tiga");t("kuota habis: 429 + pesan",lim.s===429&&lim.j.error==="daily_token"&&lim.j.quota.remaining_pct===0&&/00\.00 WIB/.test(lim.j.message));
t("kuota habis: chat baru/regenerate/temporary tetap ditolak",(await chat("Sulton","x",{b:{temporary:true}})).s===429);t("kuota habis: riwayat tetap terbuka",(await call("Sulton","/conversations")).j.items.length===1);
sql(`delete from ai_creative_user_limits; delete from ai_usage_events where user_id='${people.Sulton}'`);
{const rs=await Promise.all(Array.from({length:10},()=>chat("Sulton","LAMBAT x")));t("10 tab serentak: hanya 1 berjalan",rs.filter(r=>r.ev).length===1);}
sql("update ai_settings set monthly_budget_usd=0.001 where feature='creative_ai'");t("anggaran habis menghentikan",(await chat("Zakki","hai")).j.error==="budget");
sql("update ai_settings set monthly_budget_usd=5,enabled=false where feature='creative_ai'");t("jeda global",(await chat("Zakki","hai")).j.error==="paused");sql("update ai_settings set enabled=true where feature='creative_ai'");
t("body model tidak memuat kunci",!prompts().includes("local-mock"));
const boot=(await call("Mario","/bootstrap")).j;t("bootstrap tanpa token/biaya",!/token|cost|budget|usd/i.test(JSON.stringify(boot))&&boot.quota.history.length===7);
console.log(`HTTP: ${ok} lulus, ${bad} gagal`);process.exit(bad?1:0);
