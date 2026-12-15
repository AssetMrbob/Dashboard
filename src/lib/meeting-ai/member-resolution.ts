/**
 * Entity resolution for meeting PICs against the real member directory.
 * Exact, unique matches link directly to a member ID. Fuzzy matches are only suggestions.
 * There is no hardcoded name mapping: every decision comes from the members passed in.
 */
export type DirectoryMember = {
  id: string;
  nickname: string;
  full_name?: string | null;
  job_title?: string | null;
  avatar_url?: string | null;
};

export type PicResolution =
  | { status: "linked"; memberId: string; spoken: string }
  | { status: "candidate"; memberId: string; spoken: string }
  | { status: "ambiguous"; candidateIds: string[]; spoken: string }
  | { status: "unknown"; spoken: string | null };

const HONORIFICS = /^(?:(?:mas|mbak|mba|mbk|pak|bapak|bu|ibu|kak|kakak|bang|abang|dik|adik|dek|om|tante|teh|aa|cak|ning|neng|koh|ci|sis|bro)\.?\s+)+/u;

export function normalizeName(value: string) {
  return value
    .normalize("NFKD").replace(/\p{M}/gu, "")
    .toLocaleLowerCase("id-ID")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function stripHonorific(value: string) {
  return normalizeName(value).replace(HONORIFICS, "").trim();
}

function aliases(member: DirectoryMember) {
  const names = new Set<string>();
  const nick = normalizeName(member.nickname || "");
  if (nick) names.add(nick);
  const full = normalizeName(member.full_name || "");
  if (full) {
    names.add(full);
    const first = full.split(" ")[0];
    if (first.length > 1) names.add(first);
  }
  return [...names];
}

function levenshtein(a: string, b: string) {
  if (a === b) return 0;
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

/** 0..1 similarity; requires the same first letter so short names do not drift to unrelated people. */
export function nameSimilarity(a: string, b: string) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a[0] !== b[0]) return 0;
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
}

const FUZZY_MIN = 0.6;
const FUZZY_MARGIN = 0.15;

export function resolvePic(spoken: string | null | undefined, members: DirectoryMember[]): PicResolution {
  const raw = (spoken || "").trim();
  if (!raw) return { status: "unknown", spoken: null };
  const target = stripHonorific(raw);
  if (!target) return { status: "unknown", spoken: raw };
  const exact = members.filter(member => aliases(member).includes(target));
  if (exact.length === 1) return { status: "linked", memberId: exact[0].id, spoken: raw };
  if (exact.length > 1) return { status: "ambiguous", candidateIds: exact.map(member => member.id), spoken: raw };
  const scored = members
    .map(member => ({ id: member.id, score: Math.max(0, ...aliases(member).map(alias => nameSimilarity(target, alias))) }))
    .filter(item => item.score >= FUZZY_MIN)
    .sort((a, b) => b.score - a.score);
  if (!scored.length) return { status: "unknown", spoken: raw };
  if (scored.length === 1 || scored[0].score - scored[1].score >= FUZZY_MARGIN) return { status: "candidate", memberId: scored[0].id, spoken: raw };
  return { status: "ambiguous", candidateIds: scored.slice(0, 3).map(item => item.id), spoken: raw };
}

/** Member ID only for an exact, unique match. Fuzzy or ambiguous results are never assigned automatically. */
export function linkedMemberId(spoken: string | null | undefined, members: DirectoryMember[]) {
  const result = resolvePic(spoken, members);
  return result.status === "linked" ? result.memberId : null;
}

/** The PIC text the analysis gave for an action with the same title, if exactly one exists. */
export function spokenPicFor(title: string, analysisActions: Array<{ title: string; pic: string | null }> | undefined) {
  const key = normalizeName(title);
  const matches = (analysisActions || []).filter(item => normalizeName(item.title) === key && item.pic?.trim());
  return matches.length === 1 ? matches[0].pic!.trim() : null;
}
