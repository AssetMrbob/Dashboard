import { afterEach, describe, expect, it } from "vitest";
import { selectedMeetingAiProvider } from "@/lib/meeting-ai/provider";

const original=process.env.MEETING_AI_PROVIDER;
afterEach(()=>{if(original===undefined)delete process.env.MEETING_AI_PROVIDER;else process.env.MEETING_AI_PROVIDER=original});

describe("Meeting AI provider capabilities",()=>{
  it("exposes only the configured OpenAI capabilities",()=>{
    process.env.MEETING_AI_PROVIDER="openai";
    const provider=selectedMeetingAiProvider();
    expect(provider.id).toBe("openai");
    expect(provider.transcription.transcribe).toBeTypeOf("function");
    expect(provider.textAnalysis.analyze).toBeTypeOf("function");
    expect(provider.structuredGeneration.suggestProject).toBeTypeOf("function");
    expect(provider.embeddings).toBeUndefined();
  });
  it("rejects an unapproved alternate provider",()=>{
    process.env.MEETING_AI_PROVIDER="gemini";
    expect(()=>selectedMeetingAiProvider()).toThrow("belum diotorisasi");
  });
});
