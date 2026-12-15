import { createRequire } from "node:module"; const require=createRequire(new URL("../../package.json",import.meta.url));
import { cookieOf, sql, people } from "./lib.mjs"; const { chromium }=require("@playwright/test");
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});const O="http://127.0.0.1:3100";let ok=0,bad=0;const t=(n,v)=>{v?ok++:bad++;if(!v)console.log("GAGAL",n)};
sql("delete from ai_usage_events where feature='creative_ai'; delete from ai_conversations; delete from ai_user_memories; delete from ai_creative_user_limits; update ai_settings set enabled=true,monthly_budget_usd=5,user_daily_limit=20,user_hourly_limit=200 where feature='creative_ai'; update ai_creative_settings set daily_token_limit=60000");
const c=await b.newContext({viewport:{width:1280,height:860},permissions:["notifications","clipboard-read","clipboard-write"]});const as=async n=>c.addCookies([{...cookieOf(n),domain:"127.0.0.1",path:"/"}]);
await c.addInitScript((ids)=>{const d=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta"}).format(new Date());localStorage.setItem("mrbob:notif-prompt-day",d);ids.forEach(i=>localStorage.setItem("mrbob:project-reminder:v1:"+i,d))},Object.values(people));
await as("Bayu");const p=await c.newPage();p.setDefaultTimeout(10000);let chats=0,navs=0;p.on("load",()=>navs++);p.on("request",r=>{if(r.url().endsWith("/creative-ai/chat"))chats++});
await p.goto(O+"/preview-dashboard/spv-live");await p.getByRole("button",{name:"Buka Creative AI"}).click();await p.getByText("Halo, Bayu!").waitFor();t("membuka panel tidak memanggil AI",chats===0);
await p.getByRole("button",{name:"Bandingkan performa kedua tim."}).dblclick();await p.getByRole("button",{name:"Salin jawaban"}).waitFor();t("klik ganda: satu request",chats===1);
await p.locator(".cai-panel .cai-scroll").first().evaluate(e=>e.scrollTop=0);await p.waitForTimeout(400);
await p.getByRole("button",{name:"Salin jawaban"}).click();t("salin tanpa penanda",!(await p.evaluate(()=>navigator.clipboard.readText())).includes("[["));
await p.getByRole("button",{name:"Tutup Creative AI"}).click();await p.getByRole("button",{name:"Buka Creative AI"}).click();t("buka-tutup mempertahankan percakapan",await p.getByRole("button",{name:"Salin jawaban"}).isVisible());
await p.getByRole("button",{name:"To-do",exact:true}).first().click();await p.waitForURL(/todo-v3/);await p.waitForTimeout(1200);t("pindah halaman mempertahankan percakapan & konteks berubah",await p.getByRole("button",{name:"Salin jawaban"}).isVisible()&&await p.locator(".cai-panel form").getByText("To-do").isVisible());
await p.getByLabel("Tulis pertanyaan").fill("LAMBAT tolong");await p.keyboard.press("Shift+Enter");t("Shift+Enter baris baru",(await p.getByLabel("Tulis pertanyaan").inputValue()).includes("\n"));await p.keyboard.press("Enter");await p.getByText("Kata Kata").waitFor();
const n=chats;await p.getByRole("button",{name:"Buka layar penuh"}).click();await p.waitForURL(/creative-ai/);await p.waitForTimeout(800);t("stream berlanjut ke layar penuh tanpa request ganda",chats===n&&await p.getByRole("button",{name:"Hentikan jawaban"}).isVisible());
await p.getByRole("button",{name:"Hentikan jawaban"}).click();await p.getByText("Jawaban dihentikan.").waitFor();t("stop",true);
await p.getByLabel("Tulis pertanyaan").fill("halo <img src=x onerror=window.__x=1>");await p.keyboard.press("Enter");await p.getByText("ini jawaban untuk").waitFor();await p.waitForTimeout(500);t("XSS tidak jalan",!(await p.evaluate(()=>window.__x))&&await p.locator(".cai-md script, .cai-md img").count()===0&&await p.locator('a[href^="javascript"]').count()===0);
await p.getByRole("button",{name:/^Aksi untuk/}).first().click();await p.getByRole("button",{name:"Ganti nama"}).click();await p.getByRole("textbox",{name:"Nama percakapan"}).fill("Nama manual");await p.getByRole("button",{name:"Simpan"}).click();await p.getByRole("heading",{name:"Nama manual"}).waitFor();t("ganti nama",true);
// akun berganti di tab lain
await p.getByLabel("Tulis pertanyaan").fill("draf rahasia Bayu");await as("Mario");await p.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));await p.getByText("Halo, Mario!").waitFor();t("ganti akun: state lama bersih",!(await p.content()).includes("Nama manual")&&(await p.getByLabel("Tulis pertanyaan").inputValue())===""&&!(await p.evaluate(()=>JSON.stringify(sessionStorage))).includes(people.Bayu));
// kuota habis + kuning
for(const [k,u] of [["70",15],["habis",20]]){sql(`delete from ai_usage_events where user_id='${people.Mario}'; insert into ai_usage_events(feature,user_id,role,scope_key,request_hash,model,status,estimated_usd,month_start,day_wib,request_id,input_tokens,output_tokens) select 'creative_ai','${people.Mario}','member','x',repeat('b',64),'gpt-5.4-nano','success',0.001,creative_ai_month(),creative_ai_day(),gen_random_uuid(),100,10 from generate_series(1,${u})`);await p.reload();await p.getByText(`Daily Usage — ${u}/20 Chats`).waitFor();}
t("kuota habis: composer mati, riwayat hidup",await p.getByLabel("Tulis pertanyaan").isDisabled()&&await p.getByRole("button",{name:"Chat diarsipkan"}).isEnabled());
// staff tidak bisa membuka management
await p.goto(O+"/preview-dashboard/creative-ai-management");await p.waitForURL(/staff-v3/).then(()=>t("management ditolak untuk staff",true),()=>t("management ditolak untuk staff",false));
// logout
await p.goto(O+"/preview-dashboard/creative-ai");await p.getByText("Halo, Mario!").waitFor();
// SPV ubah kuota lewat UI
await as("Bayu");await p.goto(O+"/preview-dashboard/creative-ai-management");await p.getByLabel("Kuota chat Mario").fill("35");await p.getByRole("button",{name:"Simpan",exact:true}).click();await p.waitForTimeout(1500);t("SPV memberi kuota khusus",sql(`select daily_chat_limit from ai_creative_user_limits where user_id='${people.Mario}'`)==="35");
await p.getByLabel("Anggaran per bulan (USD)").fill("8");await p.getByRole("button",{name:"Simpan pengaturan"}).click();await p.waitForTimeout(1500);t("SPV mengubah anggaran",Number(sql("select monthly_budget_usd from ai_settings where feature='creative_ai'"))===8);
console.log(`UI: ${ok} lulus, ${bad} gagal`);await b.close();
