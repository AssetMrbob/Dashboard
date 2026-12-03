import {describe,it,expect} from "vitest";
import {notificationV3Href,notificationCategory} from "@/lib/notifications-v3";
const id="12345678-1234-1234-1234-123456789abc";
describe("collaboration notification navigation",()=>{
 it("routes script comments to the exact document",()=>expect(notificationV3Href(`/naskah/${id}`,"member","dark")).toBe(`/preview-dashboard/scripts-v3/${id}?tema=gelap`));
 it("routes ad script comments to the separate workspace",()=>expect(notificationV3Href(`/naskah/ads/${id}`,"leader","light")).toBe(`/preview-dashboard/scripts-v3/ads/${id}`));
 it("routes team issues to the correct reporting area",()=>{expect(notificationV3Href("/laporan?scope=team","leader","light")).toBe("/preview-dashboard/laporan-v3");expect(notificationV3Href("/laporan?scope=team","member","light")).toBe("/preview-dashboard/reporting-v3");});
 it("keeps issue and comment notification categories meaningful",()=>{expect(notificationCategory({kind:"team_issue",link:"/laporan?scope=team"})).toBe("Laporan");expect(notificationCategory({kind:"konten",link:`/naskah/ads/${id}`})).toBe("Konten");});
 it("rejects external paths",()=>expect(notificationV3Href(`//evil.example/naskah/ads/${id}`,"member","light")).toBeNull());
});
