export const meetingTimeZone = "Asia/Jakarta";

export function formatMeetingDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full", timeStyle: "short", timeZone: meetingTimeZone,
  }).format(new Date(value));
}

export function meetingDateTimeInput(value: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: meetingTimeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(value));
  const get = (type: string) => parts.find(part => part.type === type)?.value || "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export function meetingInputToIso(value: string) {
  return new Date(`${value}:00+07:00`).toISOString();
}

/** Formats a YYYY-MM-DD deadline for reading (e.g. 17 Des 2026); invalid values are returned unchanged. */
export function formatDeadline(value: string | null | undefined, empty = "Belum ditentukan") {
  if (!value) return empty;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T12:00:00Z`))) return value;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));
}
