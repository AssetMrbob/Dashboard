export const SYNC_EVENT = "mrbob:dashboard-sync";
export const SYNC_SCOPES = ["workflow","work","report","booking","metrics","people","meetings","notifications","admin"] as const;
export type SyncScope = (typeof SYNC_SCOPES)[number];
export type SyncSignal = SyncScope | "all";

export function isSyncSignal(value: unknown): value is SyncSignal {
  return value === "all" || (typeof value === "string" && (SYNC_SCOPES as readonly string[]).includes(value));
}

// Unknown routes deliberately use the conservative all-data fallback.
export function shouldRefreshRoute(path: string, scopes: ReadonlySet<SyncSignal>): boolean {
  if (scopes.has("all") || scopes.has("people")) return true;
  const route = path.split("/")[2] ?? "";
  const relevant: Record<string, readonly SyncScope[]> = {
    "scripts-v3": ["workflow","work"],
    "qc-v3": ["workflow","work"],
    "calendar-v3": ["workflow","work","report"],
    "todo-v3": ["workflow","work","report"],
    "request-v3": ["workflow","work","report"],
    "request-tracking-v3": ["workflow","work"],
    "project-v3": ["work","workflow","meetings"],
    "weekly-target-v3": ["work","workflow","report"],
    "booking-v3": ["booking","work"],
    "reporting-v3": ["report","work","workflow"],
    "laporan-v3": ["report","work","workflow"],
    "absen-v3": ["report","work","workflow"],
    "marketing-calendar": ["work","workflow","booking"],
    "meeting-ai": ["meetings","work","admin"],
    "notifications-v3": ["notifications"],
    "social-v3": ["metrics","workflow","report"],
    "youtube-v3": ["metrics","workflow","report"],
    "creative-v3": ["metrics","workflow","report","work"],
    "ai-usage": ["admin","meetings"],
  };
  return !relevant[route] || relevant[route].some(scope => scopes.has(scope));
}

// Postgres timestamps can have microsecond precision; Date.parse truncates it.
export function isNewerVersion(next: string, current: string): boolean {
  const a = Date.parse(next), b = Date.parse(current);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  if (a !== b) return a > b;
  const sub = (value: string) => (value.match(/\.(\d+)/)?.[1] ?? "").padEnd(6, "0").slice(3, 6);
  return sub(next) > sub(current);
}
