import test from "node:test";
import assert from "node:assert/strict";
import { dayWib, selectPublicKey, parseResearch } from "./trend-radar-daily.mjs";
const now=new Date("2026-12-02T00:00:00Z");
const url="https://example.com/article",second="https://example.org/article";
const evidence=[{url,sourceDate:"2026-12-01",detail:"Contoh format dari kreator A"},{url:second,sourceDate:"2026-12-02",detail:"Contoh format dari kreator B"}];
const item={title:"Format reaksi pertandingan",kind:"viral",evidenceType:"repeated_format",currentlyTrending:true,brandSafe:true,context:"Kreator membuat parodi reaksi setelah pertandingan.",signal:"Dua kreator memublikasikan format serupa.",evidence,idea:"Adaptasi edukasi",hook:"Hook contoh",format:"Reels",pic:"Content Creator",editing:"Cut singkat"};
const response=(items,sources=[{url},{url:second}])=>({status:"completed",output:[{type:"web_search_call",action:{sources}},{type:"message",content:[{type:"output_text",text:JSON.stringify({items})}]}]});
test("WIB rollover",()=>assert.equal(dayWib(new Date("2026-12-01T17:00:00Z")),"2026-12-02"));
test("explicit distinct public key only",()=>{
  assert.equal(selectPublicKey({MRBOB_TREND_AI_LOCAL:"1",OPENAI_API_KEY:"internal"}),null);
  assert.equal(selectPublicKey({MRBOB_TREND_AI_LOCAL:"1",OPENAI_PUBLIC_API_KEY:"same",OPENAI_INTERNAL_API_KEY:"same"}),null);
  assert.equal(selectPublicKey({OPENAI_PUBLIC_API_KEY:"public"}),null);
  assert.equal(selectPublicKey({MRBOB_TREND_AI_LOCAL:"1",OPENAI_PUBLIC_API_KEY:"public",OPENAI_API_KEY:"internal"}),"public");
});
test("accept two grounded recent references, dedupe and preserve context",()=>{
  const r=parseResearch(response([item,item]),now);
  assert.equal(r.methodVersion,2);assert.equal(r.items.length,1);assert.equal(r.ideas.length,1);assert.equal(r.items[0].context,item.context);assert.equal(r.items[0].evidence.length,2);assert.equal(r.searchCalls,1);
});
test("reject single, uncited, stale, future and duplicated evidence",()=>{
  const cases=[[evidence[0]],[evidence[0],{...evidence[1],url:"https://example.net/uncited"}],[evidence[0],{...evidence[1],sourceDate:"2026-11-20"}],[evidence[0],{...evidence[1],sourceDate:"2026-12-03"}],[evidence[0],{...evidence[0],url:url+"?utm_source=a"}]];
  for(const refs of cases)assert.equal(parseResearch(response([{...item,evidence:refs}],[{url},{url:second},{url:url+"?utm_source=a"}]),now).items.length,0);
});
test("reject generic categories, missing context, unsafe or unconfirmed candidates",()=>{
  const cases=[{...item,evidenceType:"public_discussion"},{...item,context:""},{...item,currentlyTrending:false},{...item,brandSafe:false}];
  for(const candidate of cases)assert.equal(parseResearch(response([candidate]),now).items.length,0);
});
test("accept two different posts on the same social platform",()=>{
  const a="https://www.tiktok.com/@creator1/video/123",b="https://www.tiktok.com/@creator2/video/456";
  const refs=[{...evidence[0],url:a},{...evidence[1],url:b}];
  assert.equal(parseResearch(response([{...item,evidence:refs}],[{url:a},{url:b}]),now).items.length,1);
});
test("empty daily result is valid, not filled with evergreen ideas",()=>{
  const r=parseResearch(response([]),now);assert.equal(r.ok,true);assert.deepEqual(r.items,[]);assert.deepEqual(r.warnings,[]);
});
test("reject incomplete or ungrounded response",()=>{
  assert.throws(()=>parseResearch({status:"incomplete"},now));
  assert.throws(()=>parseResearch({status:"completed",output:[]},now));
});
