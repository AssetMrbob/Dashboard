import { z } from "zod";

const kosongJadiNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const kosongJadiUndef = (v: unknown) => (v === null || (typeof v === "string" && v.trim() === "") ? undefined : v);

export const ROLES = ["member", "leader", "super_admin"] as const;
export const idSchema = z.guid({ message: "ID tidak valid." });

export const memberSchema = z
  .object({
    id: z.preprocess(kosongJadiUndef, idSchema.optional()),
    email: z.string({ message: "Email wajib diisi." }).trim().toLowerCase()
      .min(1, "Email wajib diisi.").max(254, "Email terlalu panjang.")
      .pipe(z.email({ message: "Format email tidak valid." })),
    full_name: z.string({ message: "Nama lengkap wajib diisi." }).trim()
      .min(1, "Nama lengkap wajib diisi.").max(100, "Nama lengkap maksimal 100 karakter."),
    nickname: z.string({ message: "Nama panggilan wajib diisi." }).trim()
      .min(1, "Nama panggilan wajib diisi.").max(40, "Nama panggilan maksimal 40 karakter."),
    job_title: z.preprocess((v) => v ?? "", z.string({ message: "Jabatan tidak valid." }).trim()
      .max(100, "Jabatan maksimal 100 karakter.")),
    role: z.enum(ROLES, { message: "Role tidak valid." }),
    team_id: z.preprocess(kosongJadiNull, idSchema.nullable()),
    fills_daily: z.boolean({ message: "Isian harian tidak valid." }),
    password: z.preprocess(kosongJadiUndef, z.string({ message: "Password tidak valid." })
      .min(8, "Password minimal 8 karakter.").max(72, "Password maksimal 72 karakter.").optional()),
  })
  .refine((v) => v.role === "super_admin" || v.team_id !== null, { message: "Pilih tim.", path: ["team_id"] });

export type MemberInput = z.infer<typeof memberSchema>;

/** Ubah FormData halaman Anggota menjadi objek mentah untuk divalidasi. */
export function memberFromForm(form: FormData) {
  const s = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : undefined;
  };
  return {
    id: s("id"), email: s("email"), full_name: s("full_name"), nickname: s("nickname"), job_title: s("job_title"),
    role: s("role"), team_id: s("team_id"), fills_daily: form.get("fills_daily") === "on", password: s("password"),
  };
}

export const setActiveSchema = z.object({ id: idSchema, active: z.boolean({ message: "Status tidak valid." }) });

/** Pesan pertama dari hasil validasi zod. */
export function pesanValidasi(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Input tidak valid.";
}
