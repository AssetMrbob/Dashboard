import { describe, it, expect } from "vitest";
import { pushNotificationCopy } from "@/lib/push-notification-copy";
describe("two-block device notification copy",()=>{
 it("uses a short title and the true reviewer when provided",()=>{
  expect(pushNotificationCopy({kind:"qc_revisi",title:"Revisi ke-1: Konten A".replace("Konten ",""),body:"Private notes",actor:"Dewi"})).toEqual({title:"Revisi Konten",body:"Konten A-mu direvisi oleh Dewi. Cek revisi kontenmu."});
 });
 it("does not invent a reviewer",()=>expect(pushNotificationCopy({kind:"qc_revisi",title:"Revisi: A",body:"notes"}).body).toBe("Konten A-mu direvisi. Cek revisi kontenmu."));
 it("keeps lock screen details private when disabled",()=>expect(pushNotificationCopy({kind:"qc_revisi",title:"Revisi: Confidential",body:"Internal",actor:"Dewi"},false)).toEqual({title:"Revisi Konten",body:"Kontenmu membutuhkan revisi. Cek revisinya."}));
 it("does not duplicate app name in the title",()=>expect(pushNotificationCopy({kind:"booking",title:"Jadwal take baru",body:"Studio"}).title).toBe("Jadwal Take"));
});
