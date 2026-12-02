import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

// Intentionally no storage state, credentials, screenshots or production base URL.
const base = new URL(process.env.PREVIEW_BASE_URL || "http://localhost:3000");
if (!["localhost","127.0.0.1","[::1]"].includes(base.hostname) || base.protocol !== "http:" || base.username || base.password || base.pathname !== "/" || base.search || base.hash) {
  throw new Error("Preview QA only accepts a local HTTP origin.");
}
const fixtures = [
  ["SPV", "/preview-dashboard/spv-v3"],
  ["Leader Sosmed", "/preview-dashboard/leader-v3?mode=fixture&tim=sosmed"],
  ["Leader Marketing", "/preview-dashboard/leader-v3?mode=fixture&tim=marketing"],
  ["Staff", "/preview-dashboard/staff-v3?mode=fixture&u=m-a"],
  ["To-do", "/preview-dashboard/todo-v3-fixture?u=m-a"],
];
const protectedRoutes = [
  "spv-live", "todo-v3", "reporting-v3", "laporan-v3", "kpi-v3",
  "kpi-management-v3", "weekly-target-v3", "request-v3", "qc-v3",
  "calendar-v3", "scripts-v3", "social-v3", "anggota-v3", "pengaturan-v3",
];
const browser = await chromium.launch({headless:true});
const failures = [];
let passed = 0;
async function check(name, fn, viewport = {width:1440,height:900}) {
  const context = await browser.newContext({viewport, serviceWorkers:"block"});
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.name));
  page.on("console", m => {if(m.type()==="error" && /hydration|server component|client component/i.test(m.text())) errors.push("hydration/component error");});
  await context.route("**/*", route => {
    const req=route.request();
    if(new URL(req.url()).origin !== base.origin) return route.abort();
    if(!["GET","HEAD","OPTIONS"].includes(req.method())) {
      errors.push("Unexpected browser mutation request");
      return route.abort();
    }
    return route.continue();
  });
  try {
    await fn(page);
    assert.deepEqual(errors,[]);
    passed++;
    console.log("PASS "+name);
  } catch(e) {
    // Do not output page content, cookies, request URLs or server responses.
    failures.push(name);
    console.error("FAIL "+name+" ("+(e?.name||"Error")+")");
  } finally { await context.close(); }
}
async function visit(page,path) {
  const response=await page.goto(new URL(path,base).href,{waitUntil:"domcontentloaded",timeout:60000});
  assert.ok(response && response.status() < 400,"HTTP error");
}
try {
  for(const [name,path] of fixtures) {
    for(const width of [390,1440]) {
      for(const theme of ["light","dark"]) {
        await check(name+" / "+width+" / "+theme,async page=>{
          const u=new URL(path,base);
          u.searchParams.set("tema",theme==="dark"?"gelap":"terang");
          await visit(page,u.href);
          await page.locator("h1").first().waitFor({state:"visible"});
          await page.waitForFunction(t=>document.documentElement.dataset.spv3===t,theme);
          assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,"Horizontal overflow");
          const rail=page.getByRole("navigation",{name:"Menu utama",exact:true});
          const mobile=page.getByRole("navigation",{name:"Navigasi bawah mobile"});
          assert.equal(await rail.isVisible(),width>=768);
          assert.equal(await mobile.isVisible(),width<768);
          if(name==="Leader Marketing"&&width===390){
            assert.equal(await mobile.getByRole("button",{name:"Target",exact:true}).isVisible(),true);
            assert.equal(await mobile.getByRole("button",{name:"Kalender",exact:true}).count(),0);
          }
        },{width,height:900});
      }
    }
  }
  await check("fixture navigation retains theme and cannot promote to operational",async page=>{
    await visit(page,"/preview-dashboard/staff-v3?mode=fixture&u=m-a&tema=gelap");
    const rail=page.getByRole("navigation",{name:"Menu utama",exact:true});
    await rail.getByRole("button",{name:"To-do",exact:true}).click();
    await page.waitForURL(u=>u.pathname==="/preview-dashboard/todo-v3-fixture");
    const query=new URL(page.url()).searchParams;
    assert.equal(query.get("mode"),"fixture");
    assert.equal(query.get("tema"),"gelap");
    assert.equal(query.get("u"),"m-a");
    await page.waitForFunction(()=>document.documentElement.dataset.spv3==="dark");
  });
  for(const path of protectedRoutes){
    await check("anonymous access denied / "+path,async page=>{
      await visit(page,"/preview-dashboard/"+path+"?mode=operasional");
      await page.waitForURL(u=>u.pathname==="/login",{timeout:20000});
    });
  }
}finally{await browser.close();}
console.log("Preview QA: "+passed+" passed / "+failures.length+" failed");
if(failures.length)process.exitCode=1;
