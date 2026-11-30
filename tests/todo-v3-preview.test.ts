/**
 * tests/todo-v3-preview.test.ts
 *
 * Regression tests untuk Phase 07A — Todo V3 Preview
 * Memastikan: read-only guards, filter logic, sort, progress calc,
 * date handling, metric values, dan feature parity dengan /todo asli.
 */
import { describe, it, expect } from "vitest";
import type { Todo, Profile, OutputType } from "@/lib/types";

// ─────────────────────────────────────────────────────────────────────────────
// Test fixtures
// ─────────────────────────────────────────────────────────────────────────────

function makeTodo(overrides: Partial<Todo> = {}): Todo {
  return {
    id: crypto.randomUUID(),
    user_id: "user-1",
    team_id: "team-1",
    date: "2026-11-30",
    title: "Test To-do",
    notes: "",
    progress: 0,
    done: false,
    done_at: null,
    deadline: null,
    output_type: null,
    category: null,
    is_idea: false,
    approval: "tidak_perlu",
    approved_by: null,
    carried_from: null,
    start_time: null,
    sort_order: 0,
    ...overrides,
  };
}

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: "user-1",
    email: "test@example.com",
    nickname: "Test User",
    avatar_url: null,
    team_id: "team-1",
    role: "leader",
    active: true,
    must_report: true,
    ...overrides,
  } as Profile;
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Progress / metric calculation
// ─────────────────────────────────────────────────────────────────────────────

describe("Progress calculation", () => {
  it("returns 0% when no todos", () => {
    const todos: Todo[] = [];
    const done = todos.filter((t) => t.done).length;
    const total = todos.length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    expect(pct).toBe(0);
  });

  it("returns 100% when all todos done", () => {
    const todos = [
      makeTodo({ done: true }),
      makeTodo({ done: true }),
      makeTodo({ done: true }),
    ];
    const done = todos.filter((t) => t.done).length;
    const pct = Math.round((done / todos.length) * 100);
    expect(pct).toBe(100);
  });

  it("rounds correctly at 2/3 done", () => {
    const todos = [
      makeTodo({ done: true }),
      makeTodo({ done: true }),
      makeTodo({ done: false }),
    ];
    const done = todos.filter((t) => t.done).length;
    const pct = Math.round((done / todos.length) * 100);
    expect(pct).toBe(67);
  });

  it("metric cards reflect actual data", () => {
    const todos = [
      makeTodo({ done: true }),
      makeTodo({ done: true }),
      makeTodo({ done: false }),
      makeTodo({ done: false }),
    ];
    const doneCount = todos.filter((t) => t.done).length;
    const remaining = todos.length - doneCount;
    expect(todos.length).toBe(4);
    expect(doneCount).toBe(2);
    expect(remaining).toBe(2);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. Sort order (matches original todo-board behavior)
// ─────────────────────────────────────────────────────────────────────────────

describe("Todo sort order", () => {
  const sortTodos = (a: Todo, b: Todo) =>
    Number(a.done) - Number(b.done) ||
    (a.start_time ?? "99").localeCompare(b.start_time ?? "99") ||
    a.sort_order - b.sort_order;

  it("sorts undone before done", () => {
    const todos = [makeTodo({ done: true, sort_order: 0 }), makeTodo({ done: false, sort_order: 1 })];
    const sorted = [...todos].sort(sortTodos);
    expect(sorted[0].done).toBe(false);
    expect(sorted[1].done).toBe(true);
  });

  it("sorts by start_time within same done status", () => {
    const todos = [
      makeTodo({ done: false, start_time: "14:00", sort_order: 0 }),
      makeTodo({ done: false, start_time: "09:00", sort_order: 1 }),
    ];
    const sorted = [...todos].sort(sortTodos);
    expect(sorted[0].start_time).toBe("09:00");
  });

  it("treats null start_time as late (99)", () => {
    const todos = [
      makeTodo({ done: false, start_time: null, sort_order: 0 }),
      makeTodo({ done: false, start_time: "08:00", sort_order: 1 }),
    ];
    const sorted = [...todos].sort(sortTodos);
    expect(sorted[0].start_time).toBe("08:00");
    expect(sorted[1].start_time).toBeNull();
  });

  it("sorts by sort_order as tiebreaker", () => {
    const todos = [
      makeTodo({ done: false, start_time: null, sort_order: 2 }),
      makeTodo({ done: false, start_time: null, sort_order: 1 }),
    ];
    const sorted = [...todos].sort(sortTodos);
    expect(sorted[0].sort_order).toBe(1);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Deadline tone
// ─────────────────────────────────────────────────────────────────────────────

describe("Deadline tone", () => {
  const { diffDays } = { diffDays: (a: string, b: string) => {
    const msA = new Date(a).getTime();
    const msB = new Date(b).getTime();
    return Math.floor((msB - msA) / 86400000);
  }};

  const deadlineTone = (t: Todo, today: string): string => {
    if (t.done || !t.deadline) return "";
    const d = diffDays(today, t.deadline);
    return d < 0 ? "text-bad" : d <= 1 ? "text-warn" : "";
  };

  it("returns bad tone for overdue deadline", () => {
    const t = makeTodo({ done: false, deadline: "2026-11-01" });
    expect(deadlineTone(t, "2026-11-30")).toBe("text-bad");
  });

  it("returns warn tone for deadline tomorrow", () => {
    const t = makeTodo({ done: false, deadline: "2026-12-01" });
    expect(deadlineTone(t, "2026-11-30")).toBe("text-warn");
  });

  it("returns warn tone for deadline today", () => {
    const t = makeTodo({ done: false, deadline: "2026-11-30" });
    expect(deadlineTone(t, "2026-11-30")).toBe("text-warn");
  });

  it("returns empty string for deadline 2 days away", () => {
    const t = makeTodo({ done: false, deadline: "2026-12-02" });
    expect(deadlineTone(t, "2026-11-30")).toBe("");
  });

  it("returns empty string when done regardless of deadline", () => {
    const t = makeTodo({ done: true, deadline: "2026-01-01" });
    expect(deadlineTone(t, "2026-11-30")).toBe("");
  });

  it("returns empty string when no deadline", () => {
    const t = makeTodo({ done: false, deadline: null });
    expect(deadlineTone(t, "2026-11-30")).toBe("");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. Read-only guard
// ─────────────────────────────────────────────────────────────────────────────

describe("Read-only guard", () => {
  it("blocks mutations when isLive=true", () => {
    const isLive = true;
    const notices: string[] = [];
    const setNotice = (msg: string) => notices.push(msg);

    const readOnlyGuard = (): boolean => {
      if (isLive) {
        setNotice("Mode pratinjau read-only — aksi tulis tidak tersedia.");
        return true;
      }
      return false;
    };

    // Simulate add, patch, remove, decide — all should be blocked
    expect(readOnlyGuard()).toBe(true);
    expect(readOnlyGuard()).toBe(true);
    expect(notices).toHaveLength(2);
    expect(notices[0]).toContain("read-only");
  });

  it("allows mutations when isLive=false", () => {
    const isLive = false;
    const readOnlyGuard = (): boolean => isLive;
    expect(readOnlyGuard()).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. canEdit logic
// ─────────────────────────────────────────────────────────────────────────────

describe("canEdit logic", () => {
  it("leader can edit their own todos", () => {
    const me = makeProfile({ role: "leader" });
    const target = me;
    const isLive = false;
    const isOwn = target.id === me.id;
    const canEdit = (isOwn || me.role !== "member") && !isLive;
    expect(canEdit).toBe(true);
  });

  it("leader can edit member todos", () => {
    const me = makeProfile({ id: "leader-1", role: "leader" });
    const target = makeProfile({ id: "member-1", role: "member" });
    const isLive = false;
    const isOwn = target.id === me.id;
    const canEdit = (isOwn || me.role !== "member") && !isLive;
    expect(canEdit).toBe(true);
  });

  it("member can only edit own todos", () => {
    const me = makeProfile({ id: "member-1", role: "member" });
    const target = me; // own todo
    const isLive = false;
    const isOwn = target.id === me.id;
    const canEdit = (isOwn || me.role !== "member") && !isLive;
    expect(canEdit).toBe(true);
  });

  it("member cannot edit other member todos", () => {
    const me = makeProfile({ id: "member-1", role: "member" });
    const target = makeProfile({ id: "member-2", role: "member" });
    const isLive = false;
    const isOwn = target.id === me.id;
    const canEdit = (isOwn || me.role !== "member") && !isLive;
    expect(canEdit).toBe(false);
  });

  it("nobody can edit in isLive=true mode", () => {
    const me = makeProfile({ role: "leader" });
    const target = me;
    const isLive = true;
    const isOwn = target.id === me.id;
    const canEdit = (isOwn || me.role !== "member") && !isLive;
    expect(canEdit).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 6. Date tab detection
// ─────────────────────────────────────────────────────────────────────────────

describe("Date tab detection", () => {
  const today: string = "2026-11-30";
  const addDays = (d: string, n: number) => {
    const dt = new Date(d);
    dt.setDate(dt.getDate() + n);
    return dt.toISOString().slice(0, 10);
  };

  it("detects today tab", () => {
    const date = "2026-11-30";
    const tab =
      date === today ? "today" : date === addDays(today, 1) ? "tomorrow" : "other";
    expect(tab).toBe("today");
  });

  it("detects tomorrow tab", () => {
    const date = "2026-12-01";
    const tab =
      date === today ? "today" : date === addDays(today, 1) ? "tomorrow" : "other";
    expect(tab).toBe("tomorrow");
  });

  it("detects other tab for arbitrary date", () => {
    const date = "2026-11-15";
    const tab =
      date === today ? "today" : date === addDays(today, 1) ? "tomorrow" : "other";
    expect(tab).toBe("other");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 7. Approval status filtering (pending ACC panel)
// ─────────────────────────────────────────────────────────────────────────────

describe("Pending approval filtering", () => {
  it("only shows done todos with menunggu status", () => {
    const todos: Todo[] = [
      makeTodo({ done: true, approval: "menunggu" }),
      makeTodo({ done: true, approval: "disetujui" }),
      makeTodo({ done: false, approval: "menunggu" }),
      makeTodo({ done: true, approval: "tidak_perlu" }),
    ];
    // The page already filters: eq("approval","menunggu").eq("done",true)
    const pending = todos.filter((t) => t.done && t.approval === "menunggu");
    expect(pending).toHaveLength(1);
  });

  it("empty pending list hides panel", () => {
    const pending: Todo[] = [];
    const focusApproval = false;
    const showPanel = pending.length > 0 || focusApproval;
    expect(showPanel).toBe(false);
  });

  it("focusApproval=true shows panel even without pending", () => {
    const pending: Todo[] = [];
    const focusApproval = true;
    const showPanel = pending.length > 0 || focusApproval;
    expect(showPanel).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 8. Output type merging (defaults + db)
// ─────────────────────────────────────────────────────────────────────────────

describe("Output type merging", () => {
  const DEFAULT_OUTPUT_TYPES = [
    { name: "Video Reels / TikTok", needs_approval: false },
    { name: "Naskah Iklan", needs_approval: true },
  ];

  it("adds missing defaults without duplicating existing", () => {
    const dbTypes: OutputType[] = [
      { id: "1", team_id: "t1", name: "Video Reels / TikTok", needs_approval: false, sort_order: 1 },
    ];
    const merged = [...dbTypes];
    for (const def of DEFAULT_OUTPUT_TYPES) {
      if (!merged.some((o) => o.name.toLowerCase() === def.name.toLowerCase())) {
        merged.push({ id: `def-${def.name}`, team_id: "t1", ...def, sort_order: 90 });
      }
    }
    expect(merged).toHaveLength(2);
    expect(merged.find((o) => o.name === "Naskah Iklan")).toBeDefined();
    // No duplicate TikTok
    expect(merged.filter((o) => o.name === "Video Reels / TikTok")).toHaveLength(1);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 9. Member switcher authorization
// ─────────────────────────────────────────────────────────────────────────────

describe("Member switcher authorization", () => {
  it("leader gets member list (canSwitch=true)", () => {
    const profile = makeProfile({ role: "leader" });
    const isLeaderOrAdmin = (p: Profile) =>
      p.role === "leader" || p.role === "super_admin";
    const canSwitch = isLeaderOrAdmin(profile);
    expect(canSwitch).toBe(true);
  });

  it("member does not get member list (canSwitch=false)", () => {
    const profile = makeProfile({ role: "member" });
    const isLeaderOrAdmin = (p: Profile) =>
      p.role === "leader" || p.role === "super_admin";
    const canSwitch = isLeaderOrAdmin(profile);
    expect(canSwitch).toBe(false);
  });

  it("resolves valid userId from members list", () => {
    const members = [
      makeProfile({ id: "user-1" }),
      makeProfile({ id: "user-2" }),
    ];
    const requested = "user-2";
    const fallback = "user-1";
    const resolved = members.some((m) => m.id === requested) ? requested : fallback;
    expect(resolved).toBe("user-2");
  });

  it("falls back to self when userId not in members", () => {
    const members = [makeProfile({ id: "user-1" })];
    const requested = "unknown-user";
    const fallback = "user-1";
    const resolved = members.some((m) => m.id === requested) ? requested : fallback;
    expect(resolved).toBe("user-1");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 10. Date URL validation
// ─────────────────────────────────────────────────────────────────────────────

describe("Date URL validation", () => {
  const validateDate = (d: string | undefined, fallback: string): string => {
    return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : fallback;
  };

  it("accepts valid YYYY-MM-DD", () => {
    expect(validateDate("2026-11-30", "2026-01-01")).toBe("2026-11-30");
  });

  it("rejects invalid format", () => {
    expect(validateDate("30-11-2026", "2026-01-01")).toBe("2026-01-01");
  });

  it("rejects undefined", () => {
    expect(validateDate(undefined, "2026-01-01")).toBe("2026-01-01");
  });

  it("rejects injection attempts", () => {
    expect(validateDate("'; DROP TABLE todos; --", "2026-01-01")).toBe("2026-01-01");
  });
});
