"use server";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Role } from "@/lib/types";

type Result = { ok: boolean; message: string };

async function requireAdmin() {
  const { profile } = await getMe();
  if (profile.role !== "super_admin") throw new Error("Hanya Bayu yang bisa mengelola akun");
  return profile;
}

function randomPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export async function saveMember(_: Result, form: FormData): Promise<Result> {
  try {
    await requireAdmin();
    const admin = createAdminClient();
    const id = String(form.get("id") || "");
    const role = String(form.get("role")) as Role;
    const teamId = String(form.get("team_id") || "") || null;
    const fields = {
      full_name: String(form.get("full_name")).trim(),
      nickname: String(form.get("nickname")).trim(),
      email: String(form.get("email")).trim().toLowerCase(),
      job_title: String(form.get("job_title")).trim(),
      role,
      team_id: role === "super_admin" ? null : teamId,
      fills_daily: form.get("fills_daily") === "on",
    };
    if (!fields.full_name || !fields.nickname || !fields.email) return { ok: false, message: "Nama, panggilan, dan email wajib diisi." };
    if (role !== "super_admin" && !teamId) return { ok: false, message: "Pilih tim." };

    if (id) {
      const { error: e1 } = await admin.auth.admin.updateUserById(id, { email: fields.email, email_confirm: true });
      if (e1) return { ok: false, message: `Gagal mengubah email: ${e1.message}` };
      const { error } = await admin.from("profiles").update(fields).eq("id", id);
      if (error) return { ok: false, message: `Gagal menyimpan: ${error.message}` };
    } else {
      const password = String(form.get("password") || "") || randomPassword();
      const { data, error: e1 } = await admin.auth.admin.createUser({ email: fields.email, password, email_confirm: true });
      if (e1 || !data.user) return { ok: false, message: `Gagal membuat akun: ${e1?.message}` };
      const { error } = await admin.from("profiles").insert({ id: data.user.id, ...fields });
      if (error) {
        await admin.auth.admin.deleteUser(data.user.id);
        return { ok: false, message: `Gagal menyimpan profil: ${error.message}` };
      }
      await syncLeader(admin, data.user.id, role, fields.team_id);
      revalidatePath("/anggota");
      return { ok: true, message: `Akun dibuat. Password awal: ${password}` };
    }
    await syncLeader(admin, id, role, fields.team_id);
    revalidatePath("/anggota");
    return { ok: true, message: "Tersimpan." };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

async function syncLeader(admin: ReturnType<typeof createAdminClient>, id: string, role: Role, teamId: string | null) {
  await admin.from("teams").update({ leader_id: null }).eq("leader_id", id);
  if (role === "leader" && teamId) await admin.from("teams").update({ leader_id: id }).eq("id", teamId);
}

export async function resetPassword(id: string): Promise<Result> {
  try {
    await requireAdmin();
    const password = randomPassword();
    const { error } = await createAdminClient().auth.admin.updateUserById(id, { password });
    if (error) return { ok: false, message: error.message };
    return { ok: true, message: password };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

export async function setActive(id: string, active: boolean): Promise<Result> {
  try {
    const me = await requireAdmin();
    if (id === me.id) return { ok: false, message: "Tidak bisa menonaktifkan akun sendiri." };
    const admin = createAdminClient();
    await admin.auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
    const { error } = await admin.from("profiles").update({ active }).eq("id", id);
    if (error) return { ok: false, message: error.message };
    revalidatePath("/anggota");
    return { ok: true, message: active ? "Akun diaktifkan." : "Akun dinonaktifkan." };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

export async function deleteMember(id: string): Promise<Result> {
  try {
    const me = await requireAdmin();
    if (id === me.id) return { ok: false, message: "Tidak bisa menghapus akun sendiri." };
    const { error } = await createAdminClient().auth.admin.deleteUser(id);
    if (error) return { ok: false, message: error.message };
    revalidatePath("/anggota");
    return { ok: true, message: "Akun dihapus." };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}
