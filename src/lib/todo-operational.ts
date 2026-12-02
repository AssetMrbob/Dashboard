import type { Profile } from "@/lib/types";

/** Server-side rollout: default closed. Never expose this flag through NEXT_PUBLIC_.
 * RLS and each action's authorization remain mandatory.
 * Enable only after isolated persistence/permission QA; a query string cannot enable production writes.
 */
export function v3ReleaseEnabled(env: string | undefined, flag = process.env.V3_OPERATIONAL_ENABLED) {
  return env === "production" && flag === "true";
}
/** Landing-page rollout is independent from writes. */
export function v3DefaultEnabled(env: string | undefined, landing = process.env.V3_DEFAULT_ENABLED, write = process.env.V3_OPERATIONAL_ENABLED) {
  return env === "production" && (landing === "true" || write === "true");
}
export function todoOperationalEnabled(env: string | undefined, mode: string | undefined, flag = process.env.V3_OPERATIONAL_ENABLED) {
  if (mode === "fixture") return false;
  if (env === "development") return mode === "operasional";
  return v3ReleaseEnabled(env, flag) && (mode === undefined || mode === "live" || mode === "operasional");
}
export function canWriteTodoBoard(operational: boolean, fixture: boolean, readOnly: boolean) {
  return operational && !fixture && !readOnly;
}
export function canEditTodoScope(me: Pick<Profile, "id" | "role" | "team_id">, target: Pick<Profile, "id" | "team_id">) {
  return me.id === target.id || me.role === "super_admin" || (me.role === "leader" && !!me.team_id && target.team_id === me.team_id);
}
