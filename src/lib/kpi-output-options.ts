import type { Profile } from "@/lib/types";
import { productionBucket } from "@/lib/kpi-todo-production";
import { allowsRequestOutput } from "@/lib/request-output-types";

/** Jenis output To-do yang dihitung oleh tiap kelompok produksi KPI. */
const OUTPUT_BY_BUCKET: Record<string, string> = {
  script_ig: "naskah ig", script_tt: "naskah tiktok", script_ads: "naskah iklan", script_yt: "naskah youtube",
  video_ig: "video ig", video_tt: "video tiktok", video_ads: "video iklan", video_yt: "video youtube", video_group: "video rombongan",
  thumb_ig: "thumbnail", thumb_yt: "thumbnail youtube", graphic_ig: "grafis", graphic_request: "desain",
};
const REQUEST_OUTPUTS = new Set(["konten request", "naskah request"]);

/**
 * Pilihan Jenis Output mengikuti KPI pemilik to-do pada periode itu.
 * Tanpa indikator (periode belum disiapkan) pilihan lama dipertahankan agar to-do tetap bisa diisi.
 */
export function outputsForKpi<T extends { name: string }>(options: T[], indicatorNames: string[], target: Pick<Profile, "nickname" | "job_title">): T[] {
  const permitted = options.filter((o) => allowsRequestOutput(o.name, target));
  if (!indicatorNames.length) return permitted;
  const allowed = new Set<string>();
  for (const name of indicatorNames) {
    const bucket = productionBucket(name);
    if (bucket && OUTPUT_BY_BUCKET[bucket]) allowed.add(OUTPUT_BY_BUCKET[bucket]);
    // Upload harian SMO; "Video" dan "Grafis" juga dipakai untuk menghubungkan to-do ke Kalender Konten.
    if (/maintenance akun/i.test(name)) ["grafis", "video", "story"].forEach((o) => allowed.add(o));
    // KPI Leader Marketing menghitung naskah iklan dan naskah YouTube.
    if (/naskah konten marketing/i.test(name)) ["naskah iklan", "naskah youtube"].forEach((o) => allowed.add(o));
  }
  return permitted.filter((o) => {
    const name = o.name.trim().toLowerCase();
    return REQUEST_OUTPUTS.has(name) || allowed.has(name);
  });
}
