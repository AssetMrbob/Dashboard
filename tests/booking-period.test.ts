import {describe,it,expect} from "vitest";
import {bookingRowsForPeriod,bookingWeekStart,type TakeBooking} from "@/lib/booking-v3";
const make=(day:string,id:string):TakeBooking=>({id,created_by:null,team_id:null,location:"Studio",purpose:id,starts_at:day+"T09:00:00+07:00",ends_at:day+"T10:00:00+07:00",resource_units:[],person_ids:[],status:"booked",updated_at:day+"T00:00:00+07:00"});
describe("booking visible period",()=>{
 const rows=[make("2026-12-04","fri"),make("2026-11-30","mon"),make("2026-12-07","next")];
 it("shows the same week as calendar after refresh, including previous month",()=>{
  const week=bookingWeekStart("2026-12-03");
  expect(week).toBe("2026-11-30");
  expect(bookingRowsForPeriod(rows,"week","2026-12-03",week,"2026-12").map(x=>x.id)).toEqual(["mon","fri"]);
 });
 it("moves week without requiring a calendar card click",()=>expect(bookingRowsForPeriod(rows,"week","2026-12-03","2026-12-07","2026-12").map(x=>x.id)).toEqual(["next"]));
 it("only limits to today when explicitly requested",()=>expect(bookingRowsForPeriod(rows,"today","2026-12-03","2026-11-30","2026-12")).toEqual([]));
 it("keeps the month filter explicit",()=>expect(bookingRowsForPeriod(rows,"month","2026-12-03","2026-11-30","2026-12").map(x=>x.id)).toEqual(["fri","next"]));
});
