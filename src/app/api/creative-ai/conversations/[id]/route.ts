import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { admin, configured, fail, guard, json, MESSAGE_FIELDS, toMessage, type MessageRow, type Session } from "@/lib/creative-ai/server";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
const uuid = z.uuid();

async function owned(request: NextRequest, { params }: Ctx): Promise<{ s: Session; id: string } | NextResponse> {
  const s = await guard(request);
  if (s instanceof NextResponse) return s;
  const id = uuid.safeParse((await params).id);
  return id.success ? { s, id: id.data } : fail("not_found", 404);
}

export async function GET(request: NextRequest, ctx: Ctx) {
  const o = await owned(request, ctx);
  if (o instanceof NextResponse) return o;
  const { s, id } = o;
  const [conv, msgs, mem] = await Promise.all([
    s.db.from("ai_conversations").select("id,title,last_message_at,archived_at").eq("id", id).maybeSingle(),
    s.db.from("ai_messages").select(MESSAGE_FIELDS).eq("conversation_id", id).neq("generation_status", "superseded").order("created_at", { ascending: false }).limit(200).returns<MessageRow[]>(),
    s.db.from("ai_user_memories").select("id", { count: "exact", head: true }).eq("source_conversation_id", id),
  ]);
  if (conv.error || msgs.error) return fail("server", 503);
  if (!conv.data) return fail("not_found", 404);
  const messages = (msgs.data ?? []).reverse();
  // Jawaban yang disembunyikan RLS karena role/tim berubah: beri tahu jumlahnya, bukan isinya.
  let hidden = 0;
  if (configured()) {
    const all = await admin().from("ai_messages").select("id", { count: "exact", head: true }).eq("conversation_id", id).eq("user_id", s.profile.id).neq("generation_status", "superseded");
    hidden = Math.max(0, (all.count ?? 0) - messages.length);
    if (messages.length >= 200) hidden = 0;
  }
  return json({ conversation: conv.data, messages: messages.map(toMessage), hidden, memoryCount: mem.count ?? 0 });
}

const patch = z.object({ title: z.string().trim().min(1).max(120).optional(), archived: z.boolean().optional() }).strict().refine((v) => v.title !== undefined || v.archived !== undefined);
export async function PATCH(request: NextRequest, ctx: Ctx) {
  const o = await owned(request, ctx);
  if (o instanceof NextResponse) return o;
  const body = patch.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("invalid", 400);
  const { data, error } = await o.s.db.from("ai_conversations").update({
    ...(body.data.title !== undefined ? { title: body.data.title } : {}), ...(body.data.archived !== undefined ? { archived_at: body.data.archived ? new Date().toISOString() : null } : {}),
  }).eq("id", o.id).select("id,title,last_message_at,archived_at").maybeSingle();
  if (error) return fail("server", 503);
  return data ? json({ conversation: data }) : fail("not_found", 404);
}

/** Hapus permanen: pesan & ringkasan ikut terhapus (cascade). Memory asal percakapan dihapus hanya bila dipilih. */
export async function DELETE(request: NextRequest, ctx: Ctx) {
  const o = await owned(request, ctx);
  if (o instanceof NextResponse) return o;
  if (request.nextUrl.searchParams.get("memories") === "1") {
    const m = await o.s.db.from("ai_user_memories").delete().eq("source_conversation_id", o.id);
    if (m.error) return fail("server", 503);
  }
  const { data, error } = await o.s.db.from("ai_conversations").delete().eq("id", o.id).select("id").maybeSingle();
  if (error) return fail("server", 503);
  return data ? json({ ok: true }) : fail("not_found", 404);
}
