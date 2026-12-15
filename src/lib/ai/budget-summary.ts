/** Internal guard headroom, NOT provider balance or billed cost. */
export type AiBudgetState = "disabled" | "unavailable" | "unset" | "exhausted" | "critical" | "warning" | "ok";

export function summarizeAiBudget(limit: number | null | undefined, enabled: boolean | undefined, reserved: number | null): { state: AiBudgetState; remaining: number | null; percent: number | null } {
  if (enabled === false) return { state: "disabled" as const, remaining: null, percent: null };
  if (enabled !== true || reserved === null || !Number.isFinite(reserved) || reserved < 0) return { state: "unavailable" as const, remaining: null, percent: null };
  if (limit === null || limit === undefined) return { state: "unset" as const, remaining: null, percent: null };
  if (!Number.isFinite(limit) || limit < 0) return { state: "unavailable" as const, remaining: null, percent: null };
  const remaining = Math.max(0, limit - reserved);
  const percent = limit === 0 ? 100 : reserved / limit * 100;
  const state = percent >= 100 ? "exhausted" : percent >= 90 ? "critical" : percent >= 75 ? "warning" : "ok";
  return { state, remaining, percent };
}
