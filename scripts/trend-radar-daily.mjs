import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const MAX_TOOLS=5;
const LABEL="id.mrbob.trend-radar";
const dayParts=(date=new Date())=>Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",hourCycle:"h23"}).formatToParts(date).map(p=>[p.type,p.value]));
export function dayWib(date=new Date()){const p=dayParts(date);return p.year+"-"+p.month+"-"+p.day;}
export function selectPublicKey(env){
  const key=env.OPENAI_PUBLIC_API_KEY?.trim();
  return env.MRBOB_TREND_AI_LOCAL==="1"&&key&&key!==env.OPENAI_API_KEY?.trim()&&key!==env.OPENAI_INTERNAL_API_KEY?.trim()?key:null;
}
function safeUrl(raw){
  try{const u=new URL(raw);return u.protocol==="https:"&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
function tidy(s,max){return typeof s==="string"?s.trim().slice(0,max):"";}
export function parseResearch(response,now=new Date()){
  if(response.status!=="completed")throw Error("Respons belum selesai");
  const sources=new Map();
  const texts=[];
  const searchCalls=(response.output??[]).filter(o=>o.type==="web_search_call");
  if(!searchCalls.length||searchCalls.length>MAX_TOOLS)throw Error("Bukti pencarian tidak valid");
  for(const o of response.output??[]){
    if(o.type==="web_search_call")for(const s of o.action?.sources??[]){const url=safeUrl(s.url);if(url)sources.set(url,s.title??"");}
    if(o.type==="message")for(const c of o.content??[]){if(c.type!=="output_text")continue;texts.push(c.text??"");for(const s of c.annotations??[]){if(s.type==="url_citation"){const url=safeUrl(s.url);if(url)sources.set(url,s.title??"");}}}
  }
  const text=texts.join("").trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"");
  const data=JSON.parse(text);
  if(!Array.isArray(data.items))throw Error("Format riset tidak valid");
  const items=[],ideas=[],seen=new Set();
  function freshDate(value){
    const date=tidy(value,10);
    if(typeof value!=="string"||value!==date||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
    const published=Date.parse(date+"T00:00:00+07:00");
    // Date-only evidence: today or the previous two calendar days WIB.
    const today=Date.parse(dayWib(now)+"T00:00:00+07:00");
    return Number.isFinite(published)&&dayWib(new Date(published))===date&&published<=today&&today-published<=2*86400000?published:null;
  }
  function host(url){return new URL(url).hostname.replace(/^www\./,"").replace(/^m\./,"").toLowerCase();}
  function isPost(url){
    const u=new URL(url),h=host(url);
    return (h==="tiktok.com"&&/^\/@[^/]+\/(?:video|photo)\/\d+\/?$/.test(u.pathname))||
      (h==="instagram.com"&&/^\/(?:p|reel|reels)\/[^/]+\/?$/.test(u.pathname))||
      ((h==="x.com"||h==="twitter.com")&&/^\/[^/]+\/status\/\d+\/?$/.test(u.pathname))||
      (h==="youtube.com"&&(/^\/shorts\/[^/]+\/?$/.test(u.pathname)||u.pathname==="/watch"&&!!u.searchParams.get("v")))||
      (h==="youtu.be"&&u.pathname.length>1);
  }
  function canonical(url){const u=new URL(url);u.hash="";const h=host(url);if(!(h==="youtube.com"&&u.pathname==="/watch"))u.search="";return h+u.pathname.replace(/\/$/,"")+u.search;}
  function distinct(a,b){return canonical(a)!==canonical(b)&&(host(a)!==host(b)||(isPost(a)&&isPost(b)));}
  for(const x of data.items.slice(0,10)){
    const title=tidy(x?.title,120),kind=x?.kind,context=tidy(x?.context,300),signal=tidy(x?.signal,300);
    const idea=tidy(x?.idea,300),hook=tidy(x?.hook,160),format=tidy(x?.format,60),pic=tidy(x?.pic,80),editing=tidy(x?.editing,250);
    if(!title||!["viral","moment","other"].includes(kind)||!context||!signal||!idea||!hook||!format||!pic||!editing||!Array.isArray(x.evidence))continue;
    if(x.currentlyTrending!==true||x.brandSafe!==true)continue;
    if(kind==="viral"&&x.evidenceType!=="repeated_format")continue;
    if(kind==="moment"&&x.evidenceType!=="public_discussion")continue;
    if(kind==="other"&&x.evidenceType!=="breakout_phenomenon")continue;
    const evidence=[];
    for(const entry of x.evidence.slice(0,5)){
      const url=safeUrl(entry?.url),published=freshDate(entry?.sourceDate),detail=tidy(entry?.detail,240);
      if(!url||!sources.has(url)||published===null||!detail||evidence.some(e=>canonical(e.url)===canonical(url)))continue;
      evidence.push({url,publishedAt:new Date(published).toISOString(),detail});
    }
    if(!evidence.some((a,i)=>evidence.slice(i+1).some(b=>distinct(a.url,b.url))))continue;
    const id=title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
    if(!id||seen.has(id))continue;seen.add(id);
    evidence.sort((a,b)=>Number(isPost(b.url))-Number(isPost(a.url))||b.publishedAt.localeCompare(a.publishedAt));
    const publishedAt=evidence.map(e=>e.publishedAt).sort().at(-1);
    items.push({id,title,source:"OpenAI Web Search",url:evidence[0].url,publishedAt,kind,context,signal,evidence});
    ideas.push({id,idea,hook,format,pic,editing});
  }
  return {ok:true,methodVersion:2,items,ideas,scannedAt:now.toISOString(),warnings:[],aiStatus:"OpenAI Web Search · tinjau bukti",searchCalls:searchCalls.length};
}
// The previous provider is intentionally retired. This file remains for historical tests.
async function main(){
  const arg=process.argv[2];
  if(arg==="--scheduled")return;
  if(arg==="--uninstall"){
    if(process.platform!=="darwin")throw Error("Mac scheduler only.");
    const result=spawnSync("launchctl",["bootout","gui/"+process.getuid()+"/"+LABEL],{stdio:"ignore"});
    const {unlink}=await import("node:fs/promises");
    await unlink(join(homedir(),"Library","LaunchAgents",LABEL+".plist")).catch(e=>{if(e.code!=="ENOENT")throw e;});
    console.log(result.status===0?"Scheduler Web Search dihentikan.":"Plist lama dibersihkan; periksa launchctl jika masih aktif.");
    return;
  }
  console.log("Web Search Trend Radar dinonaktifkan. Gunakan TikTok Discovery setelah aplikasi disetujui.");
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])main().catch(e=>{console.error(e instanceof Error?e.message:"Konfigurasi gagal.");process.exitCode=1;});
