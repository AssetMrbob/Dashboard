export const PROJECT_PRESETS = {
  print: { label: "Cetak", width: 0, height: 0, unit: "cm", color: "CMYK", format: "PDF Print" },
  feed: { label: "Instagram Feed", width: 1080, height: 1350, unit: "px", color: "RGB/sRGB", format: "PNG" },
  story: { label: "Instagram Story", width: 1080, height: 1920, unit: "px", color: "RGB/sRGB", format: "PNG" },
  square: { label: "Instagram Square", width: 1080, height: 1080, unit: "px", color: "RGB/sRGB", format: "PNG" },
  cover: { label: "Reels Cover", width: 1080, height: 1920, unit: "px", color: "RGB/sRGB", format: "PNG" },
  thumbnail: { label: "YouTube Thumbnail", width: 1280, height: 720, unit: "px", color: "RGB/sRGB", format: "JPG" },
  digital: { label: "Digital Custom", width: 0, height: 0, unit: "px", color: "RGB/sRGB", format: "PNG" },
  reels: { label: "Video Reels / TikTok", width: 1080, height: 1920, unit: "px", color: "", format: "MP4/H.264" },
  youtube: { label: "Video YouTube", width: 1920, height: 1080, unit: "px", color: "", format: "MP4/H.264" },
  video: { label: "Video Custom", width: 0, height: 0, unit: "px", color: "", format: "MP4/H.264" },
} as const;
export type ProjectPreset = keyof typeof PROJECT_PRESETS;
export type OutputUnit = "mm" | "cm" | "m" | "px";
export interface ProjectOutput {
  preset: ProjectPreset;
  label: string;
  width: number;
  height: number;
  unit: OutputUnit;
  color: string;
  format: string;
  qc: boolean[];
}
export function qcLabels(output: ProjectOutput): string[] {
  if (output.preset === "print") return ["Ukuran final sesuai brief", "Color mode dan profil sesuai vendor", "Resolusi, bleed dan safe area sesuai vendor", "File siap cetak; proof disetujui jika diperlukan"];
  if (output.format.startsWith("MP4")) return ["Resolusi dan rasio sesuai", "Safe area sesuai", "Audio dan visual diperiksa", "Format output sesuai"];
  return ["Dimensi sesuai brief", "Color mode sesuai", "Safe area sesuai platform", "Format output sesuai"];
}
export function newOutput(preset: ProjectPreset): ProjectOutput {
  return { preset, ...PROJECT_PRESETS[preset], qc: [false, false, false, false] };
}
export function validOutputs(outputs: ProjectOutput[]): boolean {
  return outputs.length > 0 && outputs.length <= 20 && outputs.every(o =>
    Number.isFinite(o.width) && Number.isFinite(o.height) && o.width > 0 && o.height > 0 &&
    (o.preset === "print" ? ["mm", "cm", "m"].includes(o.unit) : o.unit === "px") &&
    o.qc.length === 4 && o.qc.every(v => typeof v === "boolean"));
}
/** Satu spesifikasi identik cukup ditampilkan sekali; output berbeda tetap dipertahankan. */
export function uniqueOutputs(outputs: ProjectOutput[]): ProjectOutput[] {
  const seen = new Set<string>();
  return outputs.filter(o => {
    const key = JSON.stringify([o.preset, o.label, o.width, o.height, o.unit, o.color, o.format, o.qc]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
export function allOutputQcDone(outputs: ProjectOutput[]): boolean {
  return validOutputs(outputs) && outputs.every(o => o.qc.every(Boolean));
}
export function aspectRatio(w: number, h: number): string {
  if (!(w > 0 && h > 0 && Number.isFinite(w) && Number.isFinite(h))) return "—";
  const a = Math.round(w * 1000), b = Math.round(h * 1000);
  if (!a || !b || !Number.isSafeInteger(a) || !Number.isSafeInteger(b)) return (w / h).toPrecision(3) + ":1";
  let x = a, y = b;
  while (y) { const t = x % y; x = y; y = t; }
  return a / x + ":" + b / x;
}
