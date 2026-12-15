import { z } from "zod";

export const ActionSchema = z.object({
  title: z.string().trim().min(1).max(300),
  description: z.string().max(4000),
  pic: z.string().max(120).nullable(),
  deadline: z.string().max(32).nullable(),
  priority: z.enum(["low", "normal", "high"]),
  source_reference: z.string().max(300).nullable(),
});
export const AnalysisSchema = z.object({
  title_suggestion: z.string().trim().max(120).optional().default(""),
  executive_summary: z.string().max(4000),
  key_notes: z.array(z.string().max(400)).max(8).optional().default([]),
  detailed_summary: z.string().max(12000),
  discussions: z.array(z.string().max(1000)).max(30),
  decisions: z.array(z.string().max(1000)).max(30),
  pending_decisions: z.array(z.string().max(1000)).max(30),
  actions: z.array(ActionSchema).max(50),
  risks: z.array(z.string().max(1000)).max(30),
  open_issues: z.array(z.string().max(1000)).max(30),
  ideas: z.array(z.string().max(1000)).max(30),
  recommendations: z.array(z.string().max(1000)).max(30),
  next_agenda: z.array(z.string().max(1000)).max(30),
  follow_up: z.array(z.string().max(1000)).max(30),
  timeline_events: z.array(z.object({
    date: z.string().max(10),
    title: z.string().max(300),
    kind: z.enum(["milestone", "meeting"]),
    source_reference: z.string().max(300).nullable(),
  })).max(30).optional().default([]),
});
export type MeetingAnalysis = z.infer<typeof AnalysisSchema>;
const string = { type: "string" };
const list = { type: "array", items: string };
export const analysisJsonSchema = {
  type: "object", additionalProperties: false,
  properties: {
    title_suggestion: string, executive_summary: string, key_notes: list, detailed_summary: string,
    discussions: list, decisions: list, pending_decisions: list,
    actions: { type: "array", items: { type: "object", additionalProperties: false,
      properties: { title: string, description: string, pic: { type: ["string", "null"] }, deadline: { type: ["string", "null"] }, priority: { type: "string", enum: ["low", "normal", "high"] }, source_reference: { type: ["string", "null"] } },
      required: ["title", "description", "pic", "deadline", "priority", "source_reference"] } },
    risks: list, open_issues: list, ideas: list, recommendations: list, next_agenda: list, follow_up: list,
    timeline_events: { type: "array", items: { type: "object", additionalProperties: false,
      properties: { date: string, title: string, kind: { type: "string", enum: ["milestone", "meeting"] }, source_reference: { type: ["string", "null"] } },
      required: ["date", "title", "kind", "source_reference"] } },
  },
  required: ["title_suggestion", "executive_summary", "key_notes", "detailed_summary", "discussions", "decisions", "pending_decisions", "actions", "risks", "open_issues", "ideas", "recommendations", "next_agenda", "follow_up", "timeline_events"],
} as const;
