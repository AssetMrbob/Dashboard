import type { MeetingAnalysis } from "./schema";
import { reportBlockRows } from "./report-blocks";
import { formatDeadline, formatMeetingDateTime } from "./datetime";
import { formatTimelineDate, type TimelineGroup } from "./timeline";

type ExportAction = { title: string; description: string; pic_id: string | null; pic_suggestion?: string | null; deadline: string | null; project_tasks?: { status: string; deadline: string | null } | null; todos?: { done: boolean; deadline: string | null } | null };
type ExportMeeting = { title: string; starts_at: string; duration_seconds: number | null; agenda: string; notes: string; transcript: string; analysis: MeetingAnalysis | null; links?: string[] | null };

export function meetingReportExport(meeting: ExportMeeting, actions: ExportAction[], timeline: TimelineGroup[], memberNames: Record<string, string>, markdown: boolean, includeTranscript = false, participantNames: string[] = []) {
  const heading = (text: string, level = 2) => markdown ? `${"#".repeat(level)} ${text}` : text.toUpperCase();
  const bullet = (text: string) => `- ${text}`;
  const sections: string[] = [heading(meeting.title, 1), formatMeetingDateTime(meeting.starts_at)];
  if (meeting.duration_seconds) sections.push(`${Math.ceil(meeting.duration_seconds / 60)} menit`);
  if (participantNames.length) sections.push(`Peserta: ${participantNames.join(", ")}`);
  if (meeting.agenda) sections.push(`Agenda: ${meeting.agenda}`);
  const analysis = meeting.analysis as (MeetingAnalysis & { report_blocks?: unknown[] }) | null;
  const edited = reportBlockRows(analysis?.report_blocks);
  const formatRows = (rows: typeof edited) => rows.map(row => row.kind === "heading" ? heading(row.text) : row.kind === "bullet" ? bullet(row.text) : row.text).join("\n\n");
  if (edited.length) {
    const nextHeading = edited.findIndex((row, index) => index > 0 && row.kind === "heading");
    sections.push(formatRows(nextHeading > 0 ? edited.slice(0, nextHeading) : edited));
    if (timeline.length) sections.push(formatTimeline(timeline, heading, bullet));
    if (nextHeading > 0) sections.push(formatRows(edited.slice(nextHeading)));
  } else {
    if (analysis?.executive_summary) sections.push(heading("Ringkasan"), analysis.executive_summary);
    if (timeline.length) sections.push(formatTimeline(timeline, heading, bullet));
    if (analysis?.detailed_summary) sections.push(heading("Pembahasan"), analysis.detailed_summary);
    for (const [name, items] of [["Poin diskusi", analysis?.discussions], ["Keputusan", analysis?.decisions], ["Keputusan tertunda", analysis?.pending_decisions], ["Risiko dan hambatan", analysis?.risks], ["Isu terbuka", analysis?.open_issues], ["Rekomendasi AI", analysis?.recommendations], ["Ide", analysis?.ideas], ["Tindak lanjut", analysis?.follow_up], ["Agenda berikutnya", analysis?.next_agenda]] as const) {
      if (items?.length) sections.push(heading(name), items.map(bullet).join("\n"));
    }
  }
  if (actions.length) {
    sections.push(heading("Action Plan"));
    sections.push(actions.map(action => {
      const pic = action.pic_id ? memberNames[action.pic_id] || "Belum dikonfirmasi" : action.pic_suggestion ? `${action.pic_suggestion} (konfirmasi)` : "Belum ditentukan";
      const deadline = formatDeadline(action.project_tasks?.deadline || action.todos?.deadline || action.deadline);
      const status = action.project_tasks?.status === "selesai" || action.todos?.done ? "Selesai" : action.project_tasks?.status === "revisi" ? "Perlu revisi" : "";
      return bullet(`${action.title} | PIC: ${pic} | Deadline: ${deadline}${status ? ` | ${status}` : ""}${action.description ? `\n  ${action.description}` : ""}`);
    }).join("\n"));
  }
  if (meeting.notes && !analysis) sections.push(heading("Catatan"), meeting.notes);
  if (meeting.links?.length) sections.push(heading("Tautan"), meeting.links.map(bullet).join("\n"));
  if (includeTranscript && meeting.transcript) sections.push(heading("Transkrip lengkap"), meeting.transcript);
  return sections.filter(Boolean).join("\n\n").trim() + "\n";
}

function formatTimeline(groups: TimelineGroup[], heading: (text: string, level?: number) => string, bullet: (text: string) => string) {
  return [heading("Timeline"), ...groups.flatMap(group => [heading(formatTimelineDate(group.date), 3), ...group.items.map(item => bullet(`${item.pic ? `${item.pic}${item.picUnconfirmed ? " (konfirmasi)" : ""} · ` : ""}${item.kind === "meeting" ? "Meeting · " : ""}${item.title}${item.status ? ` (${item.status})` : ""}`))])].join("\n");
}
