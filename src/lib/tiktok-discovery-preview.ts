import "server-only";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
const numericId=z.string().regex(/^\d{1,30}$/);
const url=z.string().url().refine(v=>{const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password&&["www.tiktok.com","tiktok.com","vm.tiktok.com","vt.tiktok.com"].includes(u.hostname)});
const hashtag=z.object({hashtagId:numericId,name:z.string().max(160),countries:z.array(z.string()),rank:z.number().nullable(),videoCount:z.number().nullable(),viewCount:z.number().nullable()});
const snapshot=z.object({source:z.literal("TikTok Discovery v1.3"),country:z.literal("ID"),period:z.literal("1DAY"),scannedAt:z.string().datetime(),hashtags:z.array(hashtag).max(50),selectedHashtags:z.array(hashtag).max(5),videos:z.array(z.object({videoId:numericId,url,hashtagIds:z.array(numericId).max(5)})).max(100),warnings:z.array(z.string())});
export type TikTokSnapshot=z.infer<typeof snapshot>;
export type TikTokPreviewResult={ok:true;snapshot:TikTokSnapshot}|{ok:false;message:string};
export async function loadTikTokPreview():Promise<TikTokPreviewResult>{
  if(process.env.NODE_ENV!=="development"||process.env.VERCEL)return {ok:false,message:"Probe TikTok belum diaktifkan di cloud."};
  try{
    const content=await readFile(join(homedir(),".mrbob-dashboard","trend-radar","tiktok-probe","latest.json"),"utf8");
    const parsed=snapshot.safeParse(JSON.parse(content));
    return parsed.success?{ok:true,snapshot:parsed.data}:{ok:false,message:"Format snapshot belum cocok dengan kontrak probe."};
  }catch(e){return {ok:false,message:(e as NodeJS.ErrnoException).code==="ENOENT"?"Belum ada hasil probe TikTok. Selesaikan approval dan otorisasi terlebih dahulu.":"Snapshot probe tidak dapat dibaca."};}
}
