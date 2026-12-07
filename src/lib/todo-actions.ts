"use server";

import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/auth";
import type { Todo } from "@/lib/types";

/**
 * Daftarkan jenis output baru ke database (tabel output_types)
 */
export async function registerOutputTypeAction(
  name: string,
  teamId?: string | null,
  needsApproval = false
) {
  try {
    const { supabase, profile, teams } = await getMe();
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 60) {
      return { ok: false, message: "Nama jenis output harus 1–60 karakter" };
    }

    // Tentukan tim target: prioritas teamId yang diberikan, lalu tim profil, lalu tim pertama
    let targetTeamId = teamId || profile.team_id;
    if (!targetTeamId) {
      targetTeamId = teams[0]?.id;
    }

    if (!targetTeamId) {
      // Jika masih tidak ada tim, coba ambil tim pertama dari database
      const { data: teamRows } = await supabase.from("teams").select("id").limit(1);
      targetTeamId = teamRows?.[0]?.id;
    }

    if (!targetTeamId) {
      return { ok: false, message: "Tim tidak ditemukan untuk mendaftarkan jenis output" };
    }

    // Cek apakah sudah terdaftar
    const { data: existing } = await supabase
      .from("output_types")
      .select("*")
      .eq("team_id", targetTeamId)
      .ilike("name", trimmed)
      .maybeSingle();

    if (existing) {
      return { ok: true, data: existing };
    }

    // Ambil sort_order terbesar
    const { data: maxRows } = await supabase
      .from("output_types")
      .select("sort_order")
      .eq("team_id", targetTeamId)
      .order("sort_order", { ascending: false })
      .limit(1);

    const nextOrder = (maxRows?.[0]?.sort_order ?? 0) + 1;

    const { data: created, error } = await supabase
      .from("output_types")
      .insert({
        team_id: targetTeamId,
        name: trimmed,
        needs_approval: needsApproval,
        sort_order: nextOrder,
      })
      .select()
      .single();

    if (error) {
      // Jika RLS menolak atau ada kendala, kembalikan pesan jelas
      return { ok: false, message: `Gagal mendaftarkan ke database: ${error.message}` };
    }

    revalidatePath("/preview-dashboard/todo-v3");
    return { ok: true, data: created };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Terjadi kesalahan server saat mendaftarkan output",
    };
  }
}

/**
 * Mengambil ringkasan to-do per tanggal untuk tampilan Kalender Arsip (bulan tertentu)
 */
export async function getArchiveMonthTodosAction(userId: string, yearMonth: string) {
  try {
    const { supabase } = await getMe();
    const startDate = `${yearMonth}-01`;
    // Ambil hari terakhir bulan tersebut
    const [y, m] = yearMonth.split("-").map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    const endDate = `${yearMonth}-${String(lastDay).padStart(2, "0")}`;

    const { data, error } = await supabase
      .from("todos")
      .select("id, title, done, date, progress, output_type, category, start_time")
      .eq("user_id", userId)
      .gte("date", startDate)
      .lte("date", endDate)
      .order("date", { ascending: true })
      .order("sort_order", { ascending: true })
      .returns<Todo[]>();

    if (error) {
      return { ok: false, message: error.message, data: [] };
    }

    return { ok: true, data: data ?? [] };
  } catch (err: unknown) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Gagal memuat arsip kalender",
      data: [],
    };
  }
}
