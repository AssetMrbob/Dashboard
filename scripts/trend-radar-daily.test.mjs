import test from "node:test";
import assert from "node:assert/strict";
import { dayWib, selectPublicKey, parseResearch } from "./trend-radar-daily.mjs";
const now=new Date("2026-12-02T00:00:00Z");
const url="https://example.com/article";
const item={title:"Viral format",kind:"viral",url,sourceDate:"2026-12-01",signal:"Laporan publik; perlu review",idea:"Adaptasi edukasi",hook:"Hook contoh",format:"Reels",pic:"Content Creator",editing:"Cut singkat"};
const response=(items,sources=[{url}])=>({status:"completed",output:[{type:"web_search_call",action:{sources}},{type:"message",content:[{type:"output_text",text:JSON.stringify({items})}]}]});
test("WIB rollover",()=>assert.equal(dayWib(new Date("2026-12-01T17:00:00Z")),"2026-12-02"));
test("explicit distinct public key only",()=>{
  assert.equal(selectPublicKey({MRBOB_TREND_AI_LOCAL:"1",OPENAI_API_KEY:"internal"}),null);
  assert.equal(selectPublicKey({MRBOB_TREND_AI_LOCAL:"1",OPENAI_PUBLIC_API_KEY:"same",OPENAI_INTERNAL_API_KEY:"same"}),null);
  assert.equal(selectPublicKey({OPENAI_PUBLIC_API_KEY:"public"}),null);
  assert.equal(selectPublicKey({MRBOB_TREND_AI_LOCAL:"1",OPENAI_PUBLIC_API_KEY:"public",OPENAI_API_KEY:"internal"}),"public");
});
test("accept cited current result, dedupe and reject uncited links",()=>{
  const r=parseResearch(response([item,item,{...item,title:"Other",url:"https://example.com/uncited"}]),now);
  assert.equal(r.items.length,1);assert.equal(r.ideas.length,1);assert.equal(r.searchCalls,1);
});
test("reject stale and future source dates",()=>assert.equal(parseResearch(response([{...item,sourceDate:"2026-11-20"},{...item,sourceDate:"2026-12-03"}]),now).items.length,0));
test("reject incomplete or ungrounded response",()=>{
  assert.throws(()=>parseResearch({status:"incomplete"},now));
  assert.throws(()=>parseResearch({status:"completed",output:[]},now));
});
