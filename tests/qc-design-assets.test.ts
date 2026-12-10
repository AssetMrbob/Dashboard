import {describe,it,expect} from "vitest";
import {DESIGN_MAX_FILES,DESIGN_MAX_BYTES,designBundleId,designMime,matchesDesignSignature,validDesignRefs} from "@/lib/qc-design-assets";
import {tallyDariItems,hitungNilaiRevisi} from "@/lib/qc";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const refs=Array.from({length:5},(_,i)=>({assetId:id(i+1),versionId:id(i+101)}));
describe("QC design assets",()=>{
 it("allows 5 different assets in one submission, not 5 works",()=>{expect(validDesignRefs(refs)).toBe(true);const tally=tallyDariItems([{acc_at:"2026-12-10",jenis:"minor"}]);expect(tally).toEqual({noRevisi:0,minor:1,major:0});expect(hitungNilaiRevisi(tally)).toBe(50);});
 it("rejects empty, duplicated, invalid and over-limit refs",()=>{expect(validDesignRefs([])).toBe(false);expect(validDesignRefs([...refs,refs[0]])).toBe(false);expect(validDesignRefs([{assetId:"bad",versionId:id(1)}])).toBe(false);expect(validDesignRefs(Array.from({length:DESIGN_MAX_FILES+1},(_,i)=>({assetId:id(i),versionId:id(i+100)})))).toBe(false);});
 it("preserves logical IDs on partial replacement",()=>{const revised=refs.map((r,i)=>i===1?{...r,versionId:id(999)}:r);expect(validDesignRefs(revised)).toBe(true);expect(revised.map(r=>r.assetId)).toEqual(refs.map(r=>r.assetId));expect(revised.filter((r,i)=>r.versionId!==refs[i].versionId)).toHaveLength(1);});
 it("validates reserved bundle URL and rejects lookalike hosts",()=>{expect(designBundleId("https://qc-design.invalid/"+id(1))).toBe(id(1));expect(designBundleId("https://qc-design.invalid.example/"+id(1))).toBe(null);expect(designBundleId("https://qc-design.invalid/"+id(1)+"?x=1")).toBe(null);});
 it("recognizes permitted formats and content signatures",()=>{expect(DESIGN_MAX_BYTES).toBe(20971520);expect(designMime("Poster.JPG")).toBe("image/jpeg");expect(designMime("unsafe.svg")).toBe(null);expect(matchesDesignSignature(new Uint8Array([255,216,255]),"image/jpeg")).toBe(true);expect(matchesDesignSignature(new Uint8Array([60,104,116,109,108]),"image/jpeg")).toBe(false);expect(matchesDesignSignature(new Uint8Array([37,80,68,70,45]),"application/pdf")).toBe(true);});
});
