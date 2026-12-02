import test from "node:test";
import assert from "node:assert/strict";
import { probe,parseHashtags,parseVideos } from "./tiktok-discovery-probe.mjs";
const hashtags={code:0,data:{list:[{hashtag_id:"1",hashtag_name:"format-a",top_country_list:[{country_code:"ID"}]},{hashtag_id:"2",hashtag_name:"format-b",top_country_list:["ID"]},{hashtag_id:"3",hashtag_name:"other",top_country_list:["US"]}]}};
const video={video_id:"123",share_url:"https://www.tiktok.com/@public/video/123"};
const results={code:0,data:{list:[{hashtag_id:"1",top_video_list:[video,{video_id:"999",share_url:"https://evil.example/video/999"}]},{hashtag_id:"2",top_video_list:[video]},{hashtag_id:"3",top_video_list:[{video_id:"456",share_url:"https://www.tiktok.com/@public/video/456"}]}]}};
test("dedupe same video across hashtags; exclude invalid URLs and unrelated groups",()=>{
  const parsed=parseVideos(results,parseHashtags(hashtags).slice(0,2));assert.deepEqual(parsed,[{videoId:"123",url:video.share_url,hashtagIds:["1","2"]}]);
});
test("only explicitly enabled probe and Indonesian hashtags",async()=>{
  let calls=[];
  const fetcher=async u=>{calls.push(u);return new Response(JSON.stringify(calls.length===1?hashtags:results));};
  const env={MRBOB_TIKTOK_PROBE:"1",TIKTOK_DISCOVERY_ACCESS_TOKEN:"test-only",TIKTOK_DISCOVERY_ADVERTISER_ID:"123"};
  const report=await probe(env,fetcher);
  assert.equal(calls.length,2);assert.equal(calls[0].searchParams.get("country_code"),"ID");assert.equal(calls[0].searchParams.get("date_range"),"1DAY");
  assert.deepEqual(JSON.parse(calls[1].searchParams.get("hashtag_ids")),["1","2"]);assert.equal(report.videos.length,1);
  await assert.rejects(probe({...env,MRBOB_TIKTOK_PROBE:"0"},fetcher));assert.equal(calls.length,2);
});
test("provider error or incompatible shape fails closed",()=>{
  assert.throws(()=>parseHashtags({code:400,data:{list:[]}}));assert.throws(()=>parseHashtags({code:0,data:{items:[]}}));
});
