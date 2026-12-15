import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { aiAdmin } from "@/lib/ai-service";
import { aiServiceConfigured } from "@/lib/ai/service";
import { originDitolak } from "@/lib/origin";
import type { Profile, Team } from "@/lib/types";
import { blockSchema, creativeAiMessage, snapshotSchema, sourceSchema, type ChatMessage, type MessageStatus, type Quota } from "./types";

export type Session = { db: SupabaseClient; profile: Profile; teams: Team[] };
const NO_STORE = { "Cache-Control": "private, no-store", Vary: "Cookie" };
export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });
export const fail = (code: string, status: number, extra: Record<string, unknown> = {}) => json({ error: code, message: creativeAiMessage(code), ...extra }, status);

/** Identitas hanya dari sesi server. user_id dari browser tidak pernah dipakai. */
export async function session(): Promise<Session | null> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data: profile } = await db.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>();
  if (!profile?.active || profile.qa_only || !["super_admin", "leader", "member"].includes(profile.role)) return null;
  const { data: teams } = await db.from("teams").select("*").returns<Team[]>();
  return { db, profile, teams: teams ?? [] };
}

/** Tolak permintaan tulis dari situs lain (CSRF), sama seperti rute existing. */
export function crossSite(request: NextRequest): boolean {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  return originDitolak(request.headers.get("origin"), host);
}
export async function guard(request: NextRequest): Promise<Session | NextResponse> {
  if (request.method !== "GET" && crossSite(request)) return fail("forbidden", 403);
  return (await session()) ?? fail("unauthenticated", 401);
}

export function configured(): boolean {
  return aiServiceConfigured() && !!process.env.SUPABASE_SERVICE_ROLE_KEY && !!process.env.NEXT_PUBLIC_SUPABASE_URL;
}
export const admin = aiAdmin;

export async function loadQuota(db: SupabaseClient): Promise<Quota | null> {
  const { data, error } = await db.rpc("creative_ai_quota");
  return error || !data ? null : (data as Quota);
}

export type MessageRow = {
  id: string; role: "user" | "assistant"; content: string; blocks: unknown; suggestions: unknown; source_references: unknown; context_snapshot: unknown;
  generation_status: MessageStatus; error_code: string | null; created_at: string;
};
export const MESSAGE_FIELDS = "id,role,content,blocks,suggestions,source_references,context_snapshot,generation_status,error_code,created_at";
const list = <T,>(v: unknown, parse: (x: unknown) => T | null): T[] => (Array.isArray(v) ? v.map(parse).filter((x): x is T => x !== null) : []);
/** Validasi ulang isi tersimpan sebelum dikirim ke browser. */
export function toMessage(r: MessageRow): ChatMessage {
  const snap = snapshotSchema.safeParse(r.context_snapshot);
  return {
    id: r.id, role: r.role, content: r.content, status: r.generation_status, createdAt: r.created_at, error: r.error_code ? creativeAiMessage(r.error_code) : null,
    blocks: list(r.blocks, (x) => { const p = blockSchema.safeParse(x); return p.success ? p.data : null; }),
    sources: list(r.source_references, (x) => { const p = sourceSchema.safeParse(x); return p.success ? p.data : null; }),
    suggestions: list(r.suggestions, (x) => (typeof x === "string" ? x : null)), context: snap.success ? snap.data.label : null,
  };
}
