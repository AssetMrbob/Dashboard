import {describe,expect,it} from "vitest";
import {publicationState,isPublicationTodo,isSmo,type PublicationContent} from "@/lib/smo-publication";
const base:PublicationContent={id:"x",title:"test",platform:"instagram",format:"grafis",publish_at:null,content_status:"scheduled",post_url:null};
describe("SMO publication status",()=>{
 it("scheduled does not imply published or provide a completion URL",()=>expect(publicationState(base)).toEqual({label:"Scheduled",url:null}));
 it("requires actual publication status and platform link for completion",()=>{
 const url="https://www.instagram.com/p/ABC/";
 expect(publicationState({...base,post_url:url})).toEqual({label:"Scheduled",url:null});
 expect(publicationState({...base,content_status:"published",post_url:url})).toEqual({label:"Published",url});
 expect(publicationState({...base,content_status:"published",post_url:"https://example.com"})).toEqual({label:"Published",url:null});
 expect(publicationState({...base,post_url:url},[{content_item_id:"x",platform:"instagram",post_url:url}])).toEqual({label:"Terhubung",url});
 });
 it("accepts full mobile TikTok video links but not unverified short links",()=>{
 const video={...base,platform:"tiktok",content_status:"published"};
 const url="https://m.tiktok.com/@akun/video/123456";
 expect(publicationState({...video,post_url:url})).toEqual({label:"Published",url});
 expect(publicationState({...video,post_url:"https://vt.tiktok.com/example/"})).toEqual({label:"Published",url:null});
 expect(publicationState({...video,post_url:url},[{content_item_id:"x",platform:"tiktok",post_url:"https://www.tiktok.com/@akun/video/123456"}])).toEqual({label:"Terhubung",url});
 });
 it("does not accept a different API post",()=>expect(publicationState({...base,post_url:"https://instagram.com/p/ABC"},[{content_item_id:"x",platform:"instagram",post_url:"https://instagram.com/p/DEF"}]).label).toBe("Scheduled"));
 it("limits controls to SMO video and graphics, not Story or QC",()=>{
 expect(isSmo({job_title:"Social Media Officer"},"sosmed")).toBe(true);
 expect(isSmo({job_title:"Video Editor"},"sosmed")).toBe(false);
 expect(isPublicationTodo({output_type:"Story"})).toBe(false);
 expect(isPublicationTodo({output_type:"Grafis",qc_activity_type:"desain"})).toBe(false);
 });
});