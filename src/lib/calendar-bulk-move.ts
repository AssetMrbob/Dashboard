export type ScheduleMove = { id: string; before: string; after: string };
type Scheduled = { id: string; publish_at: string | null };
const DAY = 86400000;
export const calendarDateWib = (value: string) => new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
export function planCalendarMove(items: Scheduled[], ids: string[], anchorId: string, target: string): ScheduleMove[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(target) || !ids.length || ids.length > 500 || new Set(ids).size !== ids.length || !ids.includes(anchorId)) return [];
  const targetMs = Date.parse(target + 'T00:00:00Z');
  if (!Number.isFinite(targetMs) || new Date(targetMs).toISOString().slice(0,10) !== target) return [];
  const byId = new Map(items.map(item => [item.id, item.publish_at]));
  const anchor = byId.get(anchorId);
  if (!anchor || !Number.isFinite(Date.parse(anchor))) return [];
  const shift = targetMs - Date.parse(calendarDateWib(anchor) + 'T00:00:00Z');
  if (!Number.isFinite(shift) || !shift || shift % DAY !== 0) return [];
  const result: ScheduleMove[] = [];
  for (const id of ids) {
    const before = byId.get(id);
    if (!before || !Number.isFinite(Date.parse(before))) return [];
    result.push({ id, before, after: new Date(Date.parse(before) + shift).toISOString() });
  }
  return result;
}
export function reverseCalendarMoves(moves: ScheduleMove[]): ScheduleMove[] {
  return moves.map(({ id, before, after }) => ({ id, before: after, after: before }));
}
