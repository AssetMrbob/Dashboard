/** Keep a blur-triggered link write ahead of the completion click for the same task. */
export function createTodoLinkWriteQueue() {
  const pending = new Map<string, Promise<boolean>>();
  return {
    save(id: string, write: () => Promise<boolean>): Promise<boolean> {
      const previous = pending.get(id);
      // Invoke the first write immediately; subsequent edits wait for the earlier write.
      const next = previous ? previous.then(write, write) : write();
      pending.set(id, next);
      void next.then(ok => {
        if (ok && pending.get(id) === next) pending.delete(id);
      }, () => { /* keep failed prerequisite until retry */ });
      return next;
    },
    async beforeCompletion(id: string): Promise<boolean> {
      // A failed write is retained until a successful retry, so a stale link cannot be used.
      let current = pending.get(id);
      while (current) {
        const ok = await current.catch(() => false);
        const latest = pending.get(id);
        if (latest && latest !== current) { current = latest; continue; }
        return ok;
      }
      return true;
    },
  };
}
