import {describe,it,expect} from "vitest";
import {applyDemoBooking,decodeDemoBookings,type BookingDraft} from "@/lib/booking-demo-v3";
const now="2026-12-03T00:00:00Z";
const id="00000000-0000-4000-8000-000000000001", id2="00000000-0000-4000-8000-000000000002";
const draft:BookingDraft={id:null,expected:null,location:"Studio",purpose:"VO",start:"2026-12-03T09:00:00+07:00",end:"2026-12-03T10:00:00+07:00",units:["sony","saramonic-1"],people:["demo-1"],status:"booked"};
describe("local booking demo",()=>{
 it("starts empty",()=>expect(decodeDemoBookings(null)).toEqual([]));
 it("persists and rejects overlapping Sony",()=>{const r=applyDemoBooking([],draft,id,now);if(!r.ok)throw Error(r.message);const rows=decodeDemoBookings(JSON.stringify(r.rows));expect(rows).toHaveLength(1);expect(applyDemoBooking(rows,{...draft,people:["demo-2"]},id2,now).ok).toBe(false);});
 it("allows second Saramonic unit and adjacent slots",()=>{const r=applyDemoBooking([],draft,id,now);if(!r.ok)throw Error(r.message);expect(applyDemoBooking(r.rows,{...draft,units:["saramonic-2"],people:["demo-2"]},id2,now).ok).toBe(true);expect(applyDemoBooking(r.rows,{...draft,start:"2026-12-03T10:00:00+07:00",end:"2026-12-03T11:00:00+07:00"},id2,now).ok).toBe(true);});
 it("rejects double booked people",()=>{const r=applyDemoBooking([],draft,id,now);if(!r.ok)throw Error(r.message);expect(applyDemoBooking(r.rows,{...draft,units:["canon"]},id2,now).ok).toBe(false);});
 it("releases cancelled slots",()=>{const r=applyDemoBooking([],draft,id,now);if(!r.ok)throw Error(r.message);const cancelled=applyDemoBooking(r.rows,{...draft,id,expected:now,status:"cancelled"},id,now);if(!cancelled.ok)throw Error(cancelled.message);expect(applyDemoBooking(cancelled.rows,draft,id2,now).ok).toBe(true);});
});
