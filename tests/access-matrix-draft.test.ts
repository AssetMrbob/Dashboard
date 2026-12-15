import {describe,it,expect} from "vitest";
import {accessFeatures,permissionKey,effectiveDraft,draftValue} from "@/lib/access-registry";
describe("access matrix draft",()=>{
 const f=accessFeatures.find(f=>f.id==="instagram")!;
 const s={id:"member-test",label:"Test",role:"member" as const,team:"sosmed"};
 it("has unique feature and child keys",()=>{expect(new Set(accessFeatures.map(f=>f.id)).size).toBe(accessFeatures.length);for(const f of accessFeatures)expect(new Set(f.children?.map(c=>c.id)).size).toBe(f.children?.length??0)});
 it("denied parent blocks children",()=>{const d={[permissionKey("member",s.id,"view",f.id)]:false,[permissionKey("member",s.id,"view",f.id,"overview")]:true};expect(draftValue(d,"member",s,"view",f,"overview")).toBe(true);expect(effectiveDraft(d,"member",s,"view",f,"overview")).toBe(false)});
 it("edit requires view",()=>{const d={[permissionKey("member",s.id,"view",f.id)]:false,[permissionKey("member",s.id,"edit",f.id)]:true};expect(effectiveDraft(d,"member",s,"edit",f)).toBe(false)});
});
