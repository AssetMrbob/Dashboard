import { OUTPUTS } from "./stats";

export const OUTPUT_SEGMENTS = [
  { key: "disetujui", label: "Di-ACC", color: "var(--s3-action)" },
  { key: "menunggu", label: "Menunggu ACC", color: "var(--s3-brand)" },
  { key: "ditolak", label: "Ditolak", color: "var(--s3-brand-3)" },
  { key: "tidak_perlu", label: "Tanpa ACC", color: "var(--s3-brand-4)" },
] as const;

export function outputSlices() {
  return OUTPUT_SEGMENTS.map((segment) => ({
    ...segment,
    value: OUTPUTS.filter((output) => output.approval === segment.key).length,
  }));
}
