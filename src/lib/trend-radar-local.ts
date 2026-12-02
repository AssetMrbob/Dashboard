import "server-only";
import { readdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { RadarResult } from "./trend-radar-contract";

const dir=join(homedir(),".mrbob-dashboard","trend-radar","daily-openai");
export function radarLocalEnabled(){return process.env.NODE_ENV==="development"&&!process.env.VERCEL;}
export function radarAiEnabled(){
  const key=process.env.OPENAI_PUBLIC_API_KEY?.trim();
  return radarLocalEnabled()&&process.env.MRBOB_TREND_AI_LOCAL==="1"&&!!key&&key!==process.env.OPENAI_API_KEY?.trim()&&key!==process.env.OPENAI_INTERNAL_API_KEY?.trim();
}
export async function loadRadar():Promise<RadarResult>{
  if(!radarLocalEnabled())return {ok:false,error:"Trend Radar hanya tersedia pada uji lokal."};
  try{
    const names=await readdir(dir);
    const latestStatus=names.filter(n=>/^\d{4}-\d{2}-\d{2}\.status\.json$/.test(n)).sort().at(-1);
    const latest=names.filter(n=>/^\d{4}-\d{2}-\d{2}\.result\.json$/.test(n)).sort().at(-1);
    const status=latestStatus?JSON.parse(await readFile(join(dir,latestStatus),"utf8")):null;
    const note=status?.state==="failed"?"Riset terakhir gagal ("+status.day+"). Tidak ada retry otomatis.":status?.state==="running"?"Percobaan terakhir belum tercatat selesai ("+status.day+").":"";
    if(!latest)return {ok:false,error:note||"Belum ada hasil riset pagi."};
    const report=JSON.parse(await readFile(join(dir,latest),"utf8")) as RadarResult;
    if(!report.ok||!Array.isArray(report.items)||!Array.isArray(report.ideas))return {ok:false,error:"Format hasil riset lokal tidak valid."};
    if(report.methodVersion!==2)return {ok:false,error:"Hasil riset lama belum memenuhi standar tren terbaru. Riset pagi berikutnya akan menggunakan filter baru."};
    const wib=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit"});
    const stale=wib.format(new Date(report.scannedAt))!==wib.format(new Date());
    return {...report,warnings:[...(report.warnings??[]),...(note?[note]:[]),...(stale?["Ini hasil riset terakhir, bukan hasil hari ini. Periksa ulang apakah tren masih berlangsung."]:[])]};
  }catch(e){return {ok:false,error:(e as NodeJS.ErrnoException).code==="ENOENT"?"Belum ada hasil riset pagi.":"Hasil riset lokal belum dapat dibaca."};}
}
