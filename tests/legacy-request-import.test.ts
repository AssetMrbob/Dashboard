import { describe, expect, it } from "vitest";
import { legacyDate, legacyOpenRequests, parseCsv } from "@/lib/legacy-request-import";

describe("impor request sheet lama", () => {
  it("membaca brief multi-baris dan tanda kutip", () => {
    expect(parseCsv('a,b\n1,"baris 1\nbaris ""2"""\n')[1]).toEqual(["1", 'baris 1\nbaris "2"']);
  });
  it("menerima tanggal Indonesia dan menolak tanggal tidak sah", () => {
    expect(legacyDate("25 November 2026")).toBe("2026-11-25");
    expect(legacyDate("25/11/2026")).toBe("2026-11-25");
    expect(legacyDate("31/02/2026")).toBeNull();
  });
  it("mengambil item terbuka tanpa mengubah status sheet menjadi selesai", () => {
    const csv = 'No,Date,Name,CP,Email,Div/Dept,Type,Subject,Priority,Dateline,Detail,Jumlah Product,Reference,PIC,STATUS,Link Result,Keterangan\n1,,,,,HRGA,GRAPHIC,Poster,Urgent,25/11/2026,"Brief, lengkap",1,,,RUNNING,,\n2,,,,,HRGA,GRAPHIC,Video,Normal,25/11/2026,Detail,1,,,DONE,,\n';
    const items = legacyOpenRequests(csv);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ external_id: "1", status: "antrian", requested_deadline: "2026-11-25", brief: "Brief, lengkap" });
  });
});
