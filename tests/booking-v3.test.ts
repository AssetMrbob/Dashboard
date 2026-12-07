import {describe,it,expect} from "vitest";
import {BOOKING_UNITS,overlap,findBookingConflicts,canManageBooking,type TakeBooking} from "@/lib/booking-v3";
const row:TakeBooking={id:"1",created_by:"a",team_id:"sosmed",location:"Studio",purpose:"VO",starts_at:"2027-01-01T08:00:00+07:00",ends_at:"2027-01-01T09:00:00+07:00",resource_units:["sony","saramonic-1"],person_ids:["a"],status:"booked",updated_at:""};
describe("shared booking",()=>{
 it("has eight physical units (incl. iPhone 13 Sosmed) and two independent Saramonic units",()=>{expect(BOOKING_UNITS).toHaveLength(8);expect(BOOKING_UNITS.filter(x=>x.id.startsWith("saramonic"))).toHaveLength(2);});
 it("allows end-to-start adjacency",()=>expect(overlap(row.starts_at,row.ends_at,"2027-01-01T09:00:00+07:00","2027-01-01T10:00:00+07:00")).toBe(false));
 it("detects overlapping resource and person",()=>expect(findBookingConflicts([row],"2027-01-01T08:30:00+07:00","2027-01-01T09:30:00+07:00",["sony"],["a"])).toHaveLength(2));
 it("allows other mic unit",()=>expect(findBookingConflicts([row],row.starts_at,row.ends_at,["saramonic-2"],["b"])).toHaveLength(0));
 it("ignores cancelled and own booking edits",()=>{expect(findBookingConflicts([{...row,status:"cancelled"}],row.starts_at,row.ends_at,["sony"],["a"])).toHaveLength(0);expect(findBookingConflicts([row],row.starts_at,row.ends_at,["sony"],["a"],row.id)).toHaveLength(0);});
 it("rejects staff edits to another account and leader cross-team",()=>{expect(canManageBooking(row,{id:"b",role:"member",team_id:"sosmed"})).toBe(false);expect(canManageBooking(row,{id:"l",role:"leader",team_id:"marketing"})).toBe(false);expect(canManageBooking(row,{id:"l",role:"leader",team_id:"sosmed"})).toBe(true);});
});
