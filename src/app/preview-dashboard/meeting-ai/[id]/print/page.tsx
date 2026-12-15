import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { AnalysisSchema } from "@/lib/meeting-ai/schema";
import { PrintButton } from "./print-button";
import { reportBlockRows, type ReportRow } from "@/lib/meeting-ai/report-blocks";
import { buildMeetingTimeline, formatTimelineDate } from "@/lib/meeting-ai/timeline";
import { formatDeadline, formatMeetingDateTime } from "@/lib/meeting-ai/datetime";
import { unconfirmedPic } from "@/lib/meeting-ai/pic-match";
import "./print.css";

export const metadata = { title: "Cetak Meeting AI" };

function ReportRows({ rows }: { rows: ReportRow[] }) {
  return <div className="meeting-print-prose">{rows.map((row, index) => row.kind === "heading"
    ? <h2 key={index}>{row.text}</h2>
    : row.kind === "bullet" ? <p key={index} className="meeting-print-bullet">{row.text}</p>
      : <p key={index}>{row.text}</p>)}</div>;
}

export default async function MeetingPrint({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await getMe();
  const { id } = await params;
  const { data: meeting } = await supabase.from("meetings")
    .select("title,starts_at,duration_seconds,agenda,notes,links,transcript,analysis")
    .eq("id", id).maybeSingle();
  if (!meeting) notFound();
  const [{ data: actions }, { data: participants }] = await Promise.all([
    supabase.from("meeting_actions").select("id,title,description,pic_id,deadline,project_task_id,todo_id,project_tasks(status,deadline),todos(done,deadline)").eq("meeting_id", id).order("created_at"),
    supabase.from("meeting_participants").select("user_id").eq("meeting_id", id),
  ]);
  const ids = [...new Set([...(actions || []).map(action => action.pic_id).filter((value): value is string => !!value), ...(participants || []).map(person => person.user_id)])];
  const { data: members } = ids.length ? await supabase.from("profiles").select("id,nickname").in("id", ids) : { data: [] };
  const names = Object.fromEntries((members || []).map(member => [member.id, member.nickname]));
  const parsed = AnalysisSchema.safeParse(meeting.analysis);
  const analysis = parsed.success ? parsed.data : null;
  const actionRows = (actions || []).map(action => ({ ...action,
    pic_suggestion: action.pic_id ? null : unconfirmedPic(action.title, analysis?.actions, meeting.transcript || meeting.notes),
    project_tasks: Array.isArray(action.project_tasks) ? action.project_tasks[0] || null : action.project_tasks,
    todos: Array.isArray(action.todos) ? action.todos[0] || null : action.todos,
  }));
  const timeline = buildMeetingTimeline(actionRows, analysis?.timeline_events || [], names);
  const editedRows = reportBlockRows((meeting.analysis as { report_blocks?: unknown } | null)?.report_blocks);
  const nextHeading = editedRows.findIndex((row, index) => index > 0 && row.kind === "heading");
  const summaryRows = nextHeading > 0 ? editedRows.slice(0, nextHeading) : editedRows;
  const remainingRows = nextHeading > 0 ? editedRows.slice(nextHeading) : [];
  return <main className="meeting-print mx-auto max-w-[210mm] bg-white px-6 py-8 text-zinc-900 sm:px-10 print:max-w-none print:p-0">
    <div className="mb-6 print:hidden"><PrintButton /></div>
    <header className="meeting-print-header">
      <h1>{meeting.title}</h1>
      <p>{formatMeetingDateTime(meeting.starts_at)}{meeting.duration_seconds ? ` · ${Math.ceil(meeting.duration_seconds / 60)} menit` : ""}{participants?.length ? ` · ${participants.map(person => names[person.user_id]).filter(Boolean).join(", ")}` : ""}</p>
    </header>
    {meeting.agenda && <section><h2>Agenda</h2><p>{meeting.agenda}</p></section>}
    {editedRows.length ? <ReportRows rows={summaryRows} /> : analysis?.executive_summary && <section><h2>Ringkasan</h2><p>{analysis.executive_summary}</p></section>}
    {timeline.length > 0 && <section aria-label="Timeline"><h2>Timeline</h2><div className="meeting-print-timeline">{timeline.map(group => <div key={group.date || "unscheduled"} className="meeting-print-day"><h3>{formatTimelineDate(group.date)}</h3><ul>{group.items.map((item, index) => <li key={`${item.title}-${index}`}>{item.pic && <strong>{item.pic}{item.picUnconfirmed ? " (konfirmasi)" : ""} · </strong>}{item.kind === "meeting" && "Meeting · "}{item.title}{item.status && <span> · {item.status}</span>}</li>)}</ul></div>)}</div></section>}
    {editedRows.length ? remainingRows.length > 0 && <ReportRows rows={remainingRows} /> : analysis && <>
      {analysis.detailed_summary && <section><h2>Pembahasan</h2><p>{analysis.detailed_summary}</p></section>}
      {([["Poin diskusi", analysis.discussions], ["Keputusan", analysis.decisions], ["Keputusan tertunda", analysis.pending_decisions], ["Risiko dan hambatan", analysis.risks], ["Isu terbuka", analysis.open_issues], ["Rekomendasi AI", analysis.recommendations], ["Ide", analysis.ideas], ["Tindak lanjut", analysis.follow_up], ["Agenda berikutnya", analysis.next_agenda]] as const).map(([title, items]) => items.length > 0 && <section key={title}><h2>{title}</h2><ul>{items.map((item, index) => <li key={index}>{item}</li>)}</ul></section>)}
    </>}
    {!!actionRows.length && <section><h2>Action Plan</h2><table><thead><tr><th>Tugas</th><th>PIC</th><th>Deadline</th></tr></thead><tbody>{actionRows.map(action => <tr key={action.id}><td><strong>{action.title}</strong>{action.description && <span className="meeting-print-description">{action.description}</span>}</td><td>{action.pic_id ? names[action.pic_id] || "Belum dikonfirmasi" : action.pic_suggestion ? `${action.pic_suggestion} (konfirmasi)` : "Belum ditentukan"}</td><td>{formatDeadline(action.project_tasks?.deadline || action.todos?.deadline || action.deadline)}</td></tr>)}</tbody></table></section>}
    {meeting.notes && !analysis && <section><h2>Catatan</h2><p>{meeting.notes}</p></section>}
    {!!meeting.links?.length && <section><h2>Tautan</h2><ul>{meeting.links.map((link: string, index: number) => <li key={index}>{link}</li>)}</ul></section>}
  </main>;
}
