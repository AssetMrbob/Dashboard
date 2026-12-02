import {describe,expect,it} from "vitest";
import {classifyTrend,parseTrendFeed} from "./trend-radar-contract";
const now=Date.parse("2026-12-02T12:00:00Z");
const item=(title:string,url="https://news.google.com/rss/articles/test",date="Wed, 02 Dec 2026 09:00:00 GMT")=>"<item><title>"+title+"</title><link>"+url+"</link><pubDate>"+date+"</pubDate></item>";
describe("public trend candidate parser",()=>{
  it("separates content and moments without discarding other topics",()=>{
    expect(classifyTrend("Satpam jadi content creator viral")).toBe("viral");
    expect(classifyTrend("Pendaftaran CPNS")).toBe("moment");
    expect(classifyTrend("Fenomena baru")).toBe("other");
  });
  it("decodes title and deduplicates normalized title",()=>{
    const rows=parseTrendFeed(item("Meme &amp; anime")+item("Meme &amp; anime"),"Google News",now,48);
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe("Meme & anime");
    expect(rows[0].signal).toContain("belum bukti viral");
  });
  it("rejects stale, future, invalid and unsafe links",()=>{
    const xml=item("Lama",undefined,"Sun, 29 Nov 2026 09:00:00 GMT")+item("Masa depan",undefined,"Thu, 03 Dec 2026 09:00:00 GMT")+item("Invalid",undefined,"not a date")+item("Unsafe","javascript:alert(1)")+item("Wrong host","https://news.google.com.evil.test/x");
    expect(parseTrendFeed(xml,"Google News",now,48)).toEqual([]);
  });
  it("uses only safe official fallback for Trends",()=>{
    const rows=parseTrendFeed(item("GTA VI","https://evil.test"),"Google Trends",now,48);
    expect(rows[0].url).toBe("https://trends.google.com/trending?geo=ID");
  });
});
