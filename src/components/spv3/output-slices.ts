import { OUTPUTS } from "./stats";
import { OUTPUT_COMPOSITION_COLORS } from "@/lib/output-composition-colors";

export const OUTPUT_SEGMENTS = [
  { key: "disetujui", label: "Di-ACC", color: OUTPUT_COMPOSITION_COLORS.disetujui },
  { key: "menunggu", label: "Menunggu ACC", color: OUTPUT_COMPOSITION_COLORS.menunggu },
  { key: "ditolak", label: "Ditolak", color: OUTPUT_COMPOSITION_COLORS.ditolak },
  { key: "tidak_perlu", label: "Tanpa ACC", color: OUTPUT_COMPOSITION_COLORS.tidak_perlu },
] as const;

export function outputSlices() {
  return OUTPUT_SEGMENTS.map((segment) => ({
    ...segment,
    value: OUTPUTS.filter((output) => output.approval === segment.key).length,
  }));
}
