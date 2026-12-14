import { beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ openAiJson: vi.fn() }));
vi.mock("@/lib/ai-service", () => ({ openAiJson: calls.openAiJson }));
import { answerQuestion } from "@/lib/meeting-ai/openai";

describe("Meeting AI source references", () => {
  beforeEach(() => calls.openAiJson.mockReset());

  it("does not show a source quote absent from authorized context", async () => {
    calls.openAiJson.mockResolvedValue({ status: "completed", output: [{ content: [{ type: "output_text", text: JSON.stringify({ answer: "Tinjau laporan hari Senin.", source_reference: "Direktur menyetujui anggaran" }) }] }] });
    const result = await answerQuestion("Apa tindak lanjut?", "Mario meninjau laporan hari Senin.");
    expect(result.answer).toBe("Tinjau laporan hari Senin.");
  });

  it("shows a quote only when it exists in authorized context", async () => {
    calls.openAiJson.mockResolvedValue({ status: "completed", output: [{ content: [{ type: "output_text", text: JSON.stringify({ answer: "Mario meninjau laporan.", source_reference: "Mario meninjau laporan hari Senin." }) }] }] });
    const result = await answerQuestion("Siapa PIC?", "Mario meninjau laporan hari Senin.");
    expect(result.answer).toContain('Sumber: “Mario meninjau laporan hari Senin.”');
  });
});
