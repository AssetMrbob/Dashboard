import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Team } from "@/lib/types";

/** Profil pengguna yang login (di-cache per request). Redirect ke /login bila tidak ada. */
export const getMe = cache(async () => {
  const supabase = await createClient();
  // Token login diverifikasi di server ini dengan kunci publik Supabase (tanpa bertanya ke server Auth tiap halaman).
  // Bila kunci lama (HS256) masih dipakai, getClaims otomatis jatuh ke pengecekan server seperti sebelumnya.
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;
  if (!userId) redirect("/login");
  const user = { id: userId };
  const { data: profile } = await supabase
    .from("profiles").select("*").eq("id", user.id).single<Profile>();
  // Akun pemohon (tanpa profil internal) diarahkan ke halaman tracking miliknya.
  if (!profile) redirect("/tracking-request");
  if (!profile.active) {
    await supabase.auth.signOut();
    redirect("/login?nonaktif=1");
  }
  const { data: teams } = await supabase.from("teams").select("*").returns<Team[]>();
  const team = teams?.find((t) => t.id === profile.team_id) ?? null;
  return { supabase, profile, team, teams: teams ?? [] };
});

export const isLeaderOrAdmin = (p: Profile) => p.role === "leader" || p.role === "super_admin";
export const roleLabel = (p: Profile) =>
  p.role === "super_admin" ? "Super admin" : p.role === "leader" ? "Leader" : "Member";
