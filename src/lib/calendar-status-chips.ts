import { PRODUCTION_LABEL, type ContentItem } from "@/lib/content";
import type { Tone } from "@/components/spv3/content-chips";

export const productionTone = (v: string | null): Tone => ({ drive: "blue", editing: "purple", take: "brown", revisi: "amber", retake: "amber" } as Record<string, Tone>)[v ?? ""] ?? "gray";

/** Status alur kerja (pil bertitik) untuk kartu kalender. */
export function statusChip(c: Pick<ContentItem, "content_status" | "production_status">): { tone: Tone; label: string } {
  if (c.content_status === "takedown") return { tone: "pink", label: "Takedown" };
  if (c.content_status === "published") return { tone: "green", label: "Published" };
  if (c.content_status === "scheduled") return { tone: "blue", label: "Scheduled" };
  if (c.content_status === "konten_acc") return { tone: "blue", label: "Konten ACC" };
  if (c.production_status) return { tone: productionTone(c.production_status), label: PRODUCTION_LABEL[c.production_status] };
  return { tone: "brown", label: "Naskah" };
}

/** Calendar cards show the script outcome and a separate production/content stage only if it exists. */
export function calendarStatusChips(c: Pick<ContentItem,"script_status"|"content_status"|"production_status">): {tone:Tone;label:string;dot:boolean}[]{
  const chips:{tone:Tone;label:string;dot:boolean}[]=[];
  if(c.script_status==="naskah_acc")chips.push({tone:"green",label:"Naskah ACC",dot:false});
  if(c.script_status==="revisi")chips.push({tone:"amber",label:"Naskah Revisi",dot:false});
  if(c.content_status||c.production_status||!chips.length)chips.push({...statusChip(c),dot:true});
  return chips;
}
