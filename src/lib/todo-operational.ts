import type { Profile } from "@/lib/types";

/** Explicit local opt-in, not an authorization replacement. RLS still applies. */
export function todoOperationalEnabled(env: string | undefined, mode: string | undefined) {
  return env === "development" && mode === "operasional";
}
export function canWriteTodoBoard(operational: boolean, fixture: boolean, readOnly: boolean) {
  return operational && !fixture && !readOnly;
}
export function canEditTodoScope(me: Pick<Profile, "id" | "role" | "team_id">, target: Pick<Profile, "id" | "team_id">) {
  return me.id === target.id || me.role === "super_admin" || (me.role === "leader" && !!me.team_id && target.team_id === me.team_id);
}
