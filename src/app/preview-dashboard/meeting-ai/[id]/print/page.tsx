import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { AnalysisSchema } from "@/lib/meeting-ai/schema";
import { PrintButton } from "./print-button";
import { reportBlockRows, type ReportRow } from "@/lib/meeting-ai/report-blocks";
import { buildMeetingTimeline, formatTimelineDate, picLabel } from "@/lib/meeting-ai/timeline";
import { formatMeetingDateTime } from "@/lib/meeting-ai/datetime";
import { meetingReportView } from "@/lib/meeting-ai/report-view";
import type { DirectoryMember } from "@/lib/meeting-ai/member-resolution";
import "./print.css";

export const metadata = { title: "Cetak Meeting AI" };

function ReportRows({ rows }: { rows: ReportRow[] }) {
  return <div className="meeting-print-prose">{rows.map((row, index) => row.kind === "heading"
    ? <h2 key={index}>{row.text}</h2>
    : row.kind === "bullet" ? <p key={index} className="meeting-print-bullet">{row.text}</p>
      : <p key={index}>{row.text}</p>)}</div>;
}

/** A4 print of the default report: Ringkasan → Timeline & Action Plan → Catatan Penting. */
export default async function MeetingPrint({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await getMe();
  const { id } = await params;
  const { data: meeting } = await supabase.from("meetings")
    .select("title,starts_at,duration_seconds,notes,links,analysis")
    .eq("id", id).maybeSingle();
  if (!meeting) notFound();
  const [{ data: actions }, { data: participants }, { data: members }] = await Promise.all([
    supabase.from("meeting_actions").select("id,title,pic_id,deadline,project_task_id,todo_id,project_tasks(status,deadline),todos(done,deadline)").eq("meeting_id", id).order("created_at"),
    supabase.from("meeting_participants").select("user_id").eq("meeting_id", id),
    supabase.from("profiles").select("id,nickname,full_name,job_title,avatar_url").eq("active", true).eq("qa_only", false),
  ]);
  const directory = (members || []) as DirectoryMember[];
  const names = Object.fromEntries(directory.map(member => [member.id, member.nickname]));
  const parsed = AnalysisSchema.safeParse(meeting.analysis);
  const analysis = parsed.success ? parsed.data : null;
  const actionRows = (actions || []).map(action => ({ ...action,
    project_tasks: Array.isArray(action.project_tasks) ? action.project_tasks[0] || null : action.project_tasks,
    todos: Array.isArray(action.todos) ? action.todos[0] || null : action.todos,
  }));
  const timeline = buildMeetingTimeline(actionRows, analysis?.timeline_events || [], { members: directory, analysisActions: analysis?.actions });
  const view = meetingReportView(analysis);
  const editedRows = reportBlockRows((meeting.analysis as { report_blocks?: unknown } | null)?.report_blocks);
  const nextHeading = editedRows.findIndex((row, index) => index > 0 && row.kind === "heading");
  const summaryRows = nextHeading > 0 ? editedRows.slice(0, nextHeading) : editedRows;
  const remainingRows = nextHeading > 0 ? editedRows.slice(nextHeading) : [];
  const summary = view.summary || (analysis ? "" : meeting.notes);
  const people = (participants || []).map(person => names[person.user_id]).filter(Boolean);
  return <main className="meeting-print mx-auto max-w-[210mm] bg-white px-6 py-8 text-zinc-900 sm:px-10 print:max-w-none print:p-0">
    <div className="mb-6 print:hidden"><PrintButton /></div>
    <header className="meeting-print-header">
      <h1>{meeting.title}</h1>
      <p>{formatMeetingDateTime(meeting.starts_at)}{meeting.duration_seconds ? ` · ${Math.ceil(meeting.duration_seconds / 60)} menit` : ""}{people.length ? ` · ${people.join(", ")}` : ""}</p>
    </header>
    {editedRows.length ? <ReportRows rows={summaryRows} /> : summary && <section><h2>Ringkasan</h2><p>{summary}</p></section>}
    {timeline.length > 0 && <section aria-label="Timeline dan Action Plan"><h2>Timeline &amp; Action Plan</h2><div className="meeting-print-timeline">{timeline.map(group => <div key={group.date || "unscheduled"} className="meeting-print-day">
      <h3>{formatTimelineDate(group.date)}</h3>
      <ul>{group.items.map((item, index) => <li key={item.actionId || `${item.title}-${index}`}>
        <span className="meeting-print-task">{item.kind === "meeting" ? "Meeting · " : item.kind === "milestone" ? "Milestone · " : ""}{item.title}{item.status ? ` (${item.status})` : ""}</span>
        {item.kind === "action" && <span className="meeting-print-description">PIC: {picLabel(item.pic, names)}</span>}
      </li>)}</ul>
    </div>)}</div></section>}
    {editedRows.length ? remainingRows.length > 0 && <ReportRows rows={remainingRows} /> : view.notes.length > 0 && <section><h2>Catatan Penting</h2><ul>{view.notes.map((note, index) => <li key={index}>{note}</li>)}</ul></section>}
    {!!meeting.links?.length && <section><h3>Tautan</h3><ul>{meeting.links.map((link: string, index: number) => <li key={index}>{link}</li>)}</ul></section>}
  </main>;
}
