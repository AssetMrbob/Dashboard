import {describe,it,expect} from "vitest";
import {bookingLocalWriteAllowed} from "@/lib/booking-local-safety";
describe("local booking database safety",()=>{
 it("allows loopback",()=>{expect(bookingLocalWriteAllowed("development","http://127.0.0.1:54321")).toBe(true);expect(bookingLocalWriteAllowed("development","http://localhost:54321")).toBe(true);});
 it("blocks hosted, malformed and deceptive URL",()=>{for(const url of [undefined,"https://example.supabase.co","http://localhost.evil.example","http://localhost@evil.example","not-url"])expect(bookingLocalWriteAllowed("development",url)).toBe(false);});
 it("does not change production authorization",()=>expect(bookingLocalWriteAllowed("production","https://example.supabase.co")).toBe(true));
});
