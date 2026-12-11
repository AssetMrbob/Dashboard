import type { Format } from "@/lib/content";

/** Native publication kind wins over calendar metadata for analytics only. */
export function analyticsFormat(format: Format | null | undefined, kind?: "feed" | "reel" | "video"): Format | null {
  if (kind === "reel" || kind === "video") return "reels_video";
  if (kind === "feed" && (!format || format === "reels_video")) return "carousel";
  return format ?? null;
}

/** Nullable display values only. Never treat legacy metric defaults as measured zero. */
export type VideoRetentionSource={watchSeconds?:number|null;skipRate?:number|null};
export type LegacyRetentionSource={sumber?:"api"|"manual";watch_time_seconds?:number|null;retention_rate_3s?:number|null};
function measured(v:number|null|undefined,max=Infinity):number|null {
  if(v==null||!Number.isFinite(Number(v)))return null;
  const n=Number(v);
  return n>=0&&n<=max?n:null;
}
function positiveLegacy(v:number|null|undefined,max=Infinity):number|null {
  const n=measured(v,max);
  return n!==null&&n>0?n:null;
}
export function videoRetention(video:boolean,instagram:boolean,source?:VideoRetentionSource,metric?:LegacyRetentionSource){
  if(!video)return {hookRate:null,watchSeconds:null,skipRate:null};
  // The existing Instagram skip metric represents the first three seconds.
  // Do not assume TikTok skip_rate has the same semantics.
  const skipRate=instagram?measured(source?.skipRate,100):null;
  const synced=metric?.sumber==="api"?metric:undefined;
  const hookRate=skipRate!==null?100-skipRate:positiveLegacy(synced?.retention_rate_3s,100);
  const watchSeconds=measured(source?.watchSeconds)??positiveLegacy(synced?.watch_time_seconds);
  return {hookRate,watchSeconds,skipRate};
}
