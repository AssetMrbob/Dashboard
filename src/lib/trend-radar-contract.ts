export type TrendKind="viral"|"moment"|"other";
export type TrendSource="Google Trends"|"Google News"|"OpenAI Web Search";
export type TrendEvidence={url:string;publishedAt:string;detail:string};
export type TrendCandidate={id:string;title:string;source:TrendSource;url:string;publishedAt:string;kind:TrendKind;signal:string;context?:string;evidence?:TrendEvidence[]};
export type TrendIdea={id:string;idea:string;hook:string;format:string;pic:string;editing:string};
export type RadarResult={ok:true;items:TrendCandidate[];scannedAt:string;warnings:string[];ideas:TrendIdea[];aiStatus:string;searchCalls?:number;methodVersion?:number}|{ok:false;error:string};

export function classifyTrend(title:string):TrendKind{
  if(/\b(cpns|pppk|asn|utbk|snbt|snbp|lpdp|whv|beasiswa|pendaftaran|rekrutmen|libur(?:an)? sekolah|ramadan|ramadhan|lebaran|natal|tahun baru|pengumuman|seleksi|wisuda)\b/i.test(title))return "moment";
  if(/\b(viral|tren|trend|meme|challenge|konten|kreator|creator|satpam|anime|naruto|gta|game|gaming|film|editing|vfx|reels|tiktok|instagram|pov)\b/i.test(title))return "viral";
  return "other";
}
export function xmlText(value:string){
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/&(?:amp|lt|gt|quot|apos|#39|#x[\da-f]+|#\d+);/gi,e=>{
    const table:Record<string,string>={"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&apos;":"'","&#39;":"'"};
    if(table[e])return table[e];
    const n=e.startsWith("&#x")?parseInt(e.slice(3,-1),16):parseInt(e.slice(2,-1),10);
    return Number.isInteger(n)&&n>0&&n<=0x10ffff?String.fromCodePoint(n):"";
  }).trim();
}
function tag(xml:string,name:string){return xmlText(new RegExp("<"+name+"(?:\\s[^>]*)?>([\\s\\S]*?)</"+name+">","i").exec(xml)?.[1]??"");}
function safeSourceUrl(raw:string,source:TrendSource){
  try{const u=new URL(raw);if(u.protocol!=="https:"||u.username||u.password)return null;
    const host=u.hostname.toLowerCase();
    return (source==="Google Trends"?(host==="trends.google.com"||host==="trends.google.co.id"):host==="news.google.com")?u.href:null;
  }catch{return null;}
}
export function parseTrendFeed(xml:string,source:TrendSource,now:number,maxAgeHours:number):TrendCandidate[]{
  const results:TrendCandidate[]=[];
  const seen=new Set<string>();
  for(const match of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)){
    const item=match[1],title=tag(item,"title").replace(/\s+/g," ").slice(0,220);
    const published=Date.parse(tag(item,"pubDate"));
    if(!title||!Number.isFinite(published)||published>now+300000||now-published>maxAgeHours*3600000)continue;
    const rawUrl=tag(item,"link");
    const url=safeSourceUrl(rawUrl,source)??(source==="Google Trends"?"https://trends.google.com/trending?geo=ID":null);
    if(!url)continue;
    const id=source+":"+title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
    if(seen.has(id))continue;
    seen.add(id);
    const traffic=tag(item,"ht:approx_traffic");
    results.push({id,title,source,url,publishedAt:new Date(published).toISOString(),kind:classifyTrend(title),signal:source==="Google Trends"?(traffic&&/^[\d.,+KMBkmb ]{1,24}$/.test(traffic)?traffic+" pencarian (feed)":"Lonjakan pencarian"):"Liputan terbaru · belum bukti viral"});
    if(results.length>=40)break;
  }
  return results;
}
