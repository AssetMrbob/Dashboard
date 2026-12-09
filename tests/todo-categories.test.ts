import { describe, expect, it } from "vitest";
import { mergeCategories,categoryOptions } from "@/lib/todo-categories";

describe("kategori to-do per user", () => {
  it("gabung tanpa dobel, abaikan huruf besar & spasi", () => {
    expect(mergeCategories(["Konten", "Desain"], [" konten ", "Rapat Klien"], [null, "", "Desain"])).toEqual(["Konten", "Desain", "Rapat Klien"]);
  });
});

it("retains existing raw keys and hides only explicitly deleted options",()=>{const rows=categoryOptions(["Request","Design"],[{name:"Request",label:"Permintaan",color:"pink",position:0,hidden:false},{name:"Design",label:null,color:"blue",position:1,hidden:true}]);expect(rows[0]).toMatchObject({value:"Request",label:"Permintaan",tone:"pink"});expect(rows.filter(o=>!o.hidden).map(o=>o.value)).toEqual(["Request"]);expect(rows).toHaveLength(2);});
