import {describe,it,expect} from "vitest";
import {accessFeatures,permissionKey,effectiveDraft,draftValue,mergeDraft,toggleDraft} from "@/lib/access-registry";
describe("access matrix draft",()=>{
 const f=accessFeatures.find(f=>f.id==="instagram")!;
 const s={id:"member-test",label:"Test",role:"member" as const,team:"sosmed"};
 it("has unique feature and child keys",()=>{expect(new Set(accessFeatures.map(f=>f.id)).size).toBe(accessFeatures.length);for(const f of accessFeatures)expect(new Set(f.children?.map(c=>c.id)).size).toBe(f.children?.length??0)});
 it("denied parent blocks children",()=>{const d={[permissionKey("member",s.id,"view",f.id)]:false,[permissionKey("member",s.id,"view",f.id,"overview")]:true};expect(draftValue(d,"member",s,"view",f,"overview")).toBe(true);expect(effectiveDraft(d,"member",s,"view",f,"overview")).toBe(false)});
 it("edit requires view",()=>{const d={[permissionKey("member",s.id,"view",f.id)]:false,[permissionKey("member",s.id,"edit",f.id)]:true};expect(effectiveDraft(d,"member",s,"edit",f)).toBe(false)});
});

describe("inherited access matrix",()=>{
 const f=accessFeatures.find(f=>f.id==="leaderboard")!;
 const staff={id:"mario-id",label:"Mario",role:"member" as const,team:"sosmed",teamId:"team-id"};
 const leader={id:"dewi-id",label:"Dewi",role:"leader" as const,team:"sosmed",teamId:"team-id"};
 const role={id:"member",label:"Staff",role:"member" as const};
 const roleKey=permissionKey("role","member","view",f.id);
 const teamKey=permissionKey("division","team-id","view",f.id);
 const memberKey=permissionKey("member",staff.id,"view",f.id);
 it("staff denial is immediately inherited without touching leaders",()=>{
   const changes=toggleDraft({},{},"role",role,"view",f);
   const draft=mergeDraft({},changes);
   expect(draft[roleKey]).toBe(false);
   expect(effectiveDraft(draft,"member",staff,"view",f)).toBe(false);
   expect(effectiveDraft(draft,"member",leader,"view",f)).toBe(true);
 });
 it("uses division default if role and member have no explicit rule",()=>expect(draftValue({[teamKey]:false},"member",staff,"view",f)).toBe(false));
 it("explicit individual override wins, returning to inherited value removes it",()=>{
   const saved={[roleKey]:false,[memberKey]:true};
   expect(effectiveDraft(saved,"member",staff,"view",f)).toBe(true);
   const changes=toggleDraft(saved,{},"member",staff,"view",f);
   expect(changes[memberKey]).toBeNull();
   expect(mergeDraft(saved,changes)[memberKey]).toBeUndefined();
   expect(effectiveDraft(mergeDraft(saved,changes),"member",staff,"view",f)).toBe(false);
 });
 it("restoring the role default restores inherited navigation values",()=>{
   const saved={[roleKey]:false};const changes=toggleDraft(saved,{},"role",role,"view",f);
   expect(changes[roleKey]).toBeNull();
   expect(effectiveDraft(mergeDraft(saved,changes),"member",staff,"view",f)).toBe(true);
 });
 it("protects access management for non-admins even if an old draft grants it",()=>{
   const access=accessFeatures.find(f=>f.id==="access-management")!;
   const d={[permissionKey("member",staff.id,"view",access.id)]:true};
   expect(effectiveDraft(d,"member",staff,"view",access)).toBe(false);
   expect(toggleDraft(d,{},"member",staff,"view",access)).toEqual({});
 });
});
