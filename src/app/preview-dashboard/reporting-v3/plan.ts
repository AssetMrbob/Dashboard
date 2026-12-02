import type { Todo } from "@/lib/types";

export const keyOf = (title: string) => title.trim().replace(/\s+/g, " ").toLocaleLowerCase("id-ID");

export function buildTomorrowPlan(tomorrowTodos: Todo[], todayTodos: Todo[], overdueTodos: Todo[]) {
  const seen = new Set<string>();
  return [
    ...tomorrowTodos.map((todo) => ({ ...todo, source: "To-do Besok" })),
    ...[...todayTodos, ...overdueTodos].filter((todo) => !todo.done).map((todo) => ({ ...todo, source: "Carry-over (proyeksi)" })),
  ].filter((todo) => {
    const titleKey = keyOf(todo.title);
    if (seen.has(todo.id) || seen.has(titleKey)) return false;
    seen.add(todo.id); seen.add(titleKey); return true;
  });
}
