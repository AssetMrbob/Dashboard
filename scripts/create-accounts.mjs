#!/usr/bin/env node
// Membuat/memperbarui semua akun dari satu file: scripts/accounts.json
// (salin dari accounts.example.json, ganti email). Password dibuat acak
// dan dicetak SEKALI di terminal — sampaikan langsung ke tiap orang.
//
//   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run create-accounts
//
// Aman dijalankan ulang: akun yang sudah ada hanya diperbarui profilnya (password tidak diubah).
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY dulu.");
  process.exit(1);
}
const file = process.argv[2] ?? new URL("./accounts.json", import.meta.url);
const accounts = JSON.parse(readFileSync(file, "utf8"));
const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const { data: teams, error: tErr } = await sb.from("teams").select("id, slug");
if (tErr) throw tErr;
const teamId = (slug) => (slug ? teams.find((t) => t.slug === slug)?.id : null);

const { data: existing } = await sb.auth.admin.listUsers({ perPage: 1000 });
const byEmail = new Map(existing.users.map((u) => [u.email?.toLowerCase(), u]));
const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const genPassword = () => Array.from(randomBytes(10), (b) => chars[b % chars.length]).join("");

const out = [];
for (const a of accounts) {
  const email = a.email.toLowerCase();
  let user = byEmail.get(email);
  let password = "(tidak diubah)";
  if (!user) {
    password = a.password ?? genPassword();
    const { data, error } = await sb.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) { console.error(`✗ ${a.nickname}: ${error.message}`); continue; }
    user = data.user;
  }
  const profile = {
    id: user.id, email, full_name: a.full_name, nickname: a.nickname, job_title: a.job_title ?? "",
    role: a.role, team_id: teamId(a.team), fills_daily: a.fills_daily ?? true, active: true,
  };
  const { error } = await sb.from("profiles").upsert(profile);
  if (error) { console.error(`✗ ${a.nickname}: ${error.message}`); continue; }
  if (a.role === "leader") await sb.from("teams").update({ leader_id: user.id }).eq("id", profile.team_id);
  out.push({ nama: a.nickname, email, password });
}
console.table(out);
console.log("\nLangkah berikutnya: jalankan supabase/seed/kpi_indicators.sql di SQL Editor untuk mengisi target KPI.");
