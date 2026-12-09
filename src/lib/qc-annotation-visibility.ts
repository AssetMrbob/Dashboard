import type { QcAnnotation } from "@/lib/qc";

type Positioned = Pick<QcAnnotation,"x"|"y"|"timestamp">;

/** A video mark belongs to one displayed second, not to selection state.
 * An embedded player without a readable playback clock must fail closed.
 * Image annotations remain independent of time.
 */
export function annotationVisible(a:Positioned,isVideo:boolean,seconds:number|null):boolean {
  if(a.x<0||a.y<0)return false;
  if(!isVideo)return true;
  return seconds!==null&&Number.isFinite(seconds)&&seconds>=0
    &&typeof a.timestamp==="number"&&Number.isFinite(a.timestamp)&&a.timestamp>=0
    &&Math.floor(seconds)===Math.floor(a.timestamp);
}
