import type { MeetingAnalysis } from "./schema";

/** Detail analysis sections. Not shown by default; available only as a separate export. */
export const detailSections = [
  ["detailed_summary", "Pembahasan"],
  ["discussions", "Poin diskusi"],
  ["decisions", "Keputusan"],
  ["pending_decisions", "Keputusan tertunda"],
  ["risks", "Risiko dan hambatan"],
  ["open_issues", "Isu terbuka"],
  ["recommendations", "Rekomendasi AI"],
  ["ideas", "Ide"],
  ["follow_up", "Tindak lanjut"],
  ["next_agenda", "Agenda berikutnya"],
] as const satisfies ReadonlyArray<readonly [keyof MeetingAnalysis, string]>;

const MAX_NOTES = 6;
const clean = (value: string) => value.replace(/\s+/g, " ").trim();
const key = (value: string) => clean(value).toLocaleLowerCase("id-ID").replace(/[^\p{L}\p{N} ]+/gu, "");

/**
 * The three default sections: Ringkasan, Timeline & Action Plan (built from actions), Catatan Penting.
 * New analyses carry `key_notes`. Older analyses fall back to a short merge of decisions, pending decisions,
 * risks and the next agenda, without repeating any action title.
 */
export function meetingReportView(analysis: Partial<MeetingAnalysis> | null | undefined) {
  if (!analysis) return { summary: "", notes: [] as string[] };
  const actionKeys = new Set((analysis.actions || []).map(action => key(action.title)));
  const source = analysis.key_notes?.length
    ? analysis.key_notes
    : [
      ...(analysis.decisions || []),
      ...(analysis.pending_decisions || []).map(item => `Belum diputuskan: ${clean(item)}`),
      ...(analysis.risks || []),
      ...(analysis.next_agenda || []).map(item => `Agenda berikutnya: ${clean(item)}`),
    ];
  const summaryKey = key(analysis.executive_summary || "");
  const seen = new Set<string>();
  const notes: string[] = [];
  for (const item of source) {
    const text = clean(item);
    const id = key(text);
    if (!text || seen.has(id) || actionKeys.has(id) || (id.length > 12 && summaryKey.includes(id))) continue;
    seen.add(id);
    notes.push(text);
    if (notes.length === MAX_NOTES) break;
  }
  return { summary: clean(analysis.executive_summary || ""), notes };
}

/** Non-empty detail sections, for the separate "analisis detail" export only. */
export function meetingDetailSections(analysis: Partial<MeetingAnalysis> | null | undefined) {
  if (!analysis) return [] as Array<{ title: string; items: string[]; paragraph: boolean }>;
  return detailSections.flatMap(([field, title]) => {
    const value = analysis[field];
    const items = Array.isArray(value) ? (value as string[]).map(clean).filter(Boolean) : typeof value === "string" && value.trim() ? [value.trim()] : [];
    return items.length ? [{ title, items, paragraph: typeof value === "string" }] : [];
  });
}
