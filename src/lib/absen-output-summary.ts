import type { Todo } from "@/lib/types";

export type AbsenScriptMeta = { todo_id: string; script_kind: string; platform: string | null; format: string | null };
export type AbsenSummaryItem = { label: string; count: number };
type SummaryTodo = Pick<Todo,"id"|"title"|"category"|"output_type"|"done"|"qc_activity_type"|"qc_activity_items">;

const normalize = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();
const qcLabels = { naskah: "QC Naskah", video: "QC Video", desain: "QC Grafis" } as const;

function scriptLabel(meta: AbsenScriptMeta): string {
  if (meta.script_kind === "ad") return "Naskah Iklan";
  if (meta.platform === "tiktok") return "Naskah TikTok";
  if (meta.platform === "youtube") return "Naskah YouTube";
  if (meta.platform === "ig_story" || meta.format === "story") return "Naskah Story";
  if (meta.platform === "instagram") {
    if (meta.format === "grafis" || meta.format === "carousel") return "Naskah Grafis";
    if (meta.format === "reels_video") return "Naskah Reels";
    return "Naskah IG (format belum diisi)";
  }
  return "Naskah";
}

function activityLabel(todo: SummaryTodo, meta?: AbsenScriptMeta): string {
  const category = normalize(todo.category);
  const output = normalize(todo.output_type);
  if (category === "take" || category === "take konten" || normalize(todo.title) === "take") return "Take";
  if (meta) return scriptLabel(meta);
  if (category === "editing tiktok") return "Editing TikTok";
  if (category === "editing ig" || category === "editing reels") return "Editing Reels";
  if (category === "video editing" || category === "editing") return "Editing Video";
  if (output === "naskah" || category === "copywriting / naskah") return "Naskah (format belum teridentifikasi)";
  if (output === "grafis") return "Grafis";
  if (output === "thumbnail") return "Thumbnail";
  if (output === "video") return "Video";
  if (output === "story") return "Story";
  return todo.output_type?.trim() || todo.category?.trim() || "Aktivitas lainnya";
}

/** Counts completed to-do activities, not verified KPI output. Auto QC counts each recorded work once per member/type. */
export function summarizeAbsenTodos(todos: SummaryTodo[], metadata: AbsenScriptMeta[] = []) {
  const metaById = new Map(metadata.map(m => [m.todo_id, m]));
  const counts = new Map<string, number>();
  const qcSeen = new Set<string>();
  const add = (label: string, count = 1) => counts.set(label, (counts.get(label) ?? 0) + count);
  for (const todo of todos) {
    if (!todo.done) continue;
    if (todo.qc_activity_type) {
      const label = qcLabels[todo.qc_activity_type];
      const items = todo.qc_activity_items ?? [];
      if (!items.length) add("Aktivitas " + label + " (rincian belum tersedia)");
      else for (const item of items) {
        const key = todo.qc_activity_type + ":" + item.id;
        if (!qcSeen.has(key)) { qcSeen.add(key); add(label); }
      }
      continue;
    }
    add(activityLabel(todo, metaById.get(todo.id)));
  }
  return { items: Array.from(counts, ([label, count]) => ({ label, count })).sort((a,b) => b.count-a.count || a.label.localeCompare(b.label,"id")), pending: todos.filter(t => !t.done).length };
}
