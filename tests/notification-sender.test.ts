import { describe, expect, it } from "vitest";
import { extraBody, qcActorId, qcJudul, senderMessage } from "@/lib/notification-sender";

const qc = { title: "Vlog Pare", type: "naskah", creator_id: "cindy", target_leader_id: "dewi" };
const n = (kind: string, title: string, body = "") => ({ id: "1", kind, title, body });

describe("pengirim notifikasi", () => {
  it("mengambil judul karya dari judul notifikasi", () => {
    expect(qcJudul("Pengajuan QC: Vlog Pare")).toBe("Vlog Pare");
    expect(qcJudul("Revisi ke-1: Vlog Pare")).toBe("Vlog Pare");
  });
  it("pengaju untuk pengajuan, penilai untuk revisi, SPV untuk lapis SPV", () => {
    expect(qcActorId(n("qc_submission", "Pengajuan QC: Vlog Pare"), qc, "bayu")).toBe("cindy");
    expect(qcActorId(n("qc_revisi", "Revisi ke-1: Vlog Pare"), qc, "bayu")).toBe("dewi");
    expect(qcActorId(n("qc_acc", "ACC SPV: Vlog Pare"), qc, "bayu")).toBe("bayu");
    expect(qcActorId(n("pengingat_laporan", "Laporan harian belum dikirim"), undefined, "bayu")).toBeNull();
  });
  it("kalimat ala WhatsApp dan isi tidak mengulang nama", () => {
    expect(senderMessage(n("qc_submission", "Pengajuan QC: Vlog Pare"), "naskah")).toBe("meminta QC naskah “Vlog Pare”");
    expect(senderMessage(n("pengingat_laporan", "x"), null)).toBeNull();
    expect(extraBody("Cindy mengajukan karya untuk dinilai.", { id: "c", name: "Cindy", avatar: null })).toBe("");
    expect(extraBody("Revisi Minor: Hook.", { id: "d", name: "Dewi", avatar: null })).toBe("Revisi Minor: Hook.");
  });
});
