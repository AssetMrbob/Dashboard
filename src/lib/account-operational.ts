import type {Profile,Role} from "@/lib/types";

export function canManageAccounts(operational:boolean,role:Role){return operational&&role==="super_admin";}
export function canToggleAccount(actorId:string,targetId:string){return actorId!==targetId;}
export function validNewPassword(password:string,confirmation:string){return password.length>=8&&password===confirmation;}
export type AccountSnapshot=Pick<Profile,"id"|"full_name"|"nickname"|"job_title"|"email"|"role"|"team_id"|"fills_daily"|"active">;
export function accountFingerprint(p:AccountSnapshot){return JSON.stringify([p.id,p.full_name,p.nickname,p.job_title,p.email,p.role,p.team_id,p.fills_daily,p.active]);}
