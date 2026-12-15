export type MeetingMember = { id: string; nickname: string; full_name: string | null; job_title: string | null };

export function confirmedPicId(pic: string | null, members: MeetingMember[]) {
  if (!pic) return null;
  const normalize = (value: string) => value.toLocaleLowerCase("id-ID").normalize("NFKC").replace(/^(mbak|mas|pak|bu|bapak|ibu)\s+/i, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const target = normalize(pic);
  if (!target) return null;
  const matches = members.filter(member => normalize(member.nickname) === target || member.full_name && normalize(member.full_name) === target);
  return matches.length === 1 ? matches[0].id : null;
}

export function unconfirmedPic(title: string, suggestions: Array<{ title: string; pic: string | null }> | undefined, source: string) {
  const matches = (suggestions || []).filter(item => item.title.trim().toLocaleLowerCase("id-ID") === title.trim().toLocaleLowerCase("id-ID") && item.pic?.trim());
  if (matches.length !== 1) return null;
  const pic = matches[0].pic!.trim();
  return source.toLocaleLowerCase("id-ID").includes(pic.toLocaleLowerCase("id-ID")) ? pic : null;
}
