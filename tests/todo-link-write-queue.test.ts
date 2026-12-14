import { describe, expect, it } from "vitest";
import { createTodoLinkWriteQueue } from "@/lib/todo-link-write-queue";

describe("To-do link completion ordering", () => {
  it("waits for link save before allowing completion", async () => {
    const queue = createTodoLinkWriteQueue();
    let finish!: (ok: boolean) => void;
    const save = queue.save("tiktok", () => new Promise(resolve => { finish = resolve; }));
    let completed = false;
    const completion = queue.beforeCompletion("tiktok").then(ok => { completed = ok; return ok; });
    await Promise.resolve();
    expect(completed).toBe(false);
    finish(true);
    expect(await save).toBe(true);
    expect(await completion).toBe(true);
  });

  it("blocks completion on failed link save, then allows successful retry", async () => {
    const queue = createTodoLinkWriteQueue();
    await queue.save("tiktok", async () => false);
    expect(await queue.beforeCompletion("tiktok")).toBe(false);
    expect(await queue.beforeCompletion("other")).toBe(true);
    await queue.save("tiktok", async () => true);
    expect(await queue.beforeCompletion("tiktok")).toBe(true);
  });

  it("waits for the newest queued link rather than a previously saved link", async () => {
    const queue = createTodoLinkWriteQueue();
    let finish!: (ok: boolean) => void;
    queue.save("tiktok", () => new Promise(resolve => { finish = resolve; }));
    const completion = queue.beforeCompletion("tiktok");
    const newest = queue.save("tiktok", async () => false);
    finish(true);
    expect(await newest).toBe(false);
    expect(await completion).toBe(false);
  });
});
