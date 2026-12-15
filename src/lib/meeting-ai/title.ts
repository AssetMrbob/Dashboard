export function analyzedMeetingTitle(current: string, suggestion: string) {
  if (current.trim().toLocaleLowerCase("id-ID") !== "meeting baru") return current;
  const title = suggestion.trim().replace(/\s+/g, " ").slice(0, 120);
  return title && title.toLocaleLowerCase("id-ID") !== "meeting baru" ? title : current;
}
