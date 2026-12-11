import { describe,it,expect } from "vitest";
import { isCurrentValidation,isSystemKpi } from "@/lib/kpi-source-validation";
describe("source revision contract",()=>{
 const i={name:"Pertumbuhan follower IG",source:"otomatis" as const};
 const valid={nilai:5,status:"valid" as const};
 it("marks changed/missing source as not current, but preserves archives",()=>{
  expect(isCurrentValidation(i,"member",valid,{nilai:5,info:""},true)).toBe(true);
  expect(isCurrentValidation(i,"member",valid,{nilai:6,info:""},true)).toBe(false);
  expect(isCurrentValidation(i,"member",valid,undefined,true)).toBe(false);
  expect(isCurrentValidation(i,"member",valid,undefined,false)).toBe(true);
 });
 it("requires system data for automated production but keeps manual lead input",()=>{
  expect(isSystemKpi({name:"Naskah iklan dealdone",source:"otomatis"},"member")).toBe(true);
  expect(isSystemKpi({name:"Lead campaign ≥200",source:"manual"},"member")).toBe(false);
  expect(isSystemKpi({name:"Lead campaign ≥200",source:"manual"},"leader")).toBe(true);
 });
});
