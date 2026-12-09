import type { ReactNode } from "react";
import { PRODUCTION_LABEL, type ContentItem } from "@/lib/content";

/** Chip properti ala Notion, dipakai di kalender dan halaman detail konten. */
export const TONES = { green: "#22a06b", blue: "#3b82f6", purple: "#8b5cf6", brown: "#b08760", pink: "#e5557a", amber: "#d99a2b", gray: "#8b929c", orange: "#d9730d", yellow: "#d4a017", red: "#e5484d" } as const;
export type Tone = keyof typeof TONES;
const PILLAR_TONES: Tone[] = ["pink", "green", "blue", "amber", "purple"];
const KNOWN: Record<string, Tone> = { "tamber": "blue", "ielts skit": "brown", "grafis battle campus": "yellow", "game": "orange", "smarter in 60s": "red", "grafis": "purple", "smarter simple": "pink", "member in action": "green", "event video": "gray", "materi tab": "brown", "vocab": "gray", "roleplay": "blue", "bedah soal": "yellow", "tips": "pink", "cek caption": "gray", "movie clip": "orange", "grafis carousel": "purple", "trend": "orange", "2 bahasa": "brown", "promo reels": "purple" };
export const pillarTone = (v: string): Tone => KNOWN[v.trim().toLowerCase()] ?? PILLAR_TONES[[...v].reduce((n, ch) => n + ch.charCodeAt(0), 0) % PILLAR_TONES.length];

export const toneStyle = (tone: Tone) => ({ background: `color-mix(in srgb, ${TONES[tone]} 22%, transparent)`, color: `color-mix(in srgb, ${TONES[tone]} 72%, var(--s3-text))` });

/** Tag persegi (dot=false) atau status berbentuk pil dengan titik (dot=true). */
export function Tag({ tone, dot = false, children }: { tone: Tone; dot?: boolean; children: ReactNode }) {
  return <span className={`inline-flex max-w-full items-center gap-1.5 px-1.5 py-0.5 text-[11px] font-medium leading-tight ${dot ? "rounded-full pr-2" : "rounded-md"}`} style={toneStyle(tone)}>
    {dot && <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: TONES[tone] }} />}<span className="min-w-0 break-words">{children}</span></span>;
}

export const scriptTone = (v: string | null): Tone => v === "naskah_acc" ? "green" : v === "revisi" ? "amber" : "gray";
export const contentTone = (v: string | null): Tone => v === "published" ? "green" : v === "takedown" ? "pink" : "blue";
export const thumbTone = (v: string | null): Tone => v === "ready" ? "green" : "amber";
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
