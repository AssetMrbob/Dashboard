import {describe,it,expect} from "vitest";
import {annotationVisible} from "@/lib/qc-annotation-visibility";
const mark={x:20,y:30,timestamp:34};
describe("QC video timestamp visibility",()=>{
 it("only displays the exact timestamp second",()=>{
  for(const time of [0,33,33.999,35,35.001,46,177])expect(annotationVisible(mark,true,time)).toBe(false);
  for(const time of [34,34.25,34.999])expect(annotationVisible(mark,true,time)).toBe(true);
 });
 it("hides video marks during unknown playback time, embed or seek",()=>expect(annotationVisible(mark,true,null)).toBe(false));
 it("does not let a legacy untimed video mark persist",()=>expect(annotationVisible({x:20,y:30},true,34)).toBe(false));
 it("supports timestamp zero and ignores invalid timestamps",()=>{
  expect(annotationVisible({...mark,timestamp:0},true,0)).toBe(true);
  expect(annotationVisible({...mark,timestamp:NaN},true,0)).toBe(false);
 });
 it("preserves timeless image annotations and hides footage-only notes",()=>{
  expect(annotationVisible(mark,false,null)).toBe(true);
  expect(annotationVisible({...mark,x:-1},true,34)).toBe(false);
  expect(annotationVisible({...mark,y:-1},false,null)).toBe(false);
 });
});
