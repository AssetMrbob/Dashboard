import {describe,it,expect} from "vitest";
import {canOperateRequest,canOperateQc,canReviewQcItem} from "@/lib/request-qc-operational";
const leader={id:"leader",role:"leader" as const,team_id:"marketing"};
const item={layer:1 as const,creator_id:"staff",target_leader_id:"leader",team_id:"marketing"};
describe("Request and QC operational guards",()=>{
  it("prevents public, unauthorized and default request writes",()=>{
    expect(canOperateRequest(true,false,true,true)).toBe(true);
    expect(canOperateRequest(true,true,true,true)).toBe(false);
    expect(canOperateRequest(true,false,false,true)).toBe(false);
    expect(canOperateRequest(true,false,true,false)).toBe(false);
    expect(canOperateRequest(false,false,true,true)).toBe(false);
  });
  it("blocks fixture and failed-load QC writes",()=>{
    expect(canOperateQc(true,false,false)).toBe(true);
    expect(canOperateQc(true,true,false)).toBe(false);
    expect(canOperateQc(false,false,false)).toBe(false);
    expect(canOperateQc(true,false,true)).toBe(false);
  });
  it("restricts leader review to assigned or own-team work",()=>{
    expect(canReviewQcItem(leader,item)).toBe(true);
    expect(canReviewQcItem(leader,{...item,target_leader_id:"other"})).toBe(true);
    expect(canReviewQcItem(leader,{...item,team_id:"sosmed",target_leader_id:"other"})).toBe(false);
    expect(canReviewQcItem(leader,{...item,creator_id:leader.id})).toBe(false);
  });
  it("reserves layer two for SPV and denies staff reviews",()=>{
    expect(canReviewQcItem(leader,{...item,layer:2})).toBe(false);
    expect(canReviewQcItem({...leader,role:"member"},item)).toBe(false);
    expect(canReviewQcItem({...leader,role:"super_admin"},{...item,layer:2})).toBe(true);
  });
});
