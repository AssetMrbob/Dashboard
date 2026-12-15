import { describe, expect, it } from "vitest";
import { buildMeetingTimeline, picLabel } from "../src/lib/meeting-ai/timeline";
import { meetingReportExport } from "../src/lib/meeting-ai/report-export";
import { meetingReportView } from "../src/lib/meeting-ai/report-view";
import { formatDeadline, formatMeetingDateTime, meetingDateTimeInput, meetingInputToIso } from "../src/lib/meeting-ai/datetime";
import { analyzedMeetingTitle } from "../src/lib/meeting-ai/title";
import { linkedMemberId, resolvePic } from "../src/lib/meeting-ai/member-resolution";
import { pendingExactLinks, planActionSync } from "../src/lib/meeting-ai/action-sync";
import { meetingProcessingProgress } from "../src/lib/meeting-ai/processing-progress";
import { normalizeTranscriptSafe } from "../src/lib/meeting-ai/transcript-normalization";
import type { MeetingAnalysis } from "../src/lib/meeting-ai/schema";

// Directory shaped like real data (nickname differs from full name for some people). Not a hardcoded mapping.
const members = [
  { id: "reni", nickname: "Reni", full_name: "Desnita Reni", job_title: "Copywriter" },
  { id: "alin", nickname: "Alin", full_name: "Linda Alin", job_title: "Designer" },
  { id: "amar", nickname: "Amar", full_name: "Amar Jaya", job_title: "Video" },
  { id: "mario", nickname: "Mario", full_name: "Mario Putra", job_title: "Sosmed" },
  { id: "ajib", nickname: "Ajib", full_name: "Ajib", job_title: "Marketing" },
  { id: "dewi", nickname: "Dewi", full_name: "Dewi", job_title: "Leader" },
];
const names = Object.fromEntries(members.map(member => [member.id, member.nickname]));

const analysis: MeetingAnalysis = {
  title_suggestion: "Rencana Kampanye Akhir Tahun",
  executive_summary: "Tim menyepakati materi kampanye akhir tahun. Produksi dimulai setelah naskah siap.",
  key_notes: ["Konsep visual mengikuti key visual November.", "Budget ads belum diputuskan."],
  detailed_summary: "Pembahasan panjang", discussions: ["Diskusi"], decisions: ["Pakai konsep A"], pending_decisions: [], risks: ["Jadwal mepet"],
  open_issues: [], ideas: [], recommendations: ["Uji dua hook"], next_agenda: [], follow_up: [],
  actions: [
    { title: "Buat tiga naskah iklan", description: "", pic: "Mbak Reni", deadline: "2026-12-17", priority: "normal", source_reference: null },
    { title: "Buat tiga desain poster", description: "", pic: "Mbak Alin", deadline: "2026-12-17", priority: "normal", source_reference: null },
    { title: "Produksi video", description: "", pic: "Mas Amr", deadline: "2026-12-19", priority: "normal", source_reference: null },
    { title: "Riset lima konten kompetitor", description: "", pic: "Mas Marius", deadline: null, priority: "normal", source_reference: null },
  ],
  timeline_events: [{ date: "2026-12-21", title: "Evaluasi progres", kind: "meeting", source_reference: "tanggal 21" }],
};

describe("Meeting AI member resolution", () => {
  it("links exact unique names after removing honorifics", () => {
    expect(resolvePic("Mbak Reni", members)).toEqual({ status: "linked", memberId: "reni", spoken: "Mbak Reni" });
    expect(linkedMemberId("Mbak Alin", members)).toBe("alin");
    expect(linkedMemberId("kak  DEWI", members)).toBe("dewi");
    expect(linkedMemberId("Desnita", members)).toBe("reni");
  });

  it("only suggests fuzzy matches and never links them automatically", () => {
    expect(resolvePic("Mas Amr", members)).toMatchObject({ status: "candidate", memberId: "amar" });
    expect(resolvePic("Mas Marius", members)).toMatchObject({ status: "candidate", memberId: "mario" });
    expect(linkedMemberId("Mas Amr", members)).toBeNull();
    expect(resolvePic("Pak Budi", members)).toMatchObject({ status: "unknown" });
    expect(resolvePic(null, members)).toEqual({ status: "unknown", spoken: null });
  });

  it("keeps duplicate or close names ambiguous", () => {
    expect(resolvePic("Reni", [...members, { id: "reni2", nickname: "Reni", full_name: null, job_title: null }])).toMatchObject({ status: "ambiguous", candidateIds: ["reni", "reni2"] });
    expect(resolvePic("Mari", [...members, { id: "maria", nickname: "Maria", full_name: null, job_title: null }])).toMatchObject({ status: "ambiguous" });
  });
});

describe("Meeting AI action sync on (re)analysis", () => {
  const now = "2026-12-15T01:00:00.000Z";
  const later = "2026-12-15T01:05:00.000Z";
  it("replaces untouched drafts, keeps edited or converted rows, and stores only exact PIC matches", () => {
    const plan = planActionSync([
      { id: "old-draft", title: "Buat naskah", pic_id: null, project_task_id: null, todo_id: null, created_at: now, updated_at: now },
      { id: "edited", title: "Buat tiga desain poster", pic_id: null, project_task_id: null, todo_id: null, created_at: now, updated_at: later },
      { id: "converted", title: "Lama", pic_id: "ajib", project_task_id: "t1", todo_id: null, created_at: now, updated_at: later },
    ], analysis.actions, members);
    expect(plan.remove).toEqual(["old-draft"]);
    expect(plan.insert.map(row => [row.title, row.pic_id])).toEqual([["Buat tiga naskah iklan", "reni"], ["Produksi video", null], ["Riset lima konten kompetitor", null]]);
    expect(plan.link).toEqual([{ id: "edited", pic_id: "alin" }]);
  });

  it("does not duplicate work that a kept row already covers under a reworded title", () => {
    const plan = planActionSync([
      { id: "linked", title: "Buat tiga naskah video iklan", pic_id: "reni", project_task_id: null, todo_id: null, created_at: now, updated_at: later },
    ], analysis.actions, members);
    expect(plan.insert.map(row => row.title)).not.toContain("Buat tiga naskah iklan");
    expect(plan.insert).toHaveLength(3);
  });

  it("stores exact matches for untouched legacy rows only, never fuzzy or manual ones", () => {
    const rows = [
      { id: "r1", title: "Buat tiga naskah iklan", pic_id: null, project_task_id: null, todo_id: null, created_at: now, updated_at: now },
      { id: "r2", title: "Produksi video", pic_id: null, project_task_id: null, todo_id: null, created_at: now, updated_at: now },
      { id: "r3", title: "Buat tiga desain poster", pic_id: null, project_task_id: null, todo_id: null, created_at: now, updated_at: later },
    ];
    expect(pendingExactLinks(rows, analysis.actions, members)).toEqual([{ id: "r1", pic_id: "reni" }]);
  });
});

describe("Meeting AI simplified report", () => {
  const actions = [
    { id: "a1", title: "Buat tiga naskah iklan", pic_id: "reni", deadline: "2026-12-17" },
    { id: "a2", title: "Produksi video", pic_id: null, deadline: "2026-12-19", project_task_id: "t", project_tasks: { status: "selesai", deadline: "2026-12-20" } },
    { id: "a3", title: "Riset lima konten kompetitor", pic_id: null, deadline: null },
  ];
  it("builds one chronological timeline with PIC state, milestones and an unscheduled group", () => {
    const groups = buildMeetingTimeline(actions, analysis.timeline_events, { members, analysisActions: analysis.actions });
    expect(groups.map(group => group.date)).toEqual(["2026-12-17", "2026-12-20", "2026-12-21", null]);
    expect(groups[0].items[0]).toMatchObject({ actionId: "a1", pic: { state: "assigned", memberId: "reni" } });
    expect(groups[1].items[0]).toMatchObject({ status: "Selesai", converted: true, pic: { state: "candidate", memberId: "amar" } });
    expect(groups[2].items[0]).toMatchObject({ kind: "meeting", title: "Evaluasi progres" });
    expect(groups[3].items[0].pic).toMatchObject({ state: "candidate", memberId: "mario" });
    expect(picLabel(groups[0].items[0].pic, names)).toBe("Reni");
    expect(picLabel(groups[3].items[0].pic, names)).toBe("Mario (perlu konfirmasi)");
  });

  it("exports only Ringkasan, Timeline & Action Plan and Catatan Penting by default", () => {
    const groups = buildMeetingTimeline(actions, analysis.timeline_events, { members, analysisActions: analysis.actions });
    const report = meetingReportExport({ title: "Rencana Kampanye", starts_at: "2026-12-14T14:31:57Z", duration_seconds: 75, agenda: "Materi", notes: "", transcript: "Transkrip privat", analysis, links: ["https://contoh.id/brief"] }, groups, names, { markdown: true, participantNames: ["Reni", "Amar"] });
    const headings = report.split("\n").filter(line => /^## /.test(line));
    expect(headings).toEqual(["## Ringkasan", "## Timeline & Action Plan", "## Catatan Penting"]);
    expect(report).toContain("Peserta: Reni, Amar");
    expect(report).toContain("- Buat tiga naskah iklan — PIC: Reni");
    expect(report).toContain("### Belum Terjadwal");
    expect(report).toContain("- Meeting: Evaluasi progres");
    expect(report).not.toContain("Pembahasan panjang");
    expect(report).not.toContain("Transkrip privat");
    expect(report.match(/Buat tiga naskah iklan/g)).toHaveLength(1);
  });

  it("puts detail analysis behind a separate option", () => {
    const report = meetingReportExport({ title: "X", starts_at: "2026-12-14T03:00:00Z", duration_seconds: null, agenda: "", notes: "", transcript: "", analysis }, [], names, { markdown: true, detail: true });
    expect(report).toContain("## Analisis detail");
    expect(report).toContain("### Rekomendasi AI");
  });

  it("derives short key notes for older analyses without repeating actions", () => {
    const legacy = { ...analysis, key_notes: [], decisions: ["Pakai konsep A", "Buat tiga naskah iklan"], pending_decisions: ["Budget ads"], risks: ["Jadwal mepet"], next_agenda: ["Review 21 Desember"] };
    expect(meetingReportView(legacy).notes).toEqual(["Pakai konsep A", "Belum diputuskan: Budget ads", "Jadwal mepet", "Agenda berikutnya: Review 21 Desember"]);
  });
});

describe("Meeting AI basics", () => {
  it("uses Jakarta time, readable deadlines and protects manual titles", () => {
    expect(formatMeetingDateTime("2026-12-14T14:31:57Z")).toContain("21.31");
    expect(meetingDateTimeInput("2026-12-14T14:31:57Z")).toBe("2026-12-14T21:31");
    expect(meetingInputToIso("2026-12-14T21:31")).toBe("2026-12-14T14:31:00.000Z");
    expect(formatDeadline("2026-12-17")).toBe("17 Des 2026");
    expect(analyzedMeetingTitle("Meeting baru", "Rencana Kampanye Akhir Tahun")).toBe("Rencana Kampanye Akhir Tahun");
    expect(analyzedMeetingTitle("Judul manual", "Rencana Kampanye Akhir Tahun")).toBe("Judul manual");
  });

  it("normalizes only safe formatting and confirmed names", () => {
    expect(normalizeTranscriptSafe("mbak reni  menyiapkan 3 nasikat", members)).toBe("mbak Reni menyiapkan 3 nasikat");
    expect(normalizeTranscriptSafe("Mas Amr deadline 19", members)).toBeNull();
  });

  it("never reports 100% until the saved report is complete", () => {
    const meeting = { process_status: "analyzing", process_error: null, recording_path: "audio.webm", recording_parts: [{}], transcript: "Teks", notes: "", analysis: null };
    expect(meetingProcessingProgress(meeting, [{ operation: "analyze", status: "running", progress_completed: 1, progress_total: 1, error: null }]).percent).toBe(95);
    expect(meetingProcessingProgress({ ...meeting, process_status: "completed", analysis: {} }, []).percent).toBe(95 + 5);
  });
});
