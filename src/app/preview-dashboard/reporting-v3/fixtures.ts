import { addDays, todayWib } from "@/lib/date";
import { MEMBERS, TODOS, TODAY } from "@/components/spv3/fixtures";
import type { Profile, Todo } from "@/lib/types";

/** Fixture terisolasi untuk review UI oleh SPV. Tidak memuat data anggota aktual. */
export function reportingFixture(role: "staff" | "leader") {
  const today = todayWib();
  const tomorrow = addDays(today, 1);
  const sample = MEMBERS[0];
  const me: Profile = { ...sample, role: role === "leader" ? "leader" : "member", nickname: role === "leader" ? "Leader Contoh" : "Staff Contoh", fills_daily: true };
  const todayTodos: Todo[] = TODOS.filter((todo) => todo.user_id === sample.id && todo.date === TODAY).map((todo) => ({ ...todo, date: today }));
  const tomorrowTodos: Todo[] = [{ ...todayTodos[0], id: "rencana-contoh", title: "Siapkan materi besok", date: tomorrow, done: false, progress: 0 }].filter((todo): todo is Todo => Boolean(todo));
  const picOptions = role === "leader" ? MEMBERS.filter((person) => person.team_id === sample.team_id) : [];
  return { me, today, tomorrow, todayTodos, tomorrowTodos, overdueTodos: [] as Todo[], report: null, picOptions, teamSlug: "sosmed", fixture: true as const };
}
