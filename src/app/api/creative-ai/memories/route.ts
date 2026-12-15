import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { fail, guard, json } from "@/lib/creative-ai/server";
import { isSecret } from "@/lib/creative-ai/memory";
import { MEMORY_CATEGORIES } from "@/lib/creative-ai/types";

export const dynamic = "force-dynamic";
const FIELDS = "id,category,content,origin,status,created_at,updated_at,source_conversation_id";
const content = z.string().trim().min(3).max(300);
const category = z.enum(MEMORY_CATEGORIES);
const rejected = () => json({ error: "sensitive", message: "Memory tidak boleh berisi password, token, atau data sensitif." }, 400);
const dbError = (code?: string) => (code === "23505" ? json({ error: "duplicate", message: "Memory yang sama sudah ada." }, 409) : fail("server", 503));

export async function GET(request: NextRequest) {
  const s = await guard(request);
  if (s instanceof NextResponse) return s;
  const [list, settings] = await Promise.all([s.db.from("ai_user_memories").select(FIELDS).order("updated_at", { ascending: false }).limit(100), s.db.from("ai_user_settings").select("memory_enabled").maybeSingle<{ memory_enabled: boolean }>()]);
  return list.error || settings.error ? fail("server", 503) : json({ items: list.data ?? [], enabled: settings.data?.memory_enabled ?? true });
}

export async function POST(request: NextRequest) {
  const s = await guard(request);
  if (s instanceof NextResponse) return s;
  const body = z.object({ category, content }).strict().safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("invalid", 400);
  if (isSecret(body.data.content)) return rejected();
  const { data, error } = await s.db.from("ai_user_memories").insert({ user_id: s.profile.id, ...body.data }).select(FIELDS).single();
  return error ? dbError(error.code) : json({ item: data }, 201);
}

export async function PATCH(request: NextRequest) {
  const s = await guard(request);
  if (s instanceof NextResponse) return s;
  const raw = await request.json().catch(() => null);
  const toggle = z.object({ enabled: z.boolean() }).strict().safeParse(raw);
  if (toggle.success) {
    const { error } = await s.db.from("ai_user_settings").upsert({ user_id: s.profile.id, memory_enabled: toggle.data.enabled }, { onConflict: "user_id" });
    return error ? fail("server", 503) : json({ enabled: toggle.data.enabled });
  }
  const edit = z.object({ id: z.uuid(), category: category.optional(), content: content.optional(), status: z.enum(["active", "paused"]).optional() }).strict().safeParse(raw);
  if (!edit.success) return fail("invalid", 400);
  const { id, ...values } = edit.data;
  if (values.content && isSecret(values.content)) return rejected();
  if (!Object.keys(values).length) return fail("invalid", 400);
  const { data, error } = await s.db.from("ai_user_memories").update(values).eq("id", id).select(FIELDS).maybeSingle();
  if (error) return dbError(error.code);
  return data ? json({ item: data }) : fail("not_found", 404);
}

export async function DELETE(request: NextRequest) {
  const s = await guard(request);
  if (s instanceof NextResponse) return s;
  const id = request.nextUrl.searchParams.get("id");
  if (id === "all") {
    const { error } = await s.db.from("ai_user_memories").delete().eq("user_id", s.profile.id);
    return error ? fail("server", 503) : json({ ok: true });
  }
  if (!z.uuid().safeParse(id).success) return fail("invalid", 400);
  const { data, error } = await s.db.from("ai_user_memories").delete().eq("id", id!).select("id").maybeSingle();
  if (error) return fail("server", 503);
  return data ? json({ ok: true }) : fail("not_found", 404);
}
