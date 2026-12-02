import { describe, expect, it } from "vitest";
import { resolveInternalInsightKey } from "./insight-credentials";

describe("insight credential separation",()=>{
  it("preserves legacy internal setup",()=>expect(resolveInternalInsightKey({OPENAI_API_KEY:" internal "})).toBe("internal"));
  it("prefers explicit internal key",()=>expect(resolveInternalInsightKey({OPENAI_INTERNAL_API_KEY:"internal",OPENAI_API_KEY:"legacy",OPENAI_PUBLIC_API_KEY:"public"})).toBe("internal"));
  it("never falls back to public key",()=>expect(resolveInternalInsightKey({OPENAI_PUBLIC_API_KEY:"public"})).toBeNull());
  it("rejects identical credentials",()=>{
    expect(resolveInternalInsightKey({OPENAI_INTERNAL_API_KEY:"same",OPENAI_PUBLIC_API_KEY:" same "})).toBeNull();
    expect(resolveInternalInsightKey({OPENAI_API_KEY:"same",OPENAI_PUBLIC_API_KEY:"same"})).toBeNull();
  });
  it("rejects missing or blank configuration",()=>expect(resolveInternalInsightKey({OPENAI_INTERNAL_API_KEY:" "})).toBeNull());
});
