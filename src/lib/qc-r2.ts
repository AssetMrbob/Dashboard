import "server-only";
import { AwsClient } from "aws4fetch";

/** Penyimpanan sementara video QC di Cloudflare R2 (bucket privat, akses lewat link bertanda tangan). */
function config() {
  const account = process.env.R2_ACCOUNT_ID?.trim();
  const bucket = process.env.R2_BUCKET?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  if (!account || !bucket || !accessKeyId || !secretAccessKey) return null;
  return { account, bucket, accessKeyId, secretAccessKey };
}

export function r2Configured(): boolean {
  return config() !== null;
}

function objectUrl(c: NonNullable<ReturnType<typeof config>>, key: string): URL {
  return new URL(`https://${c.account}.r2.cloudflarestorage.com/${c.bucket}/${key.split("/").map(encodeURIComponent).join("/")}`);
}

async function presign(method: "GET" | "PUT", key: string, expires: number, contentType?: string): Promise<string | null> {
  const c = config();
  if (!c) return null;
  const aws = new AwsClient({ accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey, service: "s3", region: "auto" });
  const url = objectUrl(c, key);
  url.searchParams.set("X-Amz-Expires", String(expires));
  const headers = contentType ? { "Content-Type": contentType } : undefined;
  const signed = await aws.sign(new Request(url, { method, headers }), { aws: { signQuery: true } });
  return signed.url;
}

/** Link unggah (PUT) berlaku 1 jam; Content-Type ikut ditandatangani. */
export const presignUpload = (key: string, contentType: string) => presign("PUT", key, 3600, contentType);
/** Link putar (GET) berlaku 6 jam; mendukung Range sehingga video bisa di-seek. */
export const presignPlayback = (key: string) => presign("GET", key, 6 * 3600);

/** Hapus video dari R2. Gagal diam-diam (aturan lifecycle bucket jadi pengaman). */
export async function deleteVideo(key: string): Promise<boolean> {
  const c = config();
  if (!c) return false;
  const aws = new AwsClient({ accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey, service: "s3", region: "auto" });
  try {
    const res = await aws.fetch(objectUrl(c, key), { method: "DELETE" });
    return res.ok || res.status === 404;
  } catch {
    return false;
  }
}

/** Server-side immutable design copy. The browser only receives a PUT URL for the staging key. */
export async function readDesignStaging(key:string,expectedSize:number,expectedMime:string):Promise<Uint8Array|null>{
 // Use the same query-signing path as browser video upload. One GET captures a
 // single object snapshot; the independently signed final PUT cannot be replayed by the browser.
 const url=await presign("GET",key,120);
 if(!url)throw Error("design_read_not_configured");
 const response=await fetch(url,{method:"GET",cache:"no-store",signal:AbortSignal.timeout(20000)});
 if(!response.ok){
  console.warn("[qc-design] staging GET failed",response.status);
  throw Error("design_staging_read_failed");
 }
 const length=response.headers.get("content-length");
 const type=response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
 if((length!==null&&Number(length)!==expectedSize)||type!==expectedMime){
  await response.body?.cancel();return null;
 }
 // Enforce size while streaming, even when an upstream omits Content-Length.
 const reader=response.body?.getReader();if(!reader)return null;
 const bytes=new Uint8Array(expectedSize);let offset=0;
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;
   if(offset+value.byteLength>expectedSize){await reader.cancel();return null;}
   bytes.set(value,offset);offset+=value.byteLength;
  }
 }finally{reader.releaseLock();}
 return offset===expectedSize?bytes:null;
}
export async function writeDesignObject(key:string,bytes:Uint8Array,mime:string):Promise<boolean>{
 const url=await presign("PUT",key,120,mime);if(!url)return false;
 const response=await fetch(url,{method:"PUT",headers:{"Content-Type":mime},body:Uint8Array.from(bytes).buffer,cache:"no-store",signal:AbortSignal.timeout(20000)});
 if(!response.ok)console.warn("[qc-design] final PUT failed",response.status);
 await response.body?.cancel();
 return response.ok;
}
export const presignDesignRead=(key:string)=>presign("GET",key,900);
