import {describe,it,expect} from "vitest";
import {taskValue,totalTaskProgress,parseTaskNodes,taskLines,changeTask,reorderTask,type TaskNode} from "@/lib/editor-tasks";
const t=(id:string,progress:number,children:TaskNode[]=[]):TaskNode=>({id,title:id,progress,children});
describe("editor task tree",()=>{
 it("averages each level recursively, rounds only final display",()=>{const rows=[t("A",100),t("B",0,[t("B1",100),t("B2",0,[t("B2a",50)])])];expect(taskValue(rows[1])).toBe(75);expect(totalTaskProgress(rows)).toBe(88);});
 it("omits extra progress when there are no tasks",()=>expect(totalTaskProgress([])).toBeNull());
 it("keeps task updates and deletion recursive",()=>{const nodes=[t("a",0,[t("b",0)])];expect(totalTaskProgress(changeTask(nodes,"b",v=>({...v,progress:80})))).toBe(80);expect(changeTask(nodes,"a",()=>null)).toEqual([]);});
 it("parses safe data, bounds progress and preserves text export",()=>{const nodes=parseTaskNodes(JSON.stringify([t("a",999,[t("b",50)])]));expect(nodes[0].progress).toBe(100);expect(taskLines(nodes)).toEqual(["- a (50%)","  - b (50%)"]);expect(parseTaskNodes("bad")).toEqual([]);});
 it("reorders siblings, not parents across levels",()=>{expect(reorderTask([t("a",0),t("b",0)],"b","a").map(x=>x.id)).toEqual(["b","a"]);expect(reorderTask([t("a",0,[t("b",0)]),t("c",0)],"b","c")[0].children[0].id).toBe("b");});
});
