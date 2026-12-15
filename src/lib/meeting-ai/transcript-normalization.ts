import type { MeetingMember } from "./pic-match";

/** Conservative formatting only. No guessed words, identities, quantities, or dates. */
export function normalizeTranscriptSafe(raw: string, members: MeetingMember[]) {
  let text = raw.normalize("NFC").replace(/[\t\u00a0]+/g, " ").replace(/ {2,}/g, " ").replace(/ *\n */g, "\n").trim();
  const names = [...new Set(members.flatMap(member => [member.nickname, member.full_name].filter((value): value is string => !!value && value.trim().length > 1)))].sort((a, b) => b.length - a.length);
  for (const name of names) {
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "giu");
    text = text.replace(pattern, name);
  }
  return text === raw ? null : text;
}
