"use server";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/auth";
import type { Role } from "@/lib/types";

// Semua aksi memanggil fungsi database admin_* dengan sesi pengguna.
// Fungsi tersebut sendiri menolak siapa pun selain super admin (lihat 0004_admin_akun.sql).

type Result = { ok: boolean; message: string };

function randomPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

const clean = (m: string) => m.replace(/^.*?:\s*/, "") || m;

export async function saveMember(_: Result, form: FormData): Promise<Result> {
  const { supabase, profile } = await getMe();
  if (profile.role !== "super_admin") return { ok: false, message: "Hanya Bayu yang bisa mengelola akun." };
  const id = String(form.get("id") || "");
  const role = String(form.get("role")) as Role;
  const teamId = String(form.get("team_id") || "") || null;
  const args = {
    p_email: String(form.get("email")).trim().toLowerCase(),
    p_full_name: String(form.get("full_name")).trim(),
    p_nickname: String(form.get("nickname")).trim(),
    p_job_title: String(form.get("job_title")).trim(),
    p_role: role,
    p_team_id: role === "super_admin" ? null : teamId,
    p_fills_daily: form.get("fills_daily") === "on",
  };
  if (!args.p_full_name || !args.p_nickname || !args.p_email) return { ok: false, message: "Nama, panggilan, dan email wajib diisi." };
  if (role !== "super_admin" && !teamId) return { ok: false, message: "Pilih tim." };

  if (id) {
    const { error } = await supabase.rpc("admin_update_user", { p_id: id, ...args });
    if (error) return { ok: false, message: clean(error.message) };
    revalidatePath("/anggota");
    return { ok: true, message: "Tersimpan." };
  }
  const password = String(form.get("password") || "") || randomPassword();
  const { error } = await supabase.rpc("admin_create_user", { ...args, p_password: password });
  if (error) return { ok: false, message: error.message.includes("unique") ? "Nama panggilan atau email sudah dipakai." : clean(error.message) };
  revalidatePath("/anggota");
  return { ok: true, message: `Akun ${args.p_nickname} dibuat. Password awal: ${password}` };
}

export async function resetPassword(id: string): Promise<Result> {
  const { supabase } = await getMe();
  const password = randomPassword();
  const { error } = await supabase.rpc("admin_set_password", { p_id: id, p_password: password });
  return error ? { ok: false, message: clean(error.message) } : { ok: true, message: password };
}

export async function setActive(id: string, active: boolean): Promise<Result> {
  const { supabase } = await getMe();
  const { error } = await supabase.rpc("admin_set_active", { p_id: id, p_active: active });
  if (error) return { ok: false, message: clean(error.message) };
  revalidatePath("/anggota");
  return { ok: true, message: active ? "Akun diaktifkan." : "Akun dinonaktifkan." };
}

export async function deleteMember(id: string): Promise<Result> {
  const { supabase } = await getMe();
  const { error } = await supabase.rpc("admin_delete_user", { p_id: id });
  if (error) return { ok: false, message: clean(error.message) };
  revalidatePath("/anggota");
  return { ok: true, message: "Akun dihapus." };
}
