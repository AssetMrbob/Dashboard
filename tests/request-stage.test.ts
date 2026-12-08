import { describe, expect, it } from "vitest";
import { requestStage } from "@/lib/requests";

describe("requestStage", () => {
  it("menggabungkan status lama ke 5 tahap", () => {
    expect(requestStage({ status: "antrian", review_status: "menunggu" })).toBe("waiting");
    expect(requestStage({ status: "antrian", review_status: "perlu_info" })).toBe("waiting");
    expect(requestStage({ status: "dijadwalkan", review_status: "disetujui" })).toBe("waiting");
    expect(requestStage({ status: "dikerjakan", review_status: "disetujui" })).toBe("progress");
    expect(requestStage({ status: "revisi", review_status: "disetujui" })).toBe("revision");
    expect(requestStage({ status: "selesai", review_status: "disetujui" })).toBe("dealdone");
    expect(requestStage({ status: "dikerjakan", review_status: "ditolak" })).toBe("canceled");
  });
});
