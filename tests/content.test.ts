import { describe, expect, it } from "vitest";
import { stage, TEMPLATES, PLATFORM_LABEL } from "@/lib/content";

const base = { script_status: "draft", content_status: null, production_status: null } as const;

describe("stage", () => {
  it("default Draft", () => {
    expect(stage(base).label).toBe("Draft");
  });
  it("status naskah", () => {
    expect(stage({ ...base, script_status: "revisi" }).label).toBe("Revisi naskah");
    expect(stage({ ...base, script_status: "naskah_acc" }).label).toBe("Naskah ACC");
  });
  it("produksi mengalahkan status naskah", () => {
    expect(stage({ ...base, script_status: "naskah_acc", production_status: "editing" }).label).toBe("Editing");
  });
  it("status konten paling menentukan, takedown paling atas", () => {
    expect(stage({ ...base, production_status: "drive", content_status: "konten_acc" }).label).toBe("Konten ACC");
    expect(stage({ ...base, content_status: "scheduled" }).label).toBe("Scheduled");
    expect(stage({ ...base, content_status: "published" }).label).toBe("Published");
    expect(stage({ ...base, content_status: "takedown" }).label).toBe("Takedown");
  });
  it("selalu mengembalikan kelas warna", () => {
    expect(stage(base).cls).toMatch(/\S/);
  });
});

describe("TEMPLATES", () => {
  it("kunci unik, platform valid, dan berisi blok", () => {
    const keys = TEMPLATES.map((t) => t.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const t of TEMPLATES) {
      expect(PLATFORM_LABEL[t.platform]).toBeTruthy();
      expect(t.blocks.length).toBeGreaterThan(0);
    }
  });
});

import {calendarStatusChips} from "@/components/spv3/content-chips";
describe("calendar status chips",()=>{
 it("does not repeat the script stage after ACC or revision",()=>{
  expect(calendarStatusChips({script_status:"naskah_acc",content_status:null,production_status:null}).map(c=>c.label)).toEqual(["Naskah ACC"]);
  expect(calendarStatusChips({script_status:"revisi",content_status:null,production_status:null}).map(c=>c.label)).toEqual(["Naskah Revisi"]);
 });
 it("preserves distinct production and publication stages",()=>{
  expect(calendarStatusChips({script_status:"naskah_acc",content_status:null,production_status:"editing"}).map(c=>c.label)).toEqual(["Naskah ACC","Editing"]);
  expect(calendarStatusChips({script_status:"naskah_acc",content_status:"published",production_status:null}).map(c=>c.label)).toEqual(["Naskah ACC","Published"]);
  expect(calendarStatusChips({script_status:"draft",content_status:null,production_status:null}).map(c=>c.label)).toEqual(["Naskah"]);
 });
});
