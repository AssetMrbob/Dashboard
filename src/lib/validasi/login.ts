import { z } from "zod";

/** Skema input form login. Pesan galat tidak dipakai langsung di UI (pesan login tetap generik). */
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(254).pipe(z.email()),
  // Batas bcrypt 72 byte; 128 karakter cukup longgar untuk password apa pun yang wajar.
  password: z.string().min(1).max(128),
});

export type LoginInput = z.infer<typeof loginSchema>;
