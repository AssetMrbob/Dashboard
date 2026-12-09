"use server";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/auth";
import { runMetaSync } from "@/lib/meta/run-sync";

/** Jeda minimal antar pengambilan agar kuota API Meta tidak habis (sinkron terjadwal juga dihitung). */
const JEDA_MENIT = 5;

export type AmbilDataHasil = { ok: boolean; pesan: string };

/** Ambil data Instagram dari API Meta saat itu juga. Hanya Super Admin (SPV) dan Leader tim Sosmed. Secret/token tidak pernah keluar dari server. */
export async function ambilDataInstagram(): Promise<AmbilDataHasil> {
  const { supabase, profile, team } = await getMe();
  const boleh = profile.role === "super_admin" || (profile.role === "leader" && team?.slug === "sosmed");
  if (!boleh) return { ok: false, pesan: "Hanya Leader Sosmed dan SPV yang bisa mengambil data." };

  const { data: terakhir } = await supabase.from("meta_ingest_runs").select("created_at").order("created_at", { ascending: false }).limit(1);
  const t = terakhir?.[0]?.created_at ? Date.parse(terakhir[0].created_at as string) : 0;
  const sisaMenit = Math.ceil((t + JEDA_MENIT * 60_000 - Date.now()) / 60_000);
  if (t && sisaMenit > 0) return { ok: false, pesan: `Data baru saja diambil. Coba lagi dalam ${sisaMenit} menit.` };

  const hasil = await runMetaSync(false);
  if (!hasil.ok) return { ok: false, pesan: hasil.error ?? "Pengambilan data gagal." };
  revalidatePath("/preview-dashboard/social-v3");
  const s = hasil.summary as { posts?: number; accounts?: number } | undefined;
  return { ok: true, pesan: `Selesai: ${s?.posts ?? 0} postingan dan ${s?.accounts ?? 0} hari data akun diperbarui.` };
}
