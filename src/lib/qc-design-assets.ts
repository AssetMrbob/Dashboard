export const DESIGN_MAX_FILES = 20;
export const DESIGN_MAX_BYTES = 20 * 1024 * 1024;
export const DESIGN_MIME: Record<string,string> = {jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",pdf:"application/pdf"};
export const DESIGN_ACCEPT = ".jpg,.jpeg,.png,.webp,.pdf";
export const DESIGN_BUNDLE_ORIGIN = "https://qc-design.invalid";
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type DesignRef = {assetId:string;versionId:string};
export type DesignAsset = DesignRef & {name:string;mime:string;size:number;created_at:string;available:boolean};
export type DesignVersion = {id:string;owner_id:string;name:string;mime:string;size:number;status:"pending"|"ready"|"deleting"|"deleted";object_key:string|null;created_at:string};
export function designMime(name:string){const ext=name.toLowerCase().split(".").pop()??"";return Object.prototype.hasOwnProperty.call(DESIGN_MIME,ext)?DESIGN_MIME[ext]:null;}
export function designBundleId(raw:string|null|undefined):string|null{
 try{const u=new URL(raw??"");const id=u.pathname.slice(1);return u.origin===DESIGN_BUNDLE_ORIGIN&&uuidPattern.test(id)&&!u.search&&!u.hash?id:null;}catch{return null;}
}
export function validDesignRefs(value:unknown):value is DesignRef[]{
 if(!Array.isArray(value)||value.length<1||value.length>DESIGN_MAX_FILES)return false;
 const a=new Set<string>(),v=new Set<string>();
 for(const x of value){if(!x||typeof x.assetId!=="string"||typeof x.versionId!=="string"||!uuidPattern.test(x.assetId)||!uuidPattern.test(x.versionId)||a.has(x.assetId)||v.has(x.versionId))return false;a.add(x.assetId);v.add(x.versionId);}
 return true;
}
export function matchesDesignSignature(bytes:Uint8Array,mime:string){
 const match=(offset:number,values:number[])=>values.every((v,i)=>bytes[offset+i]===v);
 if(mime==="image/jpeg")return match(0,[255,216,255]);
 if(mime==="image/png")return match(0,[137,80,78,71,13,10,26,10]);
 if(mime==="image/webp")return match(0,[82,73,70,70])&&match(8,[87,69,66,80]);
 if(mime==="application/pdf")return match(0,[37,80,68,70,45]);
 return false;
}
