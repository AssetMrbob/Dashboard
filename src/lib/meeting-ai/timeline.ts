export type TimelineAction = {
  id: string;
  title: string;
  pic_id: string | null;
  pic_suggestion?: string | null;
  deadline: string | null;
  project_task_id?: string | null;
  todo_id?: string | null;
  project_tasks?: { status: string; deadline: string | null } | null;
  todos?: { done: boolean; deadline: string | null } | null;
};

export type TimelineEvent = {
  date: string;
  title: string;
  kind: "milestone" | "meeting";
  source_reference: string | null;
};

export type TimelineItem = { title: string; pic: string | null; picUnconfirmed?: boolean; status: string | null; kind: "action" | "milestone" | "meeting" };
export type TimelineGroup = { date: string | null; items: TimelineItem[] };

const validDate = (value: string | null | undefined): value is string =>
  !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const workWords = (title: string) => new Set((title.toLocaleLowerCase("id-ID").match(/[\p{L}\p{N}]+/gu) || [])
  .filter(word => word.length > 3 && !["akan", "buat", "membuat", "siapkan", "menyiapkan", "selesai", "finalisasi", "untuk", "dengan", "paling", "lambat", "materi"].includes(word)));
const sameWork = (a: string, b: string) => {
  const left = workWords(a), right = workWords(b);
  if (Math.min(left.size, right.size) < 2) return false;
  return [...left].filter(word => right.has(word)).length / Math.min(left.size, right.size) >= 0.6;
};

export function buildMeetingTimeline(actions: TimelineAction[], events: TimelineEvent[] = [], memberNames: Record<string, string> = {}): TimelineGroup[] {
  const dated = new Map<string, TimelineItem[]>();
  const unscheduled: TimelineItem[] = [];
  const actionKeys = new Set<string>();
  const add = (date: string | null, item: TimelineItem) => {
    if (!date) { unscheduled.push(item); return; }
    dated.set(date, [...(dated.get(date) || []), item]);
  };
  for (const action of actions) {
    const date = action.project_tasks?.deadline || action.todos?.deadline || action.deadline;
    const valid = validDate(date) ? date : null;
    const title = action.title.trim();
    if (!title) continue;
    actionKeys.add(`${valid || ""}:${title.toLocaleLowerCase("id-ID")}`);
    const status = action.project_tasks?.status === "selesai" || action.todos?.done ? "Selesai"
      : action.project_tasks?.status === "revisi" ? "Perlu revisi"
      : action.project_task_id || action.todo_id ? "Berjalan" : null;
    const confirmed = action.pic_id ? memberNames[action.pic_id] || null : null;
    add(valid, { title, pic: confirmed || action.pic_suggestion || null, ...(confirmed || !action.pic_suggestion ? {} : { picUnconfirmed: true }), status, kind: "action" });
  }
  const eventKeys = new Set<string>();
  for (const event of events) {
    if (!validDate(event.date) || !event.title?.trim() || !event.source_reference?.trim()) continue;
    const title = event.title.trim();
    const key = `${event.date}:${title.toLocaleLowerCase("id-ID")}`;
    if (actionKeys.has(key) || eventKeys.has(key) || actions.some(action => {
      const deadline = action.project_tasks?.deadline || action.todos?.deadline || action.deadline;
      return deadline === event.date && sameWork(action.title, title);
    })) continue;
    eventKeys.add(key);
    add(event.date, { title, pic: null, status: null, kind: event.kind });
  }
  return [
    ...[...dated.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, items]) => ({ date, items })),
    ...(unscheduled.length ? [{ date: null, items: unscheduled }] : []),
  ];
}

export function formatTimelineDate(date: string | null, timeZone = "Asia/Jakarta") {
  if (!date) return "Belum Terjadwal";
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone }).format(new Date(`${date}T12:00:00Z`));
}
