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
const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== "--navigation-only")) throw new Error("Supported option: --navigation-only");
const navigationOnly = args.includes("--navigation-only");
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
  let stage = "initialization";
  const mark = value => { stage = value; };
  try {
    await fn(page, mark);
    assert.deepEqual(errors,[]);
    passed++;
    console.log("PASS "+name);
  } catch(e) {
    // Do not output page content, cookies, request URLs or server responses.
    failures.push(name);
    console.error("FAIL "+name+" / "+stage+" ("+(e?.name||"Error")+")");
  } finally { await context.close(); }
}
async function visit(page,path) {
  const response=await page.goto(new URL(path,base).href,{waitUntil:"domcontentloaded",timeout:60000});
  assert.ok(response && response.status() < 400,"HTTP error");
}
try {
  if(!navigationOnly) for(const [name,path] of fixtures) {
    for(const width of [360,390,430,1280,1440,1920]) {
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
  await check("fixture navigation retains theme and cannot promote to operational",async (page,mark)=>{
    mark("load source fixture");
    await visit(page,"/preview-dashboard/staff-v3?mode=fixture&u=m-a&tema=gelap");
    // AppShell sets this on the HTML element in its client effect, not during SSR.
    // DOMContentLoaded alone does not establish that React click handlers are ready.
    mark("wait for source AppShell hydration");
    await page.waitForFunction(()=>document.documentElement.dataset.spv3==="dark",undefined,{timeout:30000});
    await page.evaluate(()=>{
      window.__v3ThemeDrops=[];
      new MutationObserver(()=>{
        if(document.documentElement.dataset.spv3!=="dark")window.__v3ThemeDrops.push(document.documentElement.dataset.spv3??"missing");
      }).observe(document.documentElement,{attributes:true,attributeFilter:["data-spv3"]});
    });
    const rail=page.getByRole("navigation",{name:"Menu utama",exact:true});
    const todo=rail.getByRole("button",{name:"To-do",exact:true});
    mark("click desktop To-do");
    await todo.click({timeout:15000});
    mark("wait for fixture destination");
    await page.waitForURL(u=>u.pathname==="/preview-dashboard/todo-v3-fixture",{timeout:30000});
    mark("verify destination query");
    const query=new URL(page.url()).searchParams;
    assert.equal(query.get("mode"),"fixture");
    assert.equal(query.get("tema"),"gelap");
    assert.equal(query.get("u"),"m-a");
    mark("verify destination theme and visible content");
    await page.waitForFunction(()=>document.documentElement.dataset.spv3==="dark",undefined,{timeout:30000});
    await page.locator("h1").first().waitFor({state:"visible"});
    assert.deepEqual(await page.evaluate(()=>window.__v3ThemeDrops),[],"V3 theme tokens dropped during route change");
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).backgroundColor),"rgb(18, 20, 22)","Document canvas does not match dark V3 shell");
  });
  if(!navigationOnly) await check("staff report CTA names read-only destination",async page=>{
    await visit(page,"/preview-dashboard/staff-v3?mode=fixture&u=m-d");
    await page.getByRole("heading",{name:"Dashboard"}).waitFor({state:"visible"});
    const preview=page.getByRole("link",{name:"Lihat Pratinjau Laporan"}).first();
    await preview.waitFor({state:"visible"});
    assert.equal(await page.getByRole("link",{name:"Kirim Laporan Sekarang"}).count(),0);
    const destination=new URL(await preview.getAttribute("href"),base);
    assert.equal(destination.pathname,"/preview-dashboard/reporting-v3");
    assert.equal(destination.searchParams.get("mode"),"fixture");
  },{width:390,height:900});
  if(!navigationOnly) await check("wide V3 content does not scroll the page",async page=>{
    await visit(page,"/preview-dashboard/staff-v3?mode=fixture&u=m-d");
    await page.getByRole("heading",{name:"Dashboard"}).waitFor({state:"visible"});
    await page.evaluate(()=>{
      const main=document.querySelector(".s3-shell-layout > main");
      if(!main)throw new Error("Missing preview shell");
      const wide=document.createElement("div");
      wide.style.width="900px";
      wide.style.height="1px";
      main.appendChild(wide);
    });
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,"Page-level horizontal overflow");
  },{width:390,height:900});
  // Anonymous fixture cannot enter authenticated KPI routes. Exercise the exact
  // scroll container CSS with a synthetic wide table, without real account data.
  if(!navigationOnly) for(const width of [360,390,430]) for(const theme of ["light","dark"]) {
    await check("KPI scroll container / "+width+" / "+theme,async page=>{
      await visit(page,"/preview-dashboard/staff-v3?mode=fixture&u=m-d&tema="+(theme==="dark"?"gelap":"terang"));
      await page.waitForFunction(t=>document.documentElement.dataset.spv3===t,theme);
      const result=await page.evaluate(()=>{
        const main=document.querySelector(".s3-shell-layout > main");
        if(!main)throw new Error("Missing shell");
        const card=document.createElement("div");
        card.className="s3-surface w-full min-w-0 max-w-full overflow-hidden";
        const panel=document.createElement("div");
        panel.className="s3-kpi-scroll s3-focus";
        panel.tabIndex=0;
        const table=document.createElement("table");
        table.className="s3-kpi-table";
        const row=table.insertRow();
        for(let i=0;i<8;i++)row.insertCell().textContent="Column "+i;
        panel.append(table);card.append(panel);main.append(card);
        panel.scrollLeft=panel.scrollWidth;
        const p=panel.getBoundingClientRect(),last=row.cells[7].getBoundingClientRect();
        return {pageFits:document.documentElement.scrollWidth<=innerWidth+1,
          scrolls:panel.scrollLeft>0&&panel.scrollWidth>panel.clientWidth,
          lastReachable:last.right<=p.right+2&&last.left>=p.left-2};
      });
      assert.deepEqual(result,{pageFits:true,scrolls:true,lastReachable:true});
    },{width,height:900});
  }
  if(!navigationOnly) for(const path of protectedRoutes){
    await check("anonymous access denied / "+path,async page=>{
      await visit(page,"/preview-dashboard/"+path+"?mode=operasional");
      await page.waitForURL(u=>u.pathname==="/login",{timeout:20000});
    });
  }
}finally{await browser.close();}
console.log("Preview QA: "+passed+" passed / "+failures.length+" failed");
if(failures.length)process.exitCode=1;
