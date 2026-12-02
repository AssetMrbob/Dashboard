import type {Profile} from "@/lib/types";
import type {QcItem} from "@/lib/qc";

export function canOperateRequest(operational:boolean,publicView:boolean,canManage:boolean,hasAccount:boolean){
  return operational&&!publicView&&canManage&&hasAccount;
}
export function canOperateQc(operational:boolean,fixture:boolean,loadError:boolean){
  return operational&&!fixture&&!loadError;
}
export function canReviewQcItem(me:Pick<Profile,"id"|"role"|"team_id">,item:Pick<QcItem,"layer"|"creator_id"|"target_leader_id"|"team_id">){
  if(me.role==="super_admin")return true;
  return item.layer===1&&me.role==="leader"&&item.creator_id!==me.id&&(item.target_leader_id===me.id||Boolean(me.team_id&&item.team_id===me.team_id));
}
