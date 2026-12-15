import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Period, Profile, Team } from "@/lib/types";
import { visibleMembers } from "@/lib/members";
import { todayWib } from "@/lib/date";
import { readOnlyDb } from "./readonly-db";
import { allowedSources, pageData, pageFor, pagePrompts, type PageDef } from "./pages";
import { rangeLabel } from "./period";
import type { DataCall, PageContext, Sumber } from "./types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

/** Teks dari database/konten adalah data tak tepercaya: buang penanda dan tag sebelum masuk prompt. */
export const bersih = (s: unknown, max = 120) => String(s ?? "").replace(/[\u0000-\u001f]+/g, " ").replace(/\[\[|\]\]|[<>`]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export type AiViewer = { db: SupabaseClient; profile: Profile; team: Team | null; teams: Team[]; members: Profile[]; sources: Sumber[]; today: string };
export type ResolvedContext = {
  page: PageDef; path: string; period: Period | null; prevPeriod: Period | null; platform: DataCall["platform"]; member: Profile | null;
  entity: string | null; label: string;
};

/** Cakupan anggota sama dengan halaman KPI existing: staff = diri sendiri, leader = tim sendiri, SPV = semua. */
export async function loadViewer(userDb: SupabaseClient, profile: Profile, teams: Team[]): Promise<AiViewer> {
  const db = readOnlyDb(userDb);
  const team = teams.find((t) => t.id === profile.team_id) ?? null;
  const members = profile.role === "member" ? [profile] : (await visibleMembers(db, false)).filter((m) => profile.role === "super_admin" || m.id === profile.id || (!!profile.team_id && m.team_id === profile.team_id));
  return { db, profile, team, teams, members, sources: allowedSources({ role: profile.role, teamSlug: team?.slug }), today: todayWib() };
}

export async function resolveContext(v: AiViewer, rawPath: string | null): Promise<ResolvedContext> {
  let url: URL;
  try { url = new URL(rawPath && rawPath.startsWith("/") && rawPath.length < 600 ? rawPath : "/", "http://x"); } catch { url = new URL("http://x/"); }
  const page = pageFor(url.pathname, { role: v.profile.role, teamSlug: v.team?.slug });
  const sp = url.searchParams;
  const { data } = await v.db.from("periods").select("*").order("start_date", { ascending: false }).limit(24).returns<Period[]>();
  const periods = data ?? [];
  const asked = isUuid(sp.get("p")) && page.id !== "project" ? periods.find((p) => p.id === sp.get("p")) : undefined;
  const period = asked ?? periods.find((p) => p.status === "berjalan") ?? null;
  const prevPeriod = period ? periods.find((p) => p.start_date < period.start_date) ?? null : null;
  const pf = sp.get("platform");
  const platform = page.id !== "social" && page.id !== "ads" ? null : pf === "instagram" || pf === "tiktok" || pf === "google" || pf === "meta" ? pf : page.id === "social" ? "instagram" : null;
  const member = isUuid(sp.get("u")) ? v.members.find((m) => m.id === sp.get("u")) ?? null : null;

  let entity: string | null = null;
  const scriptId = url.pathname.match(/\/scripts-v3\/([0-9a-f-]{36})\/?$/i)?.[1];
  const contentId = scriptId ?? (page.id === "calendar" && isUuid(sp.get("peek")) ? sp.get("peek") : null);
  if (isUuid(contentId)) {
    const r = await v.db.from("content_items").select("title").eq("id", contentId).maybeSingle<{ title: string }>();
    if (r.data) entity = `Konten: ${bersih(r.data.title, 80)}`;
  } else if (page.id === "project" && isUuid(sp.get("p"))) {
    const r = await v.db.from("projects").select("title").eq("id", sp.get("p")!).maybeSingle<{ title: string }>();
    if (r.data) entity = `Project: ${bersih(r.data.title, 80)}`;
  }
  const usesPeriod = pageData(page, v.profile.role).some((s) => ["kpi", "kpi_tim", "tim", "ringkasan", "konten", "sosmed"].includes(s));
  const label = [page.title, platform && { instagram: "Instagram", tiktok: "TikTok", google: "Google Ads", meta: "Meta Ads" }[platform], member && member.id !== v.profile.id ? bersih(member.nickname, 40) : null,
    entity, usesPeriod && period ? rangeLabel(period.start_date, period.end_date) : null].filter(Boolean).join(" · ");
  return { page, path: url.pathname + url.search, period, prevPeriod, platform, member, entity, label };
}

export const publicContext = (c: ResolvedContext, v: AiViewer): PageContext => ({ id: c.page.id, title: c.page.title, label: c.label, prompts: pagePrompts(c.page, v.profile.role), path: c.path });
