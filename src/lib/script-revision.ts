import { blocksToText } from "@/lib/block-text";

type Block = {id?:string;children?:unknown[]};
/** Follow stable IDs only. A deleted anchor never gets attached to another paragraph. */
export function findBlockScope(doc:unknown[],id:string):{siblings:unknown[];index:number}|null {
  for(let i=0;i<doc.length;i++){
    const b=doc[i];if(!b||typeof b!=="object")continue;
    const row=b as Block;
    if(row.id===id)return {siblings:doc,index:i};
    if(Array.isArray(row.children)){const found=findBlockScope(row.children,id);if(found)return found;}
  }
  return null;
}
export function revisionBlocks(doc:unknown[],id:string,nextId:string|null|undefined):unknown[]{
  const scope=findBlockScope(doc,id);if(!scope)return [];
  const {siblings,index}=scope;
  if(nextId===undefined)return [siblings[index]];
  if(nextId===null)return siblings.slice(index);
  const end=siblings.findIndex((b,i)=>i>index&&!!b&&typeof b==="object"&&(b as Block).id===nextId);
  return end>index?siblings.slice(index,end):[siblings[index]];
}
export function revisionText(blocks:unknown[]|null|undefined):string|null{
 return blocks==null?null:blocksToText(blocks);
}
export function revisionStage(c:{resolved:boolean;revisionReady?:boolean}):"open"|"review"|"done"{
 return c.resolved?"done":c.revisionReady?"review":"open";
}
export function activeRevisionForViewer(c:{resolved:boolean;revisionReady?:boolean;authorId:string},viewerId:string,isAdmin:boolean):boolean{
 return !c.resolved&&(!c.revisionReady||c.authorId===viewerId||isAdmin);
}
