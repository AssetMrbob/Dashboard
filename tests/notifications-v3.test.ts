import {describe,it,expect} from "vitest";
import {notificationCategory,notificationV3Href} from "@/lib/notifications-v3";
describe("V3 notification links",()=>{
  it("classifies QC before generic categories",()=>expect(notificationCategory({kind:"qc_submission",link:"/qc"})).toBe("QC"));
  it("routes approval to V3",()=>expect(notificationV3Href("/todo?approval=1","leader","dark")).toBe("/preview-dashboard/todo-v3?approval=1&tema=gelap"));
  it("routes reminders to the personal report form",()=>expect(notificationV3Href("/laporan","leader","light")).toBe("/preview-dashboard/reporting-v3"));
  it("preserves only the request identifier",()=>expect(notificationV3Href("/request?r=12345678-1234-1234-1234-123456789abc&evil=1","super_admin","light")).toBe("/preview-dashboard/request-v3?r=12345678-1234-1234-1234-123456789abc"));
  it("rejects external or unknown destinations",()=>{for(const url of ["https://evil.example","//evil.example","/\\evil.example","javascript:alert(1)","/admin"])expect(notificationV3Href(url,"member","light")).toBeNull();});
  it("routes QC without relying on legacy pages",()=>expect(notificationV3Href("/qc","member","light")).toBe("/preview-dashboard/qc-v3"));
});

describe("context links",()=>{const id="12345678-1234-1234-1234-123456789abc";it("keeps the exact QC, task and project identity",()=>{expect(notificationV3Href("/qc?item="+id,"leader","light")).toBe("/preview-dashboard/qc-v3?item="+id);expect(notificationV3Href("/preview-dashboard/project-v3?p="+id,"leader","dark")).toBe("/preview-dashboard/project-v3?p="+id+"&tema=gelap");expect(notificationV3Href("/todo?task="+id+"&d=2026-12-09","member","light")).toBe("/preview-dashboard/todo-v3?task="+id+"&d=2026-12-09");});it("opens the content itself",()=>expect(notificationV3Href("/kalender/"+id,"member","light")).toBe("/preview-dashboard/scripts-v3/"+id));it("drops untrusted context parameters",()=>expect(notificationV3Href("/qc?item=https://evil.example","leader","light")).toBe("/preview-dashboard/qc-v3"));});
