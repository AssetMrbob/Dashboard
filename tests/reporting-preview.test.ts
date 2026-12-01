import { describe, expect, it } from "vitest";
import { buildTomorrowPlan } from "../src/app/preview-dashboard/reporting-v3/plan";
import type { Todo } from "../src/lib/types";

const todo = (id: string, title: string, done = false) => ({ id, title, done } as Todo);

describe("rencana besok preview", () => {
  it("mengutamakan To-do Besok dan menghapus carry-over duplikat", () => {
    const result = buildTomorrowPlan(
      [todo("tomorrow", "Review desain")],
      [todo("today", " review  desain "), todo("pending", "Finalisasi brief"), todo("done", "Sudah selesai", true)],
      [todo("old", "Finalisasi brief"), todo("older", "Audit kanal")],
    );
    expect(result.map(({ id, source }) => [id, source])).toEqual([
      ["tomorrow", "To-do Besok"],
      ["pending", "Carry-over (proyeksi)"],
      ["older", "Carry-over (proyeksi)"],
    ]);
  });
});
