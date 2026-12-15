import { describe, expect, it } from "vitest";
import { buildMeetingTimeline } from "../src/lib/meeting-ai/timeline";
import { meetingReportExport } from "../src/lib/meeting-ai/report-export";
import { formatDeadline, formatMeetingDateTime, meetingDateTimeInput, meetingInputToIso } from "../src/lib/meeting-ai/datetime";
import { analyzedMeetingTitle } from "../src/lib/meeting-ai/title";
import { confirmedPicId, unconfirmedPic } from "../src/lib/meeting-ai/pic-match";
import { meetingProcessingProgress } from "../src/lib/meeting-ai/processing-progress";
import { normalizeTranscriptSafe } from "../src/lib/meeting-ai/transcript-normalization";

const actions = [
  { id: "1", title: "Tiga naskah iklan", pic_id: "reni", deadline: "2026-12-16", project_task_id: "task1", project_tasks: { status: "selesai", deadline: "2026-12-17" } },
  { id: "2", title: "Riset kompetitor", pic_id: null, deadline: "2026-12-16" },
  { id: "3", title: "Siapkan brief", pic_id: null, deadline: null },
];

describe("Meeting AI report quality", () => {
  it("groups actual deadlines chronologically, includes status and omits empty or duplicate events", () => {
    const groups = buildMeetingTimeline(actions, [
      { date: "2026-12-21", title: "Evaluasi progres", kind: "meeting", source_reference: "tanggal 21 Desember" },
      { date: "2026-12-17", title: "Tiga naskah iklan", kind: "milestone", source_reference: "tanggal 17" },
      { date: "2026-12-17", title: "Naskah iklan selesai", kind: "milestone", source_reference: "tanggal 17" },
      { date: "2026-12-18", title: "Tanpa sumber", kind: "milestone", source_reference: null },
    ], { reni: "Reni" });
    expect(groups.map(group => group.date)).toEqual(["2026-12-16", "2026-12-17", "2026-12-21", null]);
    expect(groups[1].items).toEqual([{ title: "Tiga naskah iklan", pic: "Reni", status: "Selesai", kind: "action" }]);
    expect(groups[3].items[0].title).toBe("Siapkan brief");
  });

  it("exports timeline and complete action fields but keeps the transcript separate", () => {
    const groups = buildMeetingTimeline(actions, [], { reni: "Reni" });
    const report = meetingReportExport({ title: "Rencana Kampanye", starts_at: "2026-12-14T14:31:57Z", duration_seconds: 75, agenda: "Materi promosi", notes: "", transcript: "Transkrip privat", analysis: null }, actions.map(action => ({ ...action, description: "" })), groups, { reni: "Reni" }, true);
    expect(report).toContain("## Timeline");
    expect(report).toContain("PIC: Reni | Deadline: 17 Des 2026 | Selesai");
    expect(report).toContain("PIC: Belum ditentukan");
    expect(report).not.toContain("Transkrip privat");
  });

  it("uses Jakarta time consistently and preserves manually edited titles", () => {
    expect(formatMeetingDateTime("2026-12-14T14:31:57Z")).toContain("21.31");
    expect(meetingDateTimeInput("2026-12-14T14:31:57Z")).toBe("2026-12-14T21:31");
    expect(meetingInputToIso("2026-12-14T21:31")).toBe("2026-12-14T14:31:00.000Z");
    expect(analyzedMeetingTitle("Meeting baru", "Rencana Kampanye Akhir Tahun")).toBe("Rencana Kampanye Akhir Tahun");
    expect(analyzedMeetingTitle("Judul manual", "Rencana Kampanye Akhir Tahun")).toBe("Judul manual");
  });

  it("matches only one exact scoped member and keeps ambiguous names unassigned", () => {
    const members = [{ id: "1", nickname: "Reni", full_name: "Reni Putri", job_title: "Marketing" }, { id: "2", nickname: "Amar", full_name: "Amar Jaya", job_title: "Video" }];
    expect(confirmedPicId("Mbak Reni", members)).toBe("1");
    expect(confirmedPicId("Mas Amr", members)).toBeNull();
    expect(confirmedPicId("Reni", [...members, { id: "3", nickname: "Reni", full_name: null, job_title: null }])).toBeNull();
    expect(unconfirmedPic("Tiga naskah", [{ title: "Tiga naskah", pic: "Mbak Reni" }], "Mbak Reni menyiapkan tiga naskah")).toBe("Mbak Reni");
    expect(unconfirmedPic("Tiga naskah", [{ title: "Tiga naskah", pic: "Mario" }], "Mas Marius menyiapkan tiga naskah")).toBeNull();
  });

  it("normalizes only safe formatting and confirmed names", () => {
    const members = [{ id: "1", nickname: "Reni", full_name: "Reni Putri", job_title: null }];
    expect(normalizeTranscriptSafe("mbak reni  menyiapkan 3 nasikat", members)).toBe("mbak Reni menyiapkan 3 nasikat");
    expect(normalizeTranscriptSafe("Mas Amr deadline 19", members)).toBeNull();
  });

  it("never reports 100% until the saved report is complete", () => {
    const meeting = { process_status: "analyzing", process_error: null, recording_path: "audio.webm", recording_parts: [{}], transcript: "Teks", notes: "", analysis: null };
    expect(meetingProcessingProgress(meeting, [{ operation: "analyze", status: "running", progress_completed: 1, progress_total: 1, error: null }]).percent).toBe(95);
    expect(meetingProcessingProgress({ ...meeting, process_status: "completed", analysis: {} }, []).percent).toBe(100);
  });

  it("exports participants, links and every non-empty report section with readable deadlines", () => {
    const analysis = { title_suggestion: "", executive_summary: "Ringkas", detailed_summary: "", discussions: [], decisions: ["Pakai konsep A"], pending_decisions: [], actions: [], risks: [], open_issues: ["Budget belum final"], ideas: [], recommendations: ["Uji dua hook"], next_agenda: [], follow_up: [], timeline_events: [] };
    const report = meetingReportExport({ title: "Kampanye", starts_at: "2026-12-14T03:00:00Z", duration_seconds: null, agenda: "", notes: "", transcript: "", analysis, links: ["https://contoh.id/brief"] }, [], [], {}, true, false, ["Reni", "Amar"]);
    expect(report).toContain("Peserta: Reni, Amar");
    expect(report).toContain("## Isu terbuka");
    expect(report).toContain("## Rekomendasi AI");
    expect(report).toContain("- https://contoh.id/brief");
    expect(report).not.toContain("## Pembahasan");
    expect(formatDeadline("2026-12-17")).toBe("17 Des 2026");
    expect(formatDeadline(null)).toBe("Belum ditentukan");
  });
});
