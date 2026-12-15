import type { MeetingAnalysis } from "./schema";
import { reportBlockRows } from "./report-blocks";
import { formatMeetingDateTime } from "./datetime";
import { formatTimelineDate, picLabel, type TimelineGroup } from "./timeline";
import { meetingDetailSections, meetingReportView } from "./report-view";

type ExportMeeting = { title: string; starts_at: string; duration_seconds: number | null; agenda: string; notes: string; transcript: string; analysis: MeetingAnalysis | null; links?: string[] | null };
export type ExportOptions = { markdown: boolean; participantNames?: string[]; detail?: boolean };

/**
 * One report structure for Center Peek, PDF, Markdown and Text:
 * Ringkasan → Timeline & Action Plan → Catatan Penting.
 * Detail analysis is included only when `detail` is requested. The transcript is exported separately.
 */
export function meetingReportExport(meeting: ExportMeeting, timeline: TimelineGroup[], memberNames: Record<string, string>, options: ExportOptions) {
  const { markdown } = options;
  const heading = (text: string, level = 2) => markdown ? `${"#".repeat(level)} ${text}` : text.toUpperCase();
  const bullet = (text: string) => `- ${text}`;
  const meta = [formatMeetingDateTime(meeting.starts_at), meeting.duration_seconds ? `${Math.ceil(meeting.duration_seconds / 60)} menit` : "", options.participantNames?.length ? `Peserta: ${options.participantNames.join(", ")}` : ""].filter(Boolean).join(" · ");
  const sections: string[] = [heading(meeting.title, 1), meta];
  const analysis = meeting.analysis as (MeetingAnalysis & { report_blocks?: unknown[] }) | null;
  const edited = reportBlockRows(analysis?.report_blocks);
  const formatRows = (rows: typeof edited) => rows.map(row => row.kind === "heading" ? heading(row.text) : row.kind === "bullet" ? bullet(row.text) : row.text).join("\n\n");
  const timelineText = formatTimeline(timeline, memberNames, heading, bullet);
  if (edited.length) {
    const nextHeading = edited.findIndex((row, index) => index > 0 && row.kind === "heading");
    sections.push(formatRows(nextHeading > 0 ? edited.slice(0, nextHeading) : edited));
    if (timelineText) sections.push(timelineText);
    if (nextHeading > 0) sections.push(formatRows(edited.slice(nextHeading)));
  } else {
    const view = meetingReportView(analysis);
    if (view.summary) sections.push(heading("Ringkasan"), view.summary);
    else if (meeting.notes) sections.push(heading("Ringkasan"), meeting.notes);
    if (timelineText) sections.push(timelineText);
    if (view.notes.length) sections.push(heading("Catatan Penting"), view.notes.map(bullet).join("\n"));
  }
  if (meeting.links?.length) sections.push(heading("Tautan", 3), meeting.links.map(bullet).join("\n"));
  if (options.detail) {
    const detail = meetingDetailSections(analysis);
    if (meeting.agenda) detail.unshift({ title: "Agenda", items: [meeting.agenda], paragraph: true });
    if (detail.length) sections.push(heading("Analisis detail"), ...detail.map(section => `${heading(section.title, 3)}\n${section.paragraph ? section.items.join("\n\n") : section.items.map(bullet).join("\n")}`));
  }
  return sections.filter(Boolean).join("\n\n").trim() + "\n";
}

function formatTimeline(groups: TimelineGroup[], names: Record<string, string>, heading: (text: string, level?: number) => string, bullet: (text: string) => string) {
  if (!groups.length) return "";
  return [heading("Timeline & Action Plan"), ...groups.flatMap(group => [
    "",
    heading(formatTimelineDate(group.date), 3),
    ...group.items.map(item => {
      const prefix = item.kind === "meeting" ? "Meeting: " : item.kind === "milestone" ? "Milestone: " : "";
      const pic = item.kind === "action" ? ` — PIC: ${picLabel(item.pic, names)}` : "";
      return bullet(`${prefix}${item.title}${pic}${item.status ? ` (${item.status})` : ""}`);
    }),
  ])].join("\n").replace(/\n\n\n+/g, "\n\n");
}
