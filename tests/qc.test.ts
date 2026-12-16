import { describe, expect, it } from "vitest";
import { embedAtSecond, putaranRevisiSebelumnya, type QcRound, driveEmbedUrl, formatSeconds, parseWaktu, hitungNilaiRevisi, jenisProject, labelNilaiRevisi, tallyDariItems, validUrlHttp } from "@/lib/qc";

describe("nilai revisi (rumus qc-dashboard)", () => {
  it("kosong = null", () => expect(hitungNilaiRevisi({ noRevisi: 0, minor: 0, major: 0 })).toBeNull());
  it("semua no revisi = 100", () => expect(hitungNilaiRevisi({ noRevisi: 4, minor: 0, major: 0 })).toBe(100));
  it("minor 0.5, major 0", () => expect(hitungNilaiRevisi({ noRevisi: 1, minor: 2, major: 1 })).toBe(50));
  it("semua major = 0", () => expect(hitungNilaiRevisi({ noRevisi: 0, minor: 0, major: 3 })).toBe(0));
  it("dibulatkan", () => expect(hitungNilaiRevisi({ noRevisi: 1, minor: 0, major: 2 })).toBe(33));
});

describe("label", () => {
  it("ambang 75 dan 50", () => {
    expect(labelNilaiRevisi(75)).toBe("Sangat Baik");
    expect(labelNilaiRevisi(74)).toBe("Cukup Baik");
    expect(labelNilaiRevisi(50)).toBe("Cukup Baik");
    expect(labelNilaiRevisi(49)).toBe("Perlu Ditingkatkan");
  });
});

describe("jenis project", () => {
  it("tanpa putaran revisi = no_revisi", () => expect(jenisProject([{ decision: "acc", jenis: null }])).toBe("no_revisi"));
  it("minor saja = minor", () =>
    expect(jenisProject([{ decision: "revisi", jenis: "minor" }, { decision: "acc", jenis: null }])).toBe("minor"));
  it("ada satu major = major", () =>
    expect(
      jenisProject([{ decision: "revisi", jenis: "minor" }, { decision: "revisi", jenis: "major" }, { decision: "acc", jenis: null }]),
    ).toBe("major"));
});

describe("tally", () => {
  it("hanya yang ACC leader dihitung, termasuk yang diteruskan ke SPV", () => {
    const acc = "2026-11-24T00:00:00Z";
    const t = tallyDariItems([
      { acc_at: acc, jenis: "no_revisi" },
      { acc_at: acc, jenis: "minor" },
      { acc_at: acc, jenis: "major" }, // sedang di lapis SPV, tetap dihitung dari lapis 1
      { acc_at: null, jenis: null }, // masih revisi / ditolak / menunggu
    ]);
    expect(t).toEqual({ noRevisi: 1, minor: 1, major: 1 });
  });
});

describe("validUrlHttp", () => {
  it("terima https drive", () => expect(validUrlHttp("https://drive.google.com/file/d/abc/view")).toBe(true));
  it("tolak javascript:", () => expect(validUrlHttp("javascript:alert(1)")).toBe(false));
  it("tolak bukan url", () => expect(validUrlHttp("abc")).toBe(false));
});

describe("driveEmbedUrl", () => {
  it("file/d/ID/view -> preview", () =>
    expect(driveEmbedUrl("https://drive.google.com/file/d/1AbCdEfGhIjKlMn/view?usp=sharing")).toBe("https://drive.google.com/file/d/1AbCdEfGhIjKlMn/preview"));
  it("open?id=", () =>
    expect(driveEmbedUrl("https://drive.google.com/open?id=1AbCdEfGhIjKlMn")).toBe("https://drive.google.com/file/d/1AbCdEfGhIjKlMn/preview"));
  it("folder tidak bisa disematkan", () => expect(driveEmbedUrl("https://drive.google.com/drive/folders/1AbCdEfGhIjKlMn")).toBeNull());
  it("host lain ditolak", () => expect(driveEmbedUrl("https://evil.example/file/d/1AbCdEfGhIjKlMn/view")).toBeNull());
  it("host mirip ditolak", () => expect(driveEmbedUrl("https://drive.google.com.evil.io/file/d/1AbCdEfGhIjKlMn/view")).toBeNull());
  it("http ditolak", () => expect(driveEmbedUrl("http://drive.google.com/file/d/1AbCdEfGhIjKlMn/view")).toBeNull());
});

describe("parseWaktu", () => {
  it("mm:ss", () => expect(parseWaktu("1:25")).toBe(85));
  it("00:14", () => expect(parseWaktu("00:14")).toBe(14));
  it("tolak detik > 59", () => expect(parseWaktu("1:75")).toBeNull());
  it("tolak teks", () => expect(parseWaktu("abc")).toBeNull());
  it("round trip", () => expect(parseWaktu(formatSeconds(125))).toBe(125));
});

import { rapikanUrl, urutkanPutaran } from "@/lib/qc";
import { pesanError } from "@/lib/errors";

describe("urutan putaran (lapis Leader sebelum SPV)", () => {
  it("putaran SPV tidak terselip di antara putaran leader", () => {
    const r = [
      { layer: 1 as const, round_no: 1 },
      { layer: 2 as const, round_no: 1 },
      { layer: 1 as const, round_no: 2 },
    ];
    expect(urutkanPutaran(r).map((x) => `${x.layer}.${x.round_no}`)).toEqual(["1.1", "1.2", "2.1"]);
    expect(urutkanPutaran(r).at(-1)).toEqual({ layer: 2, round_no: 1 });
  });
});

describe("rapikanUrl", () => {
  it("spasi di link jadi %20, sesuai aturan database", () => {
    expect(rapikanUrl("https://example.com/file name uji")).toBe("https://example.com/file%20name%20uji");
    expect(rapikanUrl("  https://drive.google.com/file/d/abc/view ")).toBe("https://drive.google.com/file/d/abc/view");
  });
  it('"http:foo" dilengkapi jadi "http://foo/"', () => expect(rapikanUrl("http:foo")).toBe("http://foo/"));
  it("bukan http(s) ditolak", () => {
    expect(rapikanUrl("javascript:alert(1)")).toBeNull();
    expect(rapikanUrl("ftp://a.com")).toBeNull();
    expect(rapikanUrl("bukan link")).toBeNull();
  });
});

describe("pesan error QC", () => {
  it("aturan link putaran dijelaskan", () => {
    expect(pesanError({ code: "23514", message: 'violates check constraint "qc_rounds_file_url_check"' })).toMatch(/Link karya tidak valid/);
  });
  it("putaran terbuka dobel dijelaskan", () => {
    expect(pesanError({ code: "23505", message: 'duplicate key value violates unique constraint "qc_rounds_open_idx"' })).toMatch(/Muat ulang/);
  });
});

describe("kategoriQc (form QC Creative Marketing)", () => {
  it("naskah Sosmed dan Marketing berbeda; desain & video sama untuk kedua tim", async () => {
    const { kategoriQc } = await import("@/lib/qc");
    expect(kategoriQc("naskah", "sosmed")).toEqual(["Hook", "Judul", "Isi", "CTA", "Angle", "Foto", "Durasi"]);
    expect(kategoriQc("naskah", "marketing")).toContain("Subheadline");
    expect(kategoriQc("naskah", "marketing")).toContain("Typo");
    expect(kategoriQc("naskah", null)).toEqual(kategoriQc("naskah", "sosmed"));
    expect(kategoriQc("desain", "marketing")).toEqual(kategoriQc("desain", "sosmed"));
    expect(kategoriQc("video", "marketing")).toEqual(kategoriQc("video", "sosmed"));
    expect(kategoriQc("video", "sosmed")).toContain("Sound");
  });
});

describe("driveEmbedUrl: Synology NAS & Canva", () => {
  it("link share QuickConnect & gofile.me disematkan apa adanya; Canva ke mode embed", async () => {
    const { driveEmbedUrl } = await import("@/lib/qc");
    const nas = "https://mrbobkampunginggris.quickconnect.to/d/s/1ACZ2qB3N8OwcnpzXYAYcNRyhC78PQfS/nSv8eNC09kBUrk3T_F9Hd8gCiESZeMR6-utFAWc94kA0";
    expect(driveEmbedUrl(nas)).toBe(nas);
    expect(driveEmbedUrl("https://192-168-1-53.mrbobkampunginggris.direct.quickconnect.to:5001/d/s/abc/def")).toContain(":5001/d/s/abc/def");
    expect(driveEmbedUrl("https://gofile.me/7U4FU/u85WWWIcH")).toBe("https://gofile.me/7U4FU/u85WWWIcH");
    expect(driveEmbedUrl("https://www.canva.com/design/DAHdG9UfL-A/q0-shZAYL1D5KP0od609vg/edit")).toBe("https://www.canva.com/design/DAHdG9UfL-A/q0-shZAYL1D5KP0od609vg/view?embed");
    expect(driveEmbedUrl("https://mrbobkampunginggris.quickconnect.to/")).toBeNull();
    expect(driveEmbedUrl("http://gofile.me/x")).toBeNull();
  });
});

describe("isCanvaShortLink", () => {
  it("mengenali canva.link dan menolak link lain", async () => {
    const { isCanvaShortLink, driveEmbedUrl } = await import("@/lib/qc");
    expect(isCanvaShortLink("https://canva.link/e9hgps119aj8ezi")).toBe(true);
    expect(isCanvaShortLink("https://canva.link/")).toBe(false);
    expect(isCanvaShortLink("https://www.canva.com/design/A/B/edit")).toBe(false);
    expect(driveEmbedUrl("https://www.canva.com/design/DAHdG9UfL-A/q0-shZAYL1D5KP0od609vg/edit?utm_content=DAHdG9UfL-A&utm_source=sharebutton")).toBe("https://www.canva.com/design/DAHdG9UfL-A/q0-shZAYL1D5KP0od609vg/view?embed");
  });
});

import { qcForCreator } from "@/lib/qc";
it("does not mix creators when calculating individual revision scores",()=>{const rows=[{creator_id:"a",acc_at:"2026-12-09",jenis:"no_revisi" as const},{creator_id:"b",acc_at:"2026-12-09",jenis:"major" as const}];expect(qcForCreator(rows,"a")).toEqual([rows[0]]);expect(qcForCreator(rows,"b")).toEqual([rows[1]]);expect(qcForCreator(rows,"semua")).toHaveLength(2);});

describe("cek hasil revisi putaran sebelumnya", () => {
  const r = (layer: 1 | 2, round_no: number, over: Partial<QcRound> = {}): QcRound => ({ id: `${layer}-${round_no}`, item_id: "i", layer, round_no, file_url: "", note: "", submitted_at: "", decision: "revisi", jenis: "minor", kategori: ["Sound"], keterangan: "", annotations: [], reviewed_at: null, ...over });
  it("memakai putaran tepat sebelumnya di lapis yang sama", () => {
    const rounds = [r(1, 1), r(1, 2), r(1, 3, { decision: null }), r(2, 1, { decision: null })];
    expect(putaranRevisiSebelumnya(rounds, rounds[2])?.id).toBe("1-2");
    expect(putaranRevisiSebelumnya(rounds, rounds[0])).toBeNull();
    expect(putaranRevisiSebelumnya(rounds, rounds[3])).toBeNull();
    expect(putaranRevisiSebelumnya(rounds, null)).toBeNull();
  });
  it("tidak tampil bila putaran sebelumnya tanpa catatan", () => {
    expect(putaranRevisiSebelumnya([r(1, 1, { kategori: [] })], { layer: 1, round_no: 2 })).toBeNull();
  });
  it("hanya sematan YouTube yang bisa mulai di detik catatan", () => {
    expect(embedAtSecond("https://www.youtube.com/embed/abc", 14.6)).toBe("https://www.youtube.com/embed/abc?start=14&autoplay=1");
    expect(embedAtSecond("https://drive.google.com/file/d/x/preview", 14)).toBe("https://drive.google.com/file/d/x/preview");
    expect(embedAtSecond("https://www.youtube.com/embed/abc", undefined)).toBe("https://www.youtube.com/embed/abc");
  });
});
