import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { homedir } from "node:os";
import { mkdir, writeFile, rename } from "node:fs/promises";
const ROOT=dirname(dirname(fileURLToPath(import.meta.url)));
const BASE="https://business-api.tiktok.com/open_api/v1.3/discovery/";
const record=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const id=x=>typeof x==="string"&&/^\d{1,30}$/.test(x)?x:null;
const text=x=>typeof x==="string"?x.slice(0,160):"";
const metric=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0?x:null;
export function publicVideoUrl(value){
  try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&["www.tiktok.com","tiktok.com","vm.tiktok.com","vt.tiktok.com"].includes(u.hostname)?u.href:null;}catch{return null;}
}
export function parseHashtags(response){
  if(response?.code!==0||!Array.isArray(response?.data?.list))throw Error("TikTok hashtag response shape belum terverifikasi.");
  const seen=new Set(),out=[];
  for(const x of response.data.list){
    if(!record(x))continue;
    const hashtagId=id(x.hashtag_id),name=text(x.hashtag_name);
    if(!hashtagId||!name||seen.has(hashtagId))continue;
    seen.add(hashtagId);
    const countries=Array.isArray(x.top_country_list)?x.top_country_list.map(c=>typeof c==="string"?c:c?.country_code).filter(c=>typeof c==="string"):[];
    out.push({hashtagId,name,countries,rank:metric(x.rank),videoCount:metric(x.video_count),viewCount:metric(x.view_count)});
  }
  if(response.data.list.length&&!out.length)throw Error("Hashtag ID/name tidak cocok dengan kontrak v1.3.");
  return out;
}
export function parseVideos(response,hashtags){
  if(response?.code!==0||!Array.isArray(response?.data?.list))throw Error("TikTok video response shape belum terverifikasi.");
  const allowed=new Set(hashtags.map(h=>h.hashtagId)),videos=new Map();
  for(const group of response.data.list){
    const hashtagId=id(group?.hashtag_id);
    if(!allowed.has(hashtagId)||!Array.isArray(group.top_video_list))continue;
    for(const v of group.top_video_list.slice(0,20)){
      const videoId=id(v?.video_id),url=publicVideoUrl(v?.share_url);
      if(!videoId||!url)continue;
      const old=videos.get(videoId);
      if(old){if(!old.hashtagIds.includes(hashtagId))old.hashtagIds.push(hashtagId);continue;}
      videos.set(videoId,{videoId,url,hashtagIds:[hashtagId]});
    }
  }
  return [...videos.values()];
}
export async function probe(env,fetcher=fetch){
  const token=env.TIKTOK_DISCOVERY_ACCESS_TOKEN?.trim(),advertiserId=id(env.TIKTOK_DISCOVERY_ADVERTISER_ID?.trim());
  if(env.MRBOB_TIKTOK_PROBE!=="1"||!token||!advertiserId)throw Error("Aktifkan probe dan isi kredensial TikTok yang valid setelah approval.");
  async function get(path,params){
    const url=new URL(path,BASE);
    url.search=new URLSearchParams({advertiser_id:advertiserId,discovery_type:"HASHTAG",country_code:"ID",date_range:"1DAY",...params}).toString();
    const res=await fetcher(url,{method:"GET",headers:{"Access-Token":token,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(20000)});
    if(!res.ok)throw Error("TikTok HTTP "+res.status+" ("+path+")");
    const data=await res.json();
    if(data?.code!==0)throw Error("TikTok API code "+(Number.isInteger(data?.code)?data.code:"unknown")+" ("+path+")");
    return data;
  }
  const hashtags=parseHashtags(await get("trending_list/",{category_name:"ALL"}));
  // Only use hashtag IDs for which the provider explicitly lists Indonesia.
  const selected=hashtags.filter(h=>h.countries.includes("ID")).slice(0,5);
  const videos=selected.length?parseVideos(await get("video_list/",{hashtag_ids:JSON.stringify(selected.map(h=>h.hashtagId))}),selected):[];
  return {source:"TikTok Discovery v1.3",country:"ID",period:"1DAY",scannedAt:new Date().toISOString(),hashtags:hashtags.slice(0,50),selectedHashtags:selected,videos,warnings:selected.length?[]:["Belum ada hashtag dengan top_country_list ID; video tidak diminta."]};
}
async function main(){
  if(process.argv[2]!=="--probe")throw Error("Jalankan --probe hanya setelah approval dan otorisasi advertiser.");
  createRequire(import.meta.url)("@next/env").loadEnvConfig(ROOT,true);
  const result=await probe(process.env);
  const dir=join(homedir(),".mrbob-dashboard","trend-radar","tiktok-probe");
  await mkdir(dir,{recursive:true,mode:0o700});
  const path=join(dir,"latest.json"),tmp=path+"."+process.pid+".tmp";
  await writeFile(tmp,JSON.stringify(result,null,2),{mode:0o600});await rename(tmp,path);
  console.log("Probe: "+result.hashtags.length+" hashtag, "+result.videos.length+" video unik. Tidak ada panggilan OpenAI.");
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])main().catch(e=>{console.error(e instanceof Error&&/^(TikTok |Aktifkan |Jalankan )/.test(e.message)?e.message:"Probe gagal. Periksa koneksi dan konfigurasi.");process.exitCode=1;});
