import { describe, expect, it } from "vitest";
import { disciplineLabel, disciplineTone } from "@/lib/dashboard";

describe("disciplineTone / disciplineLabel", () => {
  it.each([
    [100, "good", "Sempurna"],
    [120, "good", "Sempurna"],
    [99, "info", "Baik"],
    [80, "info", "Baik"],
    [79, "warn", "Perlu dijaga"],
    [60, "warn", "Perlu dijaga"],
    [59, "bad", "Kurang"],
    [0, "bad", "Kurang"],
  ])("%i%% → %s / %s", (p, tone, label) => {
    expect(disciplineTone(p)).toBe(tone);
    expect(disciplineLabel(p)).toBe(label);
  });
});
