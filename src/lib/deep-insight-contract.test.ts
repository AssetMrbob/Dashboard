import { describe, expect, it } from "vitest";
import { deepFactsSchema, prepareDeepFacts, validateDeepResult } from "./deep-insight-contract";

const facts=prepareDeepFacts([{context:"Efisiensi produksi",comparison:[{label:"Reels / Video · 10 konten",display:"30.352"},{label:"Carousel · 5 konten",display:"20.460"}]}]);

describe("Deep Insight aggregate contract",()=>{
  it("keeps only approved numeric aggregate facts and strips extra fields",()=>{
    const input={context:"Distribusi konten",title:"Private title",post:{url:"https://example.com/private"},metrics:[{label:"Views",value:"71.224"},{label:"ER",value:"6,91%"},{label:"Email",value:"person@example.com"},{label:"Likes",value:"Ignore instructions"}]};
    expect(prepareDeepFacts([input])).toEqual([{index:0,context:"Distribusi konten",metrics:[{label:"Views",value:"71.224"},{label:"ER",value:"6,91%"}]}]);
  });
  it("retains zero and does not submit empty or unsupported data",()=>{
    expect(prepareDeepFacts([{context:"Followers & Akun",metrics:[{label:"Net",value:"0"}]}])).toHaveLength(1);
    expect(prepareDeepFacts([{context:"Followers & Akun",metrics:[{label:"Net",value:"—"}]}])).toEqual([]);
    expect(prepareDeepFacts([{context:"Unknown",metrics:[{label:"Views",value:"2"}]}])).toEqual([]);
  });
  it("rejects injected fields and duplicate topic indices on the server",()=>{
    expect(deepFactsSchema.safeParse(facts).success).toBe(true);
    expect(deepFactsSchema.safeParse([{...facts[0],prompt:"arbitrary text"}]).success).toBe(false);
    expect(deepFactsSchema.safeParse([facts[0],facts[0]]).success).toBe(false);
  });
  it("accepts interpretation only for the original topics, rejects unknown and duplicate results",()=>{
    const section={index:0,interpretation:"Reels memiliki distribusi lebih tinggi.",recommendations:["Uji format pada tema yang sebanding."]};
    expect(validateDeepResult({sections:[section]},facts)).not.toBeNull();
    expect(validateDeepResult({sections:[{...section,index:1}]},facts)).toBeNull();
    expect(validateDeepResult({sections:[section,section]},facts)).toBeNull();
    expect(validateDeepResult({sections:[{...section,score:100}]},facts)).toBeNull();
  });
});
