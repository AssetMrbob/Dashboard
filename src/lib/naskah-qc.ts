import type { SupabaseClient } from "@supabase/supabase-js";
import { urutkanPutaran, type QcItem, type QcRound } from "@/lib/qc";

/** Naskah yang bisa diajukan ke QC: konten (content_items) atau naskah iklan (ad_scripts). */
export type NaskahKind = "konten" | "iklan";
export type NaskahOption = { id: string; title: string; kind: NaskahKind; platform: string };
export type NaskahQcInfo = { revisi: number; status: "menunggu" | "revisi" | "acc" | "ditolak" | null; itemId: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Alamat halaman naskah di aplikasi. */
export function naskahPath(kind: NaskahKind, id: string): string {
  return kind === "iklan" ? `/preview-dashboard/scripts-v3/ads/${id}` : `/preview-dashboard/scripts-v3/${id}`;
}

/** Baca naskah dari link QC. Hanya link ke halaman naskah aplikasi ini; link Drive dll. = null. */
export function naskahFromUrl(url: string | null | undefined): { kind: NaskahKind; id: string } | null {
  if (!url) return null;
  const m = url.match(/\/preview-dashboard\/scripts-v3\/(ads\/)?([0-9a-f-]{36})(?:[/?#]|$)/i);
  if (!m || !UUID.test(m[2])) return null;
  return { kind: m[1] ? "iklan" : "konten", id: m[2].toLowerCase() };
}

type RoundRow = { item_id: string; round_no: number; layer: number; decision: string | null; file_url: string; submitted_at: string };

/**
 * Hitung revisi sebuah naskah dari riwayat QC: setiap putaran yang diputuskan "revisi"
 * (lapis Leader maupun SPV) = 1 revisi. Status = status pengajuan QC terakhir.
 */
export function hitungRevisiNaskah(rounds: RoundRow[], statusById: Record<string, NaskahQcInfo["status"]>, id: string): NaskahQcInfo {
  const milik = rounds.filter((r) => naskahFromUrl(r.file_url)?.id === id.toLowerCase());
  const revisi = milik.filter((r) => r.decision === "revisi").length;
  const terakhir = [...milik].sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))[0];
  return { revisi, status: terakhir ? statusById[terakhir.item_id] ?? null : null, itemId: terakhir?.item_id ?? null };
}

/** Riwayat QC sebuah naskah. Hanya SELECT; RLS qc_* menentukan apa yang terlihat. */
export async function loadNaskahQc(supabase: SupabaseClient, id: string): Promise<NaskahQcInfo> {
  if (!UUID.test(id)) return { revisi: 0, status: null, itemId: null };
  const rounds = await supabase
    .from("qc_rounds")
    .select("item_id,round_no,layer,decision,file_url,submitted_at")
    .ilike("file_url", `%/scripts-v3/%${id}%`)
    .limit(500);
  if (rounds.error || !rounds.data?.length) return { revisi: 0, status: null, itemId: null };
  const ids = [...new Set((rounds.data as RoundRow[]).map((r) => r.item_id))];
  const items = await supabase.from("qc_items").select("id,status").in("id", ids);
  const statusById: Record<string, NaskahQcInfo["status"]> = {};
  for (const it of (items.data ?? []) as { id: string; status: NaskahQcInfo["status"] }[]) statusById[it.id] = it.status;
  return hitungRevisiNaskah(rounds.data as RoundRow[], statusById, id);
}

/** Daftar naskah untuk kotak cari di form QC. Error/RLS kosong = daftar kosong, form tetap jalan. */
export async function loadNaskahOptions(supabase: SupabaseClient): Promise<NaskahOption[]> {
  const [konten, iklan] = await Promise.all([
    supabase.from("content_items").select("id,title,platform").order("updated_at", { ascending: false }).limit(400),
    supabase.from("ad_scripts").select("id,title,platform").is("request_id", null).order("updated_at", { ascending: false }).limit(200),
  ]);
  const a = ((konten.data ?? []) as { id: string; title: string; platform: string }[]).map((r) => ({ ...r, kind: "konten" as const }));
  const b = ((iklan.data ?? []) as { id: string; title: string; platform: string }[]).map((r) => ({ ...r, kind: "iklan" as const }));
  return [...a, ...b].filter((r) => r.title?.trim());
}

/**
 * Kartu QC terakhir sebuah naskah + peran leader tujuannya, untuk panel penilaian di halaman naskah.
 * Hanya SELECT; RLS qc_* menentukan apa yang terlihat. Gagal/tidak terlihat = null (panel tidak tampil).
 */
export async function loadNaskahQcItem(supabase: SupabaseClient, itemId: string | null, naskahId: string): Promise<{ item: QcItem; targetLeaderRole: string | null } | null> {
  if (!itemId || !UUID.test(itemId)) return null;
  const [res, leaders] = await Promise.all([
    supabase.from("qc_items").select("*, rounds:qc_rounds(*), team:teams(slug)").eq("id", itemId).maybeSingle(),
    supabase.rpc("qc_leader_options"),
  ]);
  if (res.error || !res.data) return null;
  const raw = res.data as QcItem;
  const item = { ...raw, rounds: urutkanPutaran((raw.rounds ?? []) as QcRound[]) };
  // Pastikan kartu ini memang untuk naskah ini.
  if (!item.rounds.some((r) => naskahFromUrl(r.file_url)?.id === naskahId.toLowerCase())) return null;
  const role = ((leaders.data ?? []) as { id: string; role: string }[]).find((l) => l.id === item.target_leader_id)?.role ?? null;
  return { item, targetLeaderRole: role };
}
