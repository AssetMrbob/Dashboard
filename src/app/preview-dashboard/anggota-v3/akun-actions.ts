"use server";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/auth";
import { pesanError } from "@/lib/errors";
import { idSchema, memberFromForm, memberSchema, pesanValidasi, setActiveSchema } from "@/lib/validasi/anggota";

// Semua aksi memanggil fungsi database admin_* dengan sesi pengguna.
// Fungsi tersebut sendiri menolak siapa pun selain super admin (lihat 0004_admin_akun.sql);
// aplikasi juga mengecek di sini supaya pesan jelas dan tidak ada panggilan sia-sia.

type Result = { ok: boolean; message: string };

const BUKAN_ADMIN: Result = { ok: false, message: "Hanya Bayu yang bisa mengelola akun." };

function randomPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

/** Login + role super_admin. getMe() sudah redirect ke /login bila belum masuk. */
async function requireAdmin() {
  const me = await getMe();
  return me.profile.role === "super_admin" ? me : null;
}

export async function saveMember(_: Result, form: FormData): Promise<Result> {
  const me = await requireAdmin();
  if (!me) return BUKAN_ADMIN;
  const parsed = memberSchema.safeParse(memberFromForm(form));
  if (!parsed.success) return { ok: false, message: pesanValidasi(parsed.error) };
  const v = parsed.data;

  if (v.id === me.profile.id && v.role !== "super_admin") {
    return { ok: false, message: "Tidak bisa menurunkan role akun sendiri." };
  }

  const args = {
    p_email: v.email,
    p_full_name: v.full_name,
    p_nickname: v.nickname,
    p_job_title: v.job_title,
    p_role: v.role,
    p_team_id: v.role === "super_admin" ? null : v.team_id,
    p_fills_daily: v.fills_daily,
  };

  if (v.id) {
    const { error } = await me.supabase.rpc("admin_update_user", { p_id: v.id, ...args });
    if (error) return { ok: false, message: pesanError(error, "anggota.update") };
    revalidatePath("/preview-dashboard/anggota-v3");
    return { ok: true, message: "Tersimpan." };
  }
  const password = v.password ?? randomPassword();
  const { error } = await me.supabase.rpc("admin_create_user", { ...args, p_password: password });
  if (error) {
    const pesan = pesanError(error, "anggota.create");
    return { ok: false, message: error.code === "23505" ? "Nama panggilan atau email sudah dipakai." : pesan };
  }
  revalidatePath("/preview-dashboard/anggota-v3");
  return { ok: true, message: `Akun ${v.nickname} dibuat. Password awal: ${password}` };
}

export async function resetPassword(id: string): Promise<Result> {
  const me = await requireAdmin();
  if (!me) return BUKAN_ADMIN;
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false, message: "ID tidak valid." };
  const password = randomPassword();
  const { error } = await me.supabase.rpc("admin_set_password", { p_id: parsed.data, p_password: password });
  return error ? { ok: false, message: pesanError(error, "anggota.reset") } : { ok: true, message: password };
}

export async function setActive(id: string, active: boolean): Promise<Result> {
  const me = await requireAdmin();
  if (!me) return BUKAN_ADMIN;
  const parsed = setActiveSchema.safeParse({ id, active });
  if (!parsed.success) return { ok: false, message: pesanValidasi(parsed.error) };
  if (parsed.data.id === me.profile.id) return { ok: false, message: "Tidak bisa menonaktifkan akun sendiri." };
  const { error } = await me.supabase.rpc("admin_set_active", { p_id: parsed.data.id, p_active: parsed.data.active });
  if (error) return { ok: false, message: pesanError(error, "anggota.aktif") };
  revalidatePath("/preview-dashboard/anggota-v3");
  return { ok: true, message: parsed.data.active ? "Akun diaktifkan." : "Akun dinonaktifkan." };
}

export async function deleteMember(id: string): Promise<Result> {
  const me = await requireAdmin();
  if (!me) return BUKAN_ADMIN;
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false, message: "ID tidak valid." };
  if (parsed.data === me.profile.id) return { ok: false, message: "Tidak bisa menghapus akun sendiri." };
  const { error } = await me.supabase.rpc("admin_delete_user", { p_id: parsed.data });
  if (error) return { ok: false, message: pesanError(error, "anggota.hapus") };
  revalidatePath("/preview-dashboard/anggota-v3");
  return { ok: true, message: "Akun dihapus." };
}
