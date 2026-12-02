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

// Fixture SPV harus tetap terisolasi dari data pengguna login.
import { reportingFixture } from "../src/app/preview-dashboard/reporting-v3/fixtures";

describe("preview SPV", () => {
  it("menyediakan Staff dan Leader dengan role serta PIC contoh", () => {
    const staff = reportingFixture("staff");
    const leader = reportingFixture("leader");
    expect(staff.me.role).toBe("member");
    expect(staff.picOptions).toHaveLength(0);
    expect(leader.me.role).toBe("leader");
    expect(leader.picOptions.length).toBeGreaterThan(0);
    expect(staff.fixture).toBe(true);
    expect(leader.fixture).toBe(true);
    expect(staff.todayTodos.every((todo) => todo.user_id === staff.me.id)).toBe(true);
  });
});
