import {describe,it,expect} from "vitest";
import {revisionBlocks,revisionText,revisionStage,activeRevisionForViewer} from "@/lib/script-revision";
const block=(id:string,text:string)=>({id,content:[{type:"text",text}]});
describe("stable script revision anchors",()=>{
 it("includes newly inserted sibling blocks before original next anchor",()=>{const doc=[block("a","After"),block("new","Added"),block("b","Next")];expect(revisionText(revisionBlocks(doc,"a","b"))).toBe("After\n\nAdded");});
 it("does not move a deleted anchor to a different block",()=>{expect(revisionBlocks([block("b","Next")],"a","b")).toEqual([]);});
 it("finds nested blocks and keeps legacy comparison scoped",()=>{const doc=[{id:"parent",children:[block("a","After"),block("b","Next")]}];expect(revisionText(revisionBlocks(doc,"a",undefined))).toBe("After");});
 it("never interprets completed revisions as active",()=>{expect(revisionStage({resolved:true,revisionReady:true})).toBe("done");expect(revisionStage({resolved:false,revisionReady:true})).toBe("review");});
 it("hides submitted corrections from the reviser while keeping them for the reviewer",()=>{const comment={resolved:false,revisionReady:true,authorId:"reviewer"};expect(activeRevisionForViewer(comment,"reviser",false)).toBe(false);expect(activeRevisionForViewer(comment,"reviewer",false)).toBe(true);expect(activeRevisionForViewer({...comment,resolved:true},"reviewer",false)).toBe(false);});
});
