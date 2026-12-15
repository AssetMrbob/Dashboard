import {describe,it,expect} from "vitest";
import {previewRoleHome,resolvePreviewNavigation,type PreviewNavigationContext} from "@/lib/preview-navigation";
const ctx:PreviewNavigationContext={role:"super_admin",pathname:"/preview-dashboard/anggota-v3",mode:"operasional",fixture:false,theme:"dark"};
describe("preview integration navigation",()=>{
  it("returns denied live V3 navigation to the role's read-only home",()=>{
    expect(previewRoleHome("member")).toBe("/preview-dashboard/staff-v3?mode=live");
    expect(previewRoleHome("leader")).toBe("/preview-dashboard/leader-v3?mode=live");
    expect(previewRoleHome("super_admin")).toBe("/preview-dashboard/spv-live");
  });
  it("returns actual SPV to actual home",()=>expect(resolvePreviewNavigation("/",ctx)).toBe("/preview-dashboard/spv-live?mode=operasional&tema=gelap"));
  it("keeps fixture home and to-do isolated",()=>{
    const fixture={...ctx,fixture:true};
    expect(resolvePreviewNavigation("/",fixture)).toBe("/preview-dashboard/spv-v3?mode=fixture&tema=gelap");
    expect(resolvePreviewNavigation("/todo",fixture)).toBe("/preview-dashboard/todo-v3-fixture?mode=fixture&tema=gelap");
    expect(resolvePreviewNavigation("/anggota",fixture)).toBeNull();
  });
  it("routes staff reports to daily submission",()=>expect(resolvePreviewNavigation("/laporan",{...ctx,role:"member"})).toBe("/preview-dashboard/reporting-v3?mode=operasional&tema=gelap"));
  it("separates leader team report and personal report",()=>{
    expect(resolvePreviewNavigation("/laporan",{...ctx,role:"leader"})).toContain("/laporan-v3?");
    expect(resolvePreviewNavigation("/laporan-harian",{...ctx,role:"leader"})).toContain("/reporting-v3?");
  });
  it("separates target management from scorecard",()=>{
    expect(resolvePreviewNavigation("/target-kpi",ctx)).toContain("kpi-management-v3?tab=target&mode=operasional");
    expect(resolvePreviewNavigation("/scorecard",ctx)).toContain("kpi-v3?");
    expect(resolvePreviewNavigation("/target-kpi",{...ctx,role:"member"})).toContain("kpi-v3?");
  });
  it("preserves explicit fixture selection and never promotes fixture",()=>{
    expect(resolvePreviewNavigation("/",{...ctx,role:"member",fixture:true,memberId:"m-a"})).toBe("/preview-dashboard/staff-v3?mode=fixture&u=m-a&tema=gelap");
    expect(resolvePreviewNavigation("/laporan",{...ctx,role:"member",fixture:true})).toContain("mode=fixture&role=staff");
  });
  it("keeps default read-only navigation read-only",()=>expect(resolvePreviewNavigation("/qc",{...ctx,mode:null,theme:"light"})).toBe("/preview-dashboard/qc-v3"));
  it("preserves platform, operational mode and explicit light",()=>expect(resolvePreviewNavigation("/performa-clean?platform=tiktok",{...ctx,theme:"light"})).toBe("/preview-dashboard/social-v3?platform=tiktok&mode=operasional&tema=terang"));
  it("rejects unknown routes",()=>expect(resolvePreviewNavigation("/unexpected",ctx)).toBeNull());
});

it("routes Access Management only for live admins",()=>{
 expect(resolvePreviewNavigation("/access-management",ctx)).toBe("/preview-dashboard/access-management-v3?mode=operasional&tema=gelap");
 expect(resolvePreviewNavigation("/access-management",{...ctx,role:"member"})).toBeNull();
 expect(resolvePreviewNavigation("/access-management",{...ctx,role:"leader"})).toBeNull();
 expect(resolvePreviewNavigation("/access-management",{...ctx,fixture:true})).toBeNull();
});
