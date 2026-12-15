import {permissionKey,type DraftPermissions,type AccessScope} from "@/lib/access-registry";
export type LeaderboardConfig={rules:Record<string,boolean>;revision:number};
const scopes=new Set(["role","division","member"]);
export function leaderboardRuleKey(key:string):string|null{
 try{const v:unknown=JSON.parse(key);if(!Array.isArray(v)||v.length!==5)return null;
 const [scope,id,mode,feature,child]=v;
 if(!scopes.has(scope)||typeof id!=="string"||mode!=="view"||feature!=="leaderboard"||child!=="")return null;
 if(scope==="role"&&!["leader","member"].includes(id))return null;
 if(scope!=="role"&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return null;
 return scope+":"+id;
 }catch{return null;}
}
export function toLeaderboardRules(draft:DraftPermissions){const rules:Record<string,boolean>={};for(const [k,v] of Object.entries(draft)){const key=leaderboardRuleKey(k);if(key)rules[key]=v;}return rules;}
export function withoutLeaderboardRules(draft:DraftPermissions){return Object.fromEntries(Object.entries(draft).filter(([k])=>!leaderboardRuleKey(k)));}
export function fromLeaderboardRules(rules:Record<string,boolean>):DraftPermissions{
 const result:DraftPermissions={};for(const [k,v] of Object.entries(rules)){const [scope,id]=k.split(":");if(!scopes.has(scope)||!id||typeof v!=="boolean")continue;const key=permissionKey(scope as AccessScope,id,"view","leaderboard");if(leaderboardRuleKey(key))result[key]=v;}return result;
}
