import { resolvePic, spokenPicFor, type DirectoryMember, type PicResolution } from "./member-resolution";

export type TimelineAction = {
  id: string;
  title: string;
  pic_id: string | null;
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

/** PIC state for one action: stored member, or a suggestion derived from what was said in the meeting. */
export type TimelinePic =
  | { state: "assigned"; memberId: string }
  | { state: "candidate"; memberId: string; spoken: string }
  | { state: "ambiguous"; candidateIds: string[]; spoken: string }
  | { state: "none"; spoken: string | null };

export type TimelineItem = {
  kind: "action" | "milestone" | "meeting";
  title: string;
  actionId?: string;
  converted?: boolean;
  pic?: TimelinePic;
  status: string | null;
};
export type TimelineGroup = { date: string | null; items: TimelineItem[] };

type BuildOptions = {
  members?: DirectoryMember[];
  analysisActions?: Array<{ title: string; pic: string | null }>;
};

const validDate = (value: string | null | undefined): value is string =>
  !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const workWords = (title: string) => new Set((title.toLocaleLowerCase("id-ID").match(/[\p{L}\p{N}]+/gu) || [])
  .filter(word => word.length > 3 && !["akan", "buat", "membuat", "siapkan", "menyiapkan", "selesai", "finalisasi", "untuk", "dengan", "paling", "lambat", "materi"].includes(word)));
export const sameWork = (a: string, b: string) => {
  const left = workWords(a), right = workWords(b);
  if (Math.min(left.size, right.size) < 2) return false;
  return [...left].filter(word => right.has(word)).length / Math.min(left.size, right.size) >= 0.6;
};

export function actionDeadline(action: TimelineAction) {
  return action.project_tasks?.deadline || action.todos?.deadline || action.deadline;
}

export function actionPic(action: TimelineAction, options: BuildOptions = {}): TimelinePic {
  if (action.pic_id) return { state: "assigned", memberId: action.pic_id };
  const spoken = spokenPicFor(action.title, options.analysisActions);
  const result: PicResolution = resolvePic(spoken, options.members || []);
  // An exact match that was never stored (older analyses) is shown as a one-click suggestion, never as assigned.
  if (result.status === "linked" || result.status === "candidate") return { state: "candidate", memberId: result.memberId, spoken: result.spoken };
  if (result.status === "ambiguous") return { state: "ambiguous", candidateIds: result.candidateIds, spoken: result.spoken };
  return { state: "none", spoken: result.spoken };
}

export function buildMeetingTimeline(actions: TimelineAction[], events: TimelineEvent[] = [], options: BuildOptions = {}): TimelineGroup[] {
  const dated = new Map<string, TimelineItem[]>();
  const unscheduled: TimelineItem[] = [];
  const actionKeys = new Set<string>();
  const add = (date: string | null, item: TimelineItem) => {
    if (!date) { unscheduled.push(item); return; }
    dated.set(date, [...(dated.get(date) || []), item]);
  };
  for (const action of actions) {
    const date = actionDeadline(action);
    const valid = validDate(date) ? date : null;
    const title = action.title.trim();
    if (!title) continue;
    actionKeys.add(`${valid || ""}:${title.toLocaleLowerCase("id-ID")}`);
    const status = action.project_tasks?.status === "selesai" || action.todos?.done ? "Selesai"
      : action.project_tasks?.status === "revisi" ? "Perlu revisi"
      : action.project_task_id || action.todo_id ? "Berjalan" : null;
    add(valid, { kind: "action", title, actionId: action.id, converted: !!(action.project_task_id || action.todo_id), pic: actionPic(action, options), status });
  }
  const eventKeys = new Set<string>();
  for (const event of events) {
    if (!validDate(event.date) || !event.title?.trim() || !event.source_reference?.trim()) continue;
    const title = event.title.trim();
    const eventKey = `${event.date}:${title.toLocaleLowerCase("id-ID")}`;
    if (actionKeys.has(eventKey) || eventKeys.has(eventKey) || actions.some(action => actionDeadline(action) === event.date && sameWork(action.title, title))) continue;
    eventKeys.add(eventKey);
    add(event.date, { kind: event.kind, title, status: null });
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

/** Parts for the large date column: day number, short month and weekday. */
export function timelineDateParts(date: string) {
  const value = new Date(`${date}T12:00:00Z`);
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { ...options, timeZone: "UTC" }).format(value);
  return { day: part({ day: "numeric" }), month: part({ month: "short" }), weekday: part({ weekday: "short" }), year: part({ year: "numeric" }) };
}

/** Plain-text PIC label shared by PDF, Markdown and Text exports. */
export function picLabel(pic: TimelinePic | undefined, names: Record<string, string>) {
  if (!pic) return "";
  if (pic.state === "assigned") return names[pic.memberId] || "Anggota tidak tersedia";
  if (pic.state === "candidate") return `${names[pic.memberId] || pic.spoken} (perlu konfirmasi)`;
  if (pic.state === "ambiguous") return `Perlu dipilih: ${pic.candidateIds.map(id => names[id]).filter(Boolean).join(" / ") || pic.spoken}`;
  return "PIC belum ditentukan";
}
