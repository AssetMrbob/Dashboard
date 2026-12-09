import {describe,it,expect} from "vitest";
import {canOperateContent,canEditOperationalScript,validContentPlatform,validateContentLinks} from "@/lib/content-operational";
describe("content operational guards",()=>{
  it("blocks fixture/default and non-Sosmed operations",()=>{
    expect(canOperateContent(true,false,"sosmed","member")).toBe(true);
    expect(canOperateContent(true,false,undefined,"super_admin")).toBe(true);
    expect(canOperateContent(true,true,"sosmed","leader")).toBe(false);
    expect(canOperateContent(false,false,"sosmed","leader")).toBe(false);
    expect(canOperateContent(true,false,"marketing","leader")).toBe(false);
    expect(canOperateContent(true,false,"marketing","member","youtube")).toBe(true);
    expect(canOperateContent(true,false,"marketing","member","instagram")).toBe(false);
    expect(canOperateContent(true,true,"marketing","member","youtube")).toBe(false);
  });
  it("limits editing to authorized actual script rows",()=>{
    const me={id:"u",role:"member" as const,team_id:"s"};
    const item={id:"actual",created_by:"u",pic_id:null,team_id:"s"};
    expect(canEditOperationalScript(me,item)).toBe(true);
    expect(canEditOperationalScript(me,{...item,id:"local:test"})).toBe(false);
    expect(canEditOperationalScript(me,{...item,id:"fixture-test"})).toBe(false);
    expect(canEditOperationalScript(me,{...item,created_by:"other"})).toBe(true); // semua anggota Sosmed boleh edit, sesuai RLS
    expect(canEditOperationalScript({...me,role:"leader"},{...item,created_by:"other",team_id:"x"})).toBe(true);
  });
  it("rejects unsupported ad platform and accepts actual platforms",()=>{
    expect(validContentPlatform("iklan")).toBe(false);
    expect(validContentPlatform("instagram")).toBe(true);
    expect(validContentPlatform("ig_story")).toBe(true);
  });
  it("requires real post URL for published and rejects unsafe links",()=>{
    expect(validateContentLinks("instagram","published","","","")).toBeTruthy();
    expect(validateContentLinks("instagram","published","https://www.instagram.com/reel/example/","","")).toBeNull();
    expect(validateContentLinks("instagram",null,"","javascript:alert(1)","")).toBeTruthy();
    expect(validateContentLinks("tiktok",null,"","","Bahan produksi")).toBeNull();
  });
});

describe("Buat naskah langsung ke editor", () => {
  it("jenis awal mengikuti filter kategori; tim non-Sosmed selalu iklan", async () => {
    const { jenisAwal } = await import("@/lib/naskah-jenis");
    expect(jenisAwal("semua", true)).toBe("instagram");
    expect(jenisAwal("request", true)).toBe("instagram");
    expect(jenisAwal("tiktok", true)).toBe("tiktok");
    expect(jenisAwal("youtube", true)).toBe("youtube");
    expect(jenisAwal("iklan", true)).toBe("iklan");
    expect(jenisAwal("tiktok", false)).toBe("iklan");
    expect(jenisAwal("semua", false)).toBe("iklan");
    expect(jenisAwal("youtube", false)).toBe("youtube");
  });
  it("YouTube ditangani tim Marketing; konten Sosmed hanya Sosmed", async () => {
    const { bolehBuatNaskah } = await import("@/lib/naskah-jenis");
    expect(bolehBuatNaskah("youtube", "member", "marketing")).toBe(true);
    expect(bolehBuatNaskah("youtube", "leader", "marketing")).toBe(true);
    expect(bolehBuatNaskah("youtube", "member", "sosmed")).toBe(false);
    expect(bolehBuatNaskah("youtube", "super_admin", undefined)).toBe(true);
    expect(bolehBuatNaskah("instagram", "member", "marketing")).toBe(false);
    expect(bolehBuatNaskah("tiktok", "member", "sosmed")).toBe(true);
    expect(bolehBuatNaskah("iklan", "member", "marketing")).toBe(true);
    expect(bolehBuatNaskah("iklan", "member", "sosmed")).toBe(true);
    expect(bolehBuatNaskah("iklan", "member", undefined)).toBe(false);
  });
});
