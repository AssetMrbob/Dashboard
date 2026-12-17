export type Version={document_version:string|null;comment_revision:number|null;qc_version:string|null;qc_comment_revision:number|null};
export const pageVersionChanged=(a:Version,b:Version)=>a.document_version!==b.document_version||a.comment_revision!==b.comment_revision||a.qc_version!==b.qc_version||a.qc_comment_revision!==b.qc_comment_revision;
export const shouldShowUpdate=(baseline:Version|null,current:Version|null,failed:boolean)=>!failed&&!!baseline&&!!current?.document_version&&pageVersionChanged(baseline,current);
export const canCheckPage=(enabled:boolean,id:string|null,visible:boolean,stale:boolean,adopt:boolean)=>Boolean(enabled&&id&&visible&&(adopt||!stale));
export const canRefresh=(dirty:boolean,copied:boolean)=>!dirty||copied;
export const nextCheckDelay=()=>52000+Math.floor(Math.random()*16000);
