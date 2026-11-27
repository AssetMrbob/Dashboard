import { describe, expect, it } from "vitest";
import { legacyDate, legacyRequests, parseCsv } from "@/lib/legacy-request-import";

describe("impor request sheet lama", () => {
  it("membaca brief multi-baris dan tanda kutip", () => {
    expect(parseCsv('a,b\n1,"baris 1\nbaris ""2"""\n')[1]).toEqual(["1", 'baris 1\nbaris "2"']);
  });
  it("menerima tanggal Indonesia dan menolak tanggal tidak sah", () => {
    expect(legacyDate("25 November 2026")).toBe("2026-11-25");
    expect(legacyDate("7 Jan 2026")).toBe("2026-01-07");
    expect(legacyDate("25/11/2026")).toBe("2026-11-25");
    expect(legacyDate("31/02/2026")).toBeNull();
  });
  it("mengambil antrean dan riwayat selesai sesuai status sheet", () => {
    const csv = 'No,Date,Name,CP,Email,Div/Dept,Type,Subject,Priority,Dateline,Detail,Jumlah Product,Reference,PIC,STATUS,Link Result,Keterangan\n1,,,,,HRGA,GRAPHIC,Poster,Urgent,25/11/2026,"Brief, lengkap",1,,,RUNNING,,\n2,,,,,HRGA,GRAPHIC,Video,Normal,25/11/2026,Detail,1,,,DONE,,\n';
    const items = legacyRequests(csv);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ external_id: "1", status: "dikerjakan", requested_deadline: "2026-11-25", brief: "Brief, lengkap" });
    expect(items[1]).toMatchObject({ external_id: "2", status: "selesai" });
  });
  it("mempertahankan tanggal, PIC, dan status asli riwayat", () => {
    const csv = 'No,Date,Name,CP,Email,Div/Dept,Type,Subject,Priority,Dateline,Detail,Jumlah Product,Reference,PIC,STATUS,Link Result,Keterangan\n7,7 Jan 2026,A,,,,GRAPHIC,Flyer,Urgent,25/11/2026,Brief,1,,ALIN,PROSES ACC,https://example.com/hasil,Menunggu ACC\n8,8 Januari 2026,B,,,,GRAPHIC,Video,Urgent,25/11/2026,Brief,1,,AMAR,DONE,https://example.com/video,\n';
    const items = legacyRequests(csv);
    expect(items[0]).toMatchObject({ status: "dikerjakan", legacy_pic_name: "ALIN", created_at: "2026-01-07T00:00:00+07:00", result_url: "https://example.com/hasil" });
    expect(items[0].review_note).toContain("PROSES ACC");
    expect(items[1]).toMatchObject({ status: "selesai", legacy_pic_name: "AMAR" });
  });
});
